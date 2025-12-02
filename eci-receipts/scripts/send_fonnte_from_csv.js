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
  console.log(
    [
      'Usage: node scripts/send_fonnte_from_csv.js --csv <file.csv> [--token <FONNTE_TOKEN>] [--message "text"] [--delay 1000] [--country 91]',
      '',
      'CSV columns (header required): name,number,pdf',
      'Message supports {name} placeholder. The PDF link will be appended automatically.'
    ].join('\n')
  );
}

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  return fallback;
}

async function sendFonnte({ token, to, message, link }) {
  const fd = new FormData();
  fd.append('target', to);
  fd.append('message', message);
  if (link) {
    fd.append('file', link);
  }
  const resp = await axios.post('https://api.fonnte.com/send', fd, {
    headers: { Authorization: token, ...fd.getHeaders() },
    timeout: 30000
  });
  return resp.data;
}

(async () => {
  try {
    const csvPath = getArg('--csv');
    const token = getArg('--token', process.env.FONNTE_TOKEN);
    const template = getArg('--message', 'Your offering receipt, {name}.');
    const delayMs = parseInt(getArg('--delay', '1000'), 10);
    const country = getArg('--country', '91');

    if (!csvPath) {
      usage();
      process.exit(1);
    }
    if (!token) {
      console.error('FONNTE token missing. Provide --token or set FONNTE_TOKEN in environment.');
      process.exit(1);
    }

    const abs = path.isAbsolute(csvPath) ? csvPath : path.resolve(process.cwd(), csvPath);
    if (!fs.existsSync(abs)) {
      console.error('CSV not found:', abs);
      process.exit(1);
    }

    const content = fs.readFileSync(abs, 'utf8');
    const rows = parse(content, { columns: true, skip_empty_lines: true, trim: true });

    let sent = 0, failed = 0;
    for (const row of rows) {
      const name = row.name || '';
      let number = String(row.number || '').trim();
      const pdf = String(row.pdf || '').trim();

      if (!number) {
        console.warn('Skipping row without number:', row);
        failed++;
        continue;
      }
      // Normalize number: keep 10 digits or allow international. For India, add prefix if 10-digit provided.
      const digits = number.replace(/\D/g, '');
      const target = digits.length === 10 ? `${country}${digits}` : digits;

      const msg = `${template.replace('{name}', name)} ${pdf ? pdf : ''}`.trim();

      try {
        const data = await sendFonnte({ token, to: target, message: msg, link: pdf || '' });
        console.log(`[OK] ${target} ->`, data);
        sent++;
      } catch (e) {
        const detail = e?.response?.data || e.message;
        console.error(`[FAIL] ${target} ->`, detail);
        failed++;
      }

      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
    }

    console.log(`Done. Sent=${sent}, Failed=${failed}`);
    if (failed > 0) process.exitCode = 2;
  } catch (err) {
    console.error('Fatal error:', err?.response?.data || err.message);
    process.exit(1);
  }
})();
