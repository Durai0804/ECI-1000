const API_BASE = import.meta.env.VITE_RECEIPTS_SERVER_URL || 'http://localhost:8080';

export async function orchestrate({ message, delayMs, limit, dryRun, contacts }) {
  const res = await fetch(`${API_BASE}/orchestrate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, delayMs, limit, dryRun, contacts })
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`HTTP ${res.status}: ${t}`);
  }
  return await res.json();
}
