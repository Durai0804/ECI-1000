import { 
  collection, 
  addDoc, 
  getDocs, 
  doc, 
  updateDoc,
  query,
  orderBy,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase/config';

// Save receipt batch to Firestore
export const saveReceiptBatch = async (batchData) => {
  try {
    const docRef = await addDoc(collection(db, 'receiptBatches'), {
      batchId: batchData.batchId,
      fileName: batchData.fileName,
      uploadDate: batchData.uploadDate,
      processedDate: batchData.processedDate,
      totalRecords: batchData.totalRecords,
      successCount: batchData.successCount,
      failedCount: batchData.failedCount,
      records: batchData.records,
      createdAt: serverTimestamp()
    });
    
    console.log('Batch saved with ID:', docRef.id);
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Error saving batch:', error);
    return { success: false, error: error.message };
  }
};


// Get all receipt batches
export const getReceiptBatches = async () => {
  try {
    const q = query(
      collection(db, 'receiptBatches'), 
      orderBy('createdAt', 'desc')
    );
    const querySnapshot = await getDocs(q);
    const batches = [];
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      batches.push({ 
        id: doc.id,
        ...data,
        // Convert Firestore timestamp to ISO string
        createdAt: data.createdAt instanceof Timestamp 
          ? data.createdAt.toDate().toISOString() 
          : data.createdAt
      });
    });
    
    console.log('Loaded batches:', batches.length);
    return { success: true, data: batches };
  } catch (error) {
    console.error('Error getting batches:', error);
    return { success: false, error: error.message };
  }
};

// Update receipt status
export const updateReceiptStatus = async (batchDocId, recordIndex, updates) => {
  try {
    const batchRef = doc(db, 'receiptBatches', batchDocId);
    const updateData = {};
    
    Object.keys(updates).forEach(key => {
      updateData[`records.${recordIndex}.${key}`] = updates[key];
    });
    
    updateData.updatedAt = serverTimestamp();
    
    await updateDoc(batchRef, updateData);
    return { success: true };
  } catch (error) {
    console.error('Error updating status:', error);
    return { success: false, error: error.message };
  }
};
