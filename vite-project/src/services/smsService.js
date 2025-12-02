// Client-side SMS sender that calls the standalone receipts server
// Configure VITE_RECEIPTS_SERVER_URL in your .env (defaults to http://localhost:8080)
// The backend accepts: { to: "+91XXXXXXXXXX", message: "..." } and returns { success, messageId, error }

const API_BASE = import.meta.env.VITE_RECEIPTS_SERVER_URL || 'http://localhost:8080';
const SMS_ENDPOINT = `${API_BASE}/send-sms`;

export const sendSmsLink = async ({ to, url, name, receiptId }) => {
  if (!SMS_ENDPOINT) {
    return { success: false, error: 'SMS endpoint not configured. Set VITE_SMS_FUNCTION_URL in .env' };
  }

  const text = `Dear ${name || 'Member'}, your offering receipt ${receiptId} is ready. Download: ${url}`;

  try {
    const res = await fetch(SMS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, message: text })
    });
    if (!res.ok) {
      const t = await res.text();
      return { success: false, error: `SMS HTTP ${res.status}: ${t}` };
    }
    const data = await res.json();
    return { success: !!data.success, messageId: data.messageId, error: data.error };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
