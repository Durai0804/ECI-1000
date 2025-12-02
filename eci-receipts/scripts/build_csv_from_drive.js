#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { parse } from 'csv-parse/sync';

function usage() {
  console.log([
    'Usage: node scripts/build_csv_from_drive.js --out receipts.csv [--server http://localhost:8081] [--contacts contacts.csv]',
    '',
    'Contacts CSV (optional): columns: name,number',
    'Output CSV columns: name,number,pdf (name comes from Drive file name without extension)'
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
    const out = getArg('--out');
    const server = getArg('--server', process.env.RECEIPTS_SERVER_URL || 'http://localhost:8081');
    const contactsFile = getArg('--contacts');

    if (!out) {
      usage();
      process.exit(1);
    }

    const contacts = readContacts(contactsFile);

    const { data } = await axios.get(`${server}/drive/list-files`, { timeout: 60000 });
    if (!data?.success) {
      console.error('Drive list failed:', data);
      process.exit(1);
    }
    const files = data.files || [];

    const rows = files.map(f => {
      const base = path.basename(f.name, path.extname(f.name));
      const number = contacts.get(base.toLowerCase()) || '';
      const pdf = f.webViewLink || f.webContentLink || '';
      return { name: base, number, pdf };
    });

    const outAbs = path.isAbsolute(out) ? out : path.resolve(process.cwd(), out);
    const header = 'name,number,pdf\n';
    const content = header + rows.map(r => [csvEscape(r.name), csvEscape(r.number), csvEscape(r.pdf)].join(',')).join('\n') + '\n';
    fs.writeFileSync(outAbs, content, 'utf8');
    console.log('CSV written:', outAbs, `(${rows.length} rows)`);
  } catch (err) {
    console.error('Fatal error:', err?.response?.data || err.message);
    process.exit(1);
  }
})();
