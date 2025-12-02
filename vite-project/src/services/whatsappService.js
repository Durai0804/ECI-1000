// Client-side WhatsApp sender that calls the standalone receipts server
// Configure VITE_RECEIPTS_SERVER_URL in your .env (defaults to http://localhost:8080)

const API_BASE = import.meta.env.VITE_RECEIPTS_SERVER_URL || 'http://localhost:8080';
const WA_ENDPOINT = `${API_BASE}/send-whatsapp`;

export const sendWhatsApp = async ({ to, message, previewUrl = true, templateVars }) => {
  try {
    const res = await fetch(WA_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, message, preview_url: previewUrl, templateVars })
    });
    if (!res.ok) {
      const t = await res.text();
      return { success: false, error: `HTTP ${res.status}: ${t}` };
    }
    const data = await res.json();
    return { success: !!data.success, messageId: data.messageId, error: data.error };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
