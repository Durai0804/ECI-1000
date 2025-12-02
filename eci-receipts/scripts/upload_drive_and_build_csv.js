#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import FormData from 'form-data';
import { parse } from 'csv-parse/sync';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function usage() {
  console.log([
    'Usage: node scripts/upload_drive_and_build_csv.js --folder <pdf_folder> --out <receipts.csv> [--server http://localhost:8080] [--contacts contacts.csv] [--batch BATCH] [--delay 500]',
    '',
    'PDF folder: contains *.pdf files renamed like JohnDoe.pdf or MaryPeter.pdf',
    'Contacts CSV (optional): columns: name,number',
    'Output CSV columns: name,number,pdf'
  ].join('\n'));
}

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return fallback;
}

function readContacts(contactsPath) {
  if (!contactsPath) return new Map();
  const abs = path.isAbsolute(contactsPath) ? contactsPath : path.resolve(process.cwd(), contactsPath);
  if (!fs.existsSync(abs)) {
    console.warn('Contacts CSV not found, continuing without numbers:', abs);
    return new Map();
  }
  const content = fs.readFileSync(abs, 'utf8');
  const rows = parse(content, { columns: true, skip_empty_lines: true, trim: true });
  const map = new Map();
  for (const r of rows) {
    const name = String(r.name || '').trim();
    if (!name) continue;
    map.set(name.toLowerCase(), String(r.number || '').trim());
  }
  return map;
}

function csvEscape(val) {
  const s = val == null ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

(async () => {
  try {
    const folder = getArg('--folder');
    const out = getArg('--out');
    const server = getArg('--server', process.env.RECEIPTS_SERVER_URL || 'http://localhost:8080');
    const contactsFile = getArg('--contacts');
    const batch = getArg('--batch');
    const delayMs = parseInt(getArg('--delay', '500'), 10);

    if (!folder || !out) {
      usage();
      process.exit(1);
    }

    const absFolder = path.isAbsolute(folder) ? folder : path.resolve(process.cwd(), folder);
    if (!fs.existsSync(absFolder)) {
      console.error('Folder not found:', absFolder);
      process.exit(1);
    }

    const contacts = readContacts(contactsFile);

    const files = fs.readdirSync(absFolder).filter(f => f.toLowerCase().endsWith('.pdf'));
    if (files.length === 0) {
      console.error('No PDF files found in folder:', absFolder);
      process.exit(1);
    }

    const outAbs = path.isAbsolute(out) ? out : path.resolve(process.cwd(), out);
    const rows = [];

    for (const file of files) {
      const full = path.join(absFolder, file);
      const base = path.basename(file, path.extname(file));
      const name = base; // Use filename (without .pdf) as name

      const fd = new FormData();
      fd.append('file', fs.createReadStream(full));
      fd.append('receiptId', base);
      if (batch) fd.append('batchId', batch);

      try {
        const resp = await axios.post(`${server}/upload-drive`, fd, {
          headers: fd.getHeaders(),
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
          timeout: 120000
        });
        const link = resp.data?.webViewLink || resp.data?.webContentLink || '';
        const number = contacts.get(name.toLowerCase()) || '';
        rows.push({ name, number, pdf: link });
        console.log(`[UPLOADED] ${file} -> ${link}`);
      } catch (e) {
        const detail = e?.response?.data || e.message;
        console.error(`[UPLOAD FAIL] ${file} ->`, detail);
        rows.push({ name, number: contacts.get(name.toLowerCase()) || '', pdf: '' });
      }

      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
    }

    const header = 'name,number,pdf\n';
    const content = header + rows.map(r => [csvEscape(r.name), csvEscape(r.number), csvEscape(r.pdf)].join(',')).join('\n') + '\n';
    fs.writeFileSync(outAbs, content, 'utf8');
    console.log('CSV written:', outAbs);
  } catch (err) {
    console.error('Fatal error:', err?.response?.data || err.message);
    process.exit(1);
  }
})();
