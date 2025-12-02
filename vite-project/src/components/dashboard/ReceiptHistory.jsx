import { useState } from 'react';
import Button from '../ui/Button';
import { sendEmail, generatePDF, downloadPDF } from '../../utils/receiptUtils';
import './ReceiptHistory.css';

const ReceiptHistory = ({ history, onUpdateHistory, isLoading }) => {
  const [expandedBatch, setExpandedBatch] = useState(null);
  const [resending, setResending] = useState(null);
  const [downloading, setDownloading] = useState(null);

  const handleResend = async (batchId, record) => {
    setResending(record.receiptId);
    
    try {
      const pdfBlob = await generatePDF(record);
      const emailResult = await sendEmail(record.mobileNumber, record.receiptId);

      if (emailResult.success) {
        onUpdateHistory(prev =>
          prev.map(batch => {
            if (batch.batchId === batchId) {
              return {
                ...batch,
                records: batch.records.map(r =>
                  r.receiptId === record.receiptId
                    ? { ...r, status: 'sent', sentAt: new Date().toISOString() }
                    : r
                ),
                successCount: batch.successCount + 1,
                failedCount: batch.failedCount - 1
              };
            }
            return batch;
          })
        );
        alert('✅ Receipt resent successfully!');
      } else {
        alert('❌ Failed to resend receipt: ' + emailResult.error);
      }
    } catch (error) {
      alert('❌ Error resending receipt: ' + error.message);
    } finally {
      setResending(null);
    }
  };

  const handleDownload = async (record) => {
    setDownloading(record.receiptId);
    try {
      const result = await downloadPDF(record);
      if (result.success) {
        console.log('✅ PDF downloaded successfully');
      } else {
        alert('❌ Error downloading PDF: ' + result.error);
      }
    } catch (error) {
      alert('❌ Error downloading PDF: ' + error.message);
    } finally {
      setDownloading(null);
    }
  };

  const toggleBatch = (batchId) => {
    setExpandedBatch(expandedBatch === batchId ? null : batchId);
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="receipt-history">
        <div className="receipt-history__loading">
          <div className="spinner"></div>
          <h3>Loading receipt history...</h3>
          <p>Please wait while we fetch your data from Firebase</p>
        </div>
      </div>
    );
  }

  // Empty state
  if (!history || history.length === 0) {
    return (
      <div className="receipt-history">
        <div className="receipt-history__empty">
          <svg width="64" height="64" viewBox="0 0 20 20" fill="currentColor">
            <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"/>
            <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5z"/>
          </svg>
          <h3>No Receipt History</h3>
          <p>Upload and process Excel files to see receipt history here</p>
        </div>
      </div>
    );
  }

  return (
    <div className="receipt-history">
      <div className="receipt-history__header">
        <div>
          <h2>Receipt History</h2>
          <p>View and manage past receipt batches</p>
        </div>
        <div className="receipt-history__summary">
          <span className="summary-item">
            <strong>{history.length}</strong> Batches
          </span>
          <span className="summary-item">
            <strong>
              {history.reduce((sum, batch) => sum + batch.totalRecords, 0)}
            </strong> Total Receipts
          </span>
        </div>
      </div>

      <div className="receipt-history__list">
        {history.map((batch) => (
          <div key={batch.batchId || batch.id} className="batch-card">
            <div className="batch-card__header" onClick={() => toggleBatch(batch.batchId)}>
              <div className="batch-card__info">
                <h3>{batch.batchId}</h3>
                <p className="batch-card__filename">
                  📄 {batch.fileName}
                </p>
                <p className="batch-card__date">
                  🕒 Processed: {new Date(batch.processedDate).toLocaleString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>
              <div className="batch-card__stats">
                <div className="batch-stat batch-stat--total">
                  <span className="batch-stat__label">Total</span>
                  <span className="batch-stat__value">{batch.totalRecords}</span>
                </div>
                <div className="batch-stat batch-stat--success">
                  <span className="batch-stat__label">Sent</span>
                  <span className="batch-stat__value">{batch.successCount}</span>
                </div>
                <div className="batch-stat batch-stat--failed">
                  <span className="batch-stat__label">Failed</span>
                  <span className="batch-stat__value">{batch.failedCount}</span>
                </div>
              </div>
              <svg
                className={`batch-card__arrow ${expandedBatch === batch.batchId ? 'expanded' : ''}`}
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>
              </svg>
            </div>

            {expandedBatch === batch.batchId && (
              <div className="batch-card__details">
                <table className="details-table">
                  <thead>
                    <tr>
                      <th>Receipt ID</th>
                      <th>Name</th>
                      <th>Mobile</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Sent At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batch.records && batch.records.map((record, index) => (
                      <tr key={record.receiptId || index}>
                        <td className="receipt-id">{record.receiptId}</td>
                        <td>{record.name}</td>
                        <td>{record.mobileNumber}</td>
                        <td className="amount-cell">₹{record.totalAmount.toFixed(2)}</td>
                        <td>
                          <span className={`status-badge status-badge--${record.status}`}>
                            {record.status}
                          </span>
                        </td>
                        <td className="date-cell">
                          {record.sentAt
                            ? new Date(record.sentAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : 'N/A'}
                        </td>
                        <td>
                          <div className="action-buttons">
                            {/* Download button for ALL records (sent or failed) */}
                            <Button
                              variant="secondary"
                              size="small"
                              onClick={() => handleDownload(record)}
                              disabled={downloading === record.receiptId}
                              isLoading={downloading === record.receiptId}
                            >
                              {downloading === record.receiptId ? 'Downloading...' : '📥 Download'}
                            </Button>
                            
                            {/* Resend button only for failed receipts */}
                            {record.status === 'failed' && (
                              <Button
                                variant="accent"
                                size="small"
                                onClick={() => handleResend(batch.batchId, record)}
                                disabled={resending === record.receiptId}
                                isLoading={resending === record.receiptId}
                              >
                                🔄 Resend
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReceiptHistory;
