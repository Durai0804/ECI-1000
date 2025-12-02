import functions from 'firebase-functions';
import admin from 'firebase-admin';
import express from 'express';
import cors from 'cors';

admin.initializeApp();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// Health endpoint
app.get('/health', (req, res) => {
  return res.json({ ok: true });
});

export const api = functions.region('asia-south1').https.onRequest(app);
