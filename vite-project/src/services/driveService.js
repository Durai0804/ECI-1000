// Upload a PDF blob to your local receipts server (Google Drive backend)
// Endpoint: POST /upload-drive, multipart/form-data with fields: file (pdf), receiptId, batchId
const API_BASE = import.meta.env.VITE_RECEIPTS_SERVER_URL || 'http://localhost:8080';

export const uploadReceiptToDrive = async (pdfBlob, { batchId, receiptId }) => {
  try {
    const formData = new FormData();
    formData.append('file', pdfBlob, `${receiptId}.pdf`);
    formData.append('receiptId', receiptId);
    formData.append('batchId', batchId);

    const resp = await fetch(`${API_BASE}/upload-drive`, {
      method: 'POST',
      body: formData
    });

    if (!resp.ok) {
      const t = await resp.text();
      return { success: false, error: `HTTP ${resp.status}: ${t}` };
    }
    const data = await resp.json();
    if (!data.success) return { success: false, error: data.error || 'Upload failed' };
    // Prefer webViewLink for viewing, webContentLink for direct download
    return { success: true, url: data.webViewLink, downloadUrl: data.webContentLink, fileId: data.fileId };
  } catch (err) {
    return { success: false, error: err.message };
  }
};

export const listDriveFiles = async () => {
  try {
    const resp = await fetch(`${API_BASE}/drive/list-files`);
    if (!resp.ok) {
      const t = await resp.text();
      return { success: false, error: `HTTP ${resp.status}: ${t}` };
    }
    const data = await resp.json();
    if (!data.success) return { success: false, error: data.error || 'List failed' };
    return { success: true, files: data.files || [] };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
