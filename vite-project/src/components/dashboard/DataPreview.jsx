import { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Button from '../ui/Button';
import { downloadPDF, generatePDF } from '../../utils/receiptUtils';
import './DataPreview.css';
import { saveReceiptBatch } from '../../services/receiptService';
import { uploadReceiptToDrive } from '../../services/driveService';
import * as XLSX from 'xlsx';

const DataPreview = ({ data, onReceiptsGenerated, onCancel }) => {
  const [records, setRecords] = useState(data.records);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [compact, setCompact] = useState(true);

  const sendOne = async (record, batchId) => {
    const receiptId = `RCP-${uuidv4().substring(0, 8).toUpperCase()}`;
    // Ensure we have a URL
    let pdfUrl = record.pdfUrl;
    if (!pdfUrl) {
      const pdfBlob = await generatePDF({ ...record, receiptId, batchId });
      const uploadRes = await uploadReceiptToDrive(pdfBlob, { batchId, receiptId });
      if (!uploadRes.success) throw new Error(uploadRes.error || 'Upload failed');
      // Prefer view link (webViewLink) over direct download
      pdfUrl = uploadRes.url || uploadRes.downloadUrl || '';
    }
    return { pdfUrl, receiptId };
  };

  const handleEdit = (record) => {
    setEditingId(record.id);
    setEditForm(record);
  };

  const handleSaveEdit = () => {
    setRecords(prev =>
      prev.map(r => (r.id === editingId ? { ...editForm, status: 'valid', errors: [] } : r))
    );
    setEditingId(null);
    setEditForm({});
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditForm({});
  };

  const handleDelete = (id) => {
    setRecords(prev => prev.filter(r => r.id !== id));
  };

  const handleDownloadOne = async (record) => {
    const receiptId = `RCP-${uuidv4().substring(0, 8).toUpperCase()}`;
    await downloadPDF({
      ...record,
      receiptId,
      batchId: 'MANUAL'
    });
  };

  const handleGenerateReceipts = async () => {
    setIsGenerating(true);
    const batchId = `BATCH-${Date.now()}`;
    const validRecords = records.filter(r => r.status === 'valid');
    const results = [];

    for (const record of validRecords) {
      try {
        const { pdfUrl, receiptId } = await sendOne(record, batchId);

        // Record result (no messaging)
        results.push({
          ...record,
          receiptId,
          status: 'generated',
          sentAt: new Date().toISOString(),
          error: null,
          messageId: null,
          pdfUrl
        });
      } catch (error) {
        results.push({
          ...record,
          receiptId: `RCP-${uuidv4().substring(0, 8).toUpperCase()}`,
          status: 'failed',
          error: error.message
        });
      }
    }

    const batch = {
      batchId,
      fileName: data.fileName,
      uploadDate: data.uploadDate,
      processedDate: new Date().toISOString(),
      totalRecords: validRecords.length,
      successCount: results.filter(r => r.status === 'generated').length,
      failedCount: results.filter(r => r.status === 'failed').length,
      records: results
    };

    // Save to Firebase
    console.log('Saving batch to Firebase...');
    const saveResult = await saveReceiptBatch(batch);
    
    if (saveResult.success) {
      console.log('Batch saved successfully!');
    } else {
      console.error('Failed to save batch:', saveResult.error);
    }

    onReceiptsGenerated(batch);
    setIsGenerating(false);
  };

  const handleGenerateExcel = async () => {
    try {
      // Ensure each record has a PDF link: generate & upload if missing
      const batchId = `BATCH-${Date.now()}`;
      const updated = [];
      for (const r of records) {
        if (!r.pdfUrl) {
          const receiptId = `RCP-${uuidv4().substring(0, 8).toUpperCase()}`;
          const pdfBlob = await generatePDF({ ...r, receiptId, batchId });
          const uploadRes = await uploadReceiptToDrive(pdfBlob, { batchId, receiptId });
          if (uploadRes.success) {
            // Prefer view link
            updated.push({ ...r, pdfUrl: uploadRes.url || uploadRes.downloadUrl || '' });
          } else {
            updated.push({ ...r, pdfUrl: '' });
          }
        } else {
          updated.push(r);
        }
      }
      setRecords(updated);

      const toWhatsappNumeric = (m) => {
        const digits = String(m || '').replace(/\D/g, '');
        const last10 = digits.slice(-10);
        if (last10.length !== 10) return null;
        // Build numeric 12-digit number: 91 + last10
        const numStr = `91${last10}`;
        // Use Number to produce a numeric cell (Excel will allow scientific display)
        return Number(numStr);
      };
      const exportRows = updated.map((row) => ({
        'WhatsApp Number': toWhatsappNumeric(row.mobileNumber),
        'Name': row.name || '',
        'Link': row.pdfUrl || ''
      }));
      const ws = XLSX.utils.json_to_sheet(exportRows, { header: ['WhatsApp Number','Name','Link'] });
      // Apply scientific notation format to the WhatsApp Number column (column A)
      if (ws['!ref']) {
        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let R = range.s.r + 1; R <= range.e.r; ++R) { // skip header row
          const addr = XLSX.utils.encode_cell({ r: R, c: 0 }); // column A
          if (ws[addr] && typeof ws[addr].v === 'number') {
            ws[addr].t = 'n';
            ws[addr].z = '0.00000E+00';
          }
        }
      }
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Receipts');
      const filename = `receipts_${new Date().toISOString().slice(0,10)}.xlsx`;
      XLSX.writeFile(wb, filename);
    } catch (e) {
      console.error('Generate Excel failed:', e);
      alert('Failed to generate Excel file');
    }
  };

  const validCount = records.filter(r => r.status === 'valid').length;
  const invalidCount = records.filter(r => r.status === 'invalid').length;

  return (
    <div className={`data-preview ${compact ? 'data-preview--compact' : ''}`}>
      <div className="data-preview__header">
        <div>
          <h2>Data Preview & Validation</h2>
          <p>Review and correct data before generating receipts</p>
        </div>
        <div className="data-preview__stats">
          <div className="stat stat--valid">
            <span className="stat__label">Valid</span>
            <span className="stat__value">{validCount}</span>
          </div>
          <div className="stat stat--invalid">
            <span className="stat__label">Invalid</span>
            <span className="stat__value">{invalidCount}</span>
          </div>
          <Button variant="secondary" size="medium" onClick={() => setCompact(c => !c)}>
            {compact ? 'Comfort mode' : 'Compact mode'}
          </Button>
        </div>
      </div>

      <div className="data-preview__table-container">
        <table className="data-preview__table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Subsidary and Tithes Offering</th>
              <th>Thanksgiving Offering</th>
              <th>Child Offering</th>
              <th>Missionary offering</th>
              <th>Auction Offering</th>
              <th>Building Fund</th>
              <th>Poor Fund</th>
              <th>Others</th>
              <th>Total</th>
              <th>Mobile</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id} className={`row--${record.status}`}>
                {editingId === record.id ? (
                  <>
                    <td>{record.id}</td>
                    <td>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="edit-input"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering1}
                        onChange={(e) => setEditForm({ ...editForm, offering1: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering2}
                        onChange={(e) => setEditForm({ ...editForm, offering2: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering3}
                        onChange={(e) => setEditForm({ ...editForm, offering3: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering4}
                        onChange={(e) => setEditForm({ ...editForm, offering4: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering5}
                        onChange={(e) => setEditForm({ ...editForm, offering5: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering6}
                        onChange={(e) => setEditForm({ ...editForm, offering6: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering7}
                        onChange={(e) => setEditForm({ ...editForm, offering7: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.offering8}
                        onChange={(e) => setEditForm({ ...editForm, offering8: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={editForm.totalAmount}
                        onChange={(e) => setEditForm({ ...editForm, totalAmount: parseFloat(e.target.value) || 0 })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        value={editForm.mobileNumber}
                        onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value })}
                        className="edit-input"
                      />
                    </td>
                    <td>
                      <input
                        type="date"
                        value={editForm.date}
                        onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                        className="edit-input edit-input--small"
                      />
                    </td>
                    <td colSpan="2">
                      <div className="action-buttons">
                        <button onClick={handleSaveEdit} className="btn-save" title="Save">✓</button>
                        <button onClick={handleCancelEdit} className="btn-cancel" title="Cancel">✕</button>
                      </div>
                    </td>
                  </>
                ) : (
                  <>
                    <td>{record.id}</td>
                    <td>{record.name}</td>
                    <td>₹{record.offering1.toFixed(2)}</td>
                    <td>₹{record.offering2.toFixed(2)}</td>
                    <td>₹{record.offering3.toFixed(2)}</td>
                    <td>₹{record.offering4.toFixed(2)}</td>
                    <td>₹{record.offering5.toFixed(2)}</td>
                    <td>₹{(record.offering6 ?? 0).toFixed(2)}</td>
                    <td>₹{(record.offering7 ?? 0).toFixed(2)}</td>
                    <td>₹{(record.offering8 ?? 0).toFixed(2)}</td>
                    <td className="amount-total">₹{record.totalAmount.toFixed(2)}</td>
                    <td>{record.mobileNumber}</td>
                    <td>{record.date}</td>
                    <td>
                      <span className={`status-badge status-badge--${record.status}`}>
                        {record.status}
                      </span>
                      {record.errors.length > 0 && (
                        <div className="error-tooltip">
                          {record.errors.join(', ')}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button onClick={() => handleEdit(record)} className="btn-edit">
                          Edit
                        </button>
                        <button onClick={() => handleDownloadOne(record)} className="btn-edit">
                          Download
                        </button>
                        <button onClick={() => handleDelete(record.id)} className="btn-delete">
                          Delete
                        </button>
                      </div>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="data-preview__actions">
        <Button variant="ghost" size="medium" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="secondary"
          size="large"
          onClick={handleGenerateExcel}
          disabled={records.length === 0 || isGenerating}
        >
          Generate Excel Sheet
        </Button>
        <Button
          variant="cta"
          size="large"
          onClick={handleGenerateReceipts}
          disabled={validCount === 0 || isGenerating}
          isLoading={isGenerating}
        >
          Generate & Upload {validCount} Receipts
        </Button>
      </div>
    </div>
  );
};

export default DataPreview;
