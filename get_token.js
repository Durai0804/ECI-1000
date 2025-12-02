import { google } from "googleapis";

const CLIENT_ID = "838608007476-jq6p3k0cbdfppmgh48pqh8ddh6vtoq2u.apps.googleusercontent.com";
const CLIENT_SECRET = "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";
const REDIRECT_URI = "http://localhost:8081/oauth2callback";   // same as step 1

const oauth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);

async function getTokens() {
  const code = process.argv[2]; // read code from command line

  if (!code) {
    console.log("❌ Please run: node get-token.js <AUTH_CODE>");
    return;
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    console.log("✅ Tokens generated successfully:");
    console.log(tokens);
  } catch (err) {
    console.error("❌ Error:", err);
  }
}

getTokens();
