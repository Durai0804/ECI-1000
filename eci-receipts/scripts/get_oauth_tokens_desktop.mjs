import http from 'http';
import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import 'dotenv/config';

// Reads clientId/secret from env, falls back to installed client JSON if provided
const CLIENT_ID = process.env.GOOGLE_OAUTH_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET in environment.');
  process.exit(1);
}

// Use a Web Client redirect URI from environment
const REDIRECT_URI = process.env.GOOGLE_OAUTH_REDIRECT_URI;
if (!REDIRECT_URI) {
  console.error('Missing GOOGLE_OAUTH_REDIRECT_URI in environment.');
  process.exit(1);
}
const { hostname: HOST, port: PORT, pathname: CALLBACK_PATH } = new URL(REDIRECT_URI);

const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, REDIRECT_URI);

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: ['https://www.googleapis.com/auth/drive.file'],
});

console.log('\nOpen this URL in your browser to authorize:');
console.log(authUrl);
console.log('\nWaiting for OAuth redirect on', REDIRECT_URI, '...');

const server = http.createServer(async (req, res) => {
  try {
    if (!req.url.startsWith(CALLBACK_PATH)) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    const code = url.searchParams.get('code');
    const error = url.searchParams.get('error');

    if (error) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('OAuth error: ' + error);
      console.error('OAuth error:', error);
      server.close();
      return;
    }

    if (!code) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Missing code.');
      console.error('No code in callback URL');
      server.close();
      return;
    }

    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const tokenPath = path.resolve(process.cwd(), 'token.json');
    fs.writeFileSync(tokenPath, JSON.stringify(tokens));

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Authorization successful. You can close this window.');

    console.log('\nTokens saved to', tokenPath);
    console.log('Done.');
  } catch (e) {
    console.error('Callback handling error:', e?.message || e);
    try {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal error');
    } catch {}
  } finally {
    server.close();
  }
});

server.listen(PORT || 80, HOST || '127.0.0.1', () => {
  console.log(`Listening on ${REDIRECT_URI}`);
});
