import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { google } from 'googleapis';

import { Readable } from 'stream';

import fs from 'fs';
import path from 'path';
import { parse as csvParseSync } from 'csv-parse/sync';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Compute a default redirect URI based on current server port
const DEFAULT_PORT = process.env.PORT || 8080;
const DEFAULT_REDIRECT_URI = `http://localhost:${DEFAULT_PORT}/oauth2callback`;

// Multer for PDF uploads (memory)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// Generate contacts.csv from Drive filenames (number column empty)
app.post('/contacts/generate', async (req, res) => {
  try {
    const { drive, folderId } = getDriveClient();
    const files = [];
    let pageToken = undefined;
    do {
      const resp = await drive.files.list({
        q: `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`,
        fields: 'nextPageToken, files(id,name)',
        pageSize: 1000,
        pageToken
      });
      for (const f of resp.data.files || []) {
        files.push(f);
      }
      pageToken = resp.data.nextPageToken || undefined;
    } while (pageToken);

    const rows = files.map(f => {
      const base = path.basename(f.name, path.extname(f.name));
      return { name: base, number: '' };
    });

    const outAbs = path.resolve(process.cwd(), 'contacts.csv');
    const header = 'name,number\n';
    const csv = header + rows.map(r => `${r.name.replaceAll('"','""')},${r.number}`).join('\n') + '\n';
    fs.writeFileSync(outAbs, csv, 'utf8');
    return res.json({ success: true, path: outAbs, count: rows.length });
  } catch (err) {
    const msg = err?.response?.data || err?.message || 'Unknown error';
    console.error('contacts-generate error:', msg);
    return res.status(500).json({ success: false, error: msg });
  }
});

// OAuth helpers to obtain and store refresh token for user Drive
app.get('/auth/url', (req, res) => {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || DEFAULT_REDIRECT_URI;
  if (!clientId || !clientSecret) return res.status(400).json({ error: 'Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET' });
  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const url = oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/drive.file'],
    prompt: 'consent'
  });
  return res.json({ url });
});

app.get('/oauth2callback', async (req, res) => {
  try {
    const code = req.query.code;
    const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || DEFAULT_REDIRECT_URI;
    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    const { tokens } = await oAuth2Client.getToken(code);
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
    return res.send('Google Drive authorization successful. You can close this window.');
  } catch (err) {
    return res.status(500).send('OAuth error: ' + (err?.message || 'Unknown'));
  }
});

// Build Google Drive client from env
const TOKEN_PATH = path.resolve(process.cwd(), 'token.json');

function getDriveClient() {
  const folderId = process.env.DRIVE_FOLDER_ID;
  if (!folderId) throw new Error('DRIVE_FOLDER_ID not set');

  // Prefer Service Account when credentials are present
  let auth;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    auth = new google.auth.GoogleAuth({
      keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/drive']
    });
    const drive = google.drive({ version: 'v3', auth });
    return { drive, folderId };
  } else if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    const creds = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    auth = new google.auth.GoogleAuth({
      credentials: creds,
      scopes: ['https://www.googleapis.com/auth/drive']
    });
    const drive = google.drive({ version: 'v3', auth });
    return { drive, folderId };
  }

  // Fallback to OAuth2 (user Drive) if token exists and client creds provided
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || DEFAULT_REDIRECT_URI;
  if (clientId && clientSecret && fs.existsSync(TOKEN_PATH)) {
    const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    const tokens = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf-8'));
    oAuth2Client.setCredentials(tokens);
    oAuth2Client.on('tokens', (newTokens) => {
      try {
        const merged = { ...tokens, ...newTokens };
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged));
      } catch (_) {}
    });
    const drive = google.drive({ version: 'v3', auth: oAuth2Client });
    return { drive, folderId };
  }

  throw new Error('Provide GOOGLE_APPLICATION_CREDENTIALS / GOOGLE_SERVICE_ACCOUNT_JSON or OAuth client + token.json');
}

// Upload PDF to Google Drive and make it shareable
app.post('/upload-drive', upload.single('file'), async (req, res) => {
  try {
    const { receiptId, batchId } = req.body;
    if (!req.file) return res.status(400).json({ success: false, error: 'Missing file' });

    const { drive, folderId } = getDriveClient();

    const fileName = `${receiptId || 'receipt'}${batchId ? '_' + batchId : ''}.pdf`;
    const fileMetadata = {
      name: fileName,
      parents: [folderId]
    };
    const media = { mimeType: 'application/pdf', body: Readable.from(req.file.buffer) };

    const createResp = await drive.files.create({
      requestBody: fileMetadata,
      media,
      fields: 'id, webViewLink, webContentLink'
    });
    const fileId = createResp.data.id;

    // Make file public (anyone with link)
    await drive.permissions.create({ fileId, requestBody: { role: 'reader', type: 'anyone' } });
    const info = await drive.files.get({ fileId, fields: 'id, webViewLink, webContentLink' });

    return res.json({ success: true, fileId, webViewLink: info.data.webViewLink, webContentLink: info.data.webContentLink });
  } catch (err) {
    const msg = err?.response?.data || err?.message || 'Unknown error';
    console.error('upload-drive error:', msg);
    return res.status(500).json({ success: false, error: msg });
  }
});

// List files in Drive folder and ensure they are public
app.get('/drive/list-files', async (req, res) => {
  try {
    const { drive, folderId } = getDriveClient();
    const files = [];
    let pageToken = undefined;
    do {
      const resp = await drive.files.list({
        q: `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`,
        fields: 'nextPageToken, files(id,name,webViewLink,webContentLink)',
        pageSize: 1000,
        pageToken
      });
      for (const f of resp.data.files || []) {
        try {
          await drive.permissions.create({ fileId: f.id, requestBody: { role: 'reader', type: 'anyone' } });
        } catch (_) {}
        const info = await drive.files.get({ fileId: f.id, fields: 'id,name,webViewLink,webContentLink' });
        files.push(info.data);
      }
      pageToken = resp.data.nextPageToken || undefined;
    } while (pageToken);
    return res.json({ success: true, files });
  } catch (err) {
    const msg = err?.response?.data || err?.message || 'Unknown error';
    console.error('list-files error:', msg);
    return res.status(500).json({ success: false, error: msg });
  }
});

app.get('/health', async (req, res) => {
  try {
    const { drive, folderId } = getDriveClient();
    // Try to list 1 file in folder to ensure access
    await drive.files.list({ q: `'${folderId}' in parents`, pageSize: 1, fields: 'files(id,name)' });
    return res.json({ ok: true, folderId, drive: 'ok' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.response?.data || err.message });
  }
});

// Debug: list registered routes
app.get('/_routes', (req, res) => {
  try {
    const routes = [];
    const stack = (app && app._router && app._router.stack) ? app._router.stack : [];
    stack.forEach((m) => {
      if (m.route && m.route.path) {
        routes.push({ method: Object.keys(m.route.methods)[0]?.toUpperCase() || 'GET', path: m.route.path });
      }
    });
    return res.json({ routes });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

// Debug: orchestrate ping
app.get('/orchestrate/ping', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`ECI receipts server running on http://localhost:${PORT}`));
