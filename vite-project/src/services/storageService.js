import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// Upload a PDF blob to Firebase Storage and return its download URL
// path: receipts/{batchId}/{receiptId}.pdf
export const uploadReceiptPdf = async (pdfBlob, { batchId, receiptId }) => {
  try {
    const storage = getStorage();
    const fileRef = ref(storage, `receipts/${batchId}/${receiptId}.pdf`);
    const metadata = { contentType: 'application/pdf' };
    await uploadBytes(fileRef, pdfBlob, metadata);
    const url = await getDownloadURL(fileRef);
    return { success: true, url };
  } catch (error) {
    console.error('uploadReceiptPdf error:', error);
    return { success: false, error: error.message };
  }
};
