import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ExcelUpload from './dashboard/ExcelUpload';
import DataPreview from './dashboard/DataPreview';
import ReceiptHistory from './dashboard/ReceiptHistory';
import Button from './ui/Button';
import { getReceiptBatches } from '../services/receiptService';

import logo from '../assets/ECI-logo.png';
import './Dashboard.css';

const Dashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('upload');
  const [uploadedData, setUploadedData] = useState(null);
  const [receiptHistory, setReceiptHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');
    navigate('/login');
  };

  const handleDataUploaded = (data) => {
    setUploadedData(data);
    setActiveTab('preview');
  };

  const handleReceiptsGenerated = (batch) => {
    // Add new batch to the beginning of history
    setReceiptHistory(prev => [batch, ...prev]);
    // Stay on the current tab and keep the uploaded data visible
  };

  // Load receipt history from Firebase on component mount
  useEffect(() => {
    const loadHistory = async () => {
      console.log('Loading receipt history from Firebase...');
      setIsLoadingHistory(true);
      
      try {
        const result = await getReceiptBatches();
        
        if (result.success) {
          console.log('✅ Loaded batches:', result.data.length);
          setReceiptHistory(result.data);
        } else {
          console.error('❌ Failed to load history:', result.error);
        }
      } catch (error) {
        console.error('❌ Error loading history:', error);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    loadHistory();
  }, []);

  return (
    <div className="dashboard">
      {/* Theme toggle removed */}
      
      {/* Header */}
      <header className="dashboard__header">
        <div className="dashboard__header-content">
          <div className="dashboard__branding">
            <div className="dashboard__logo">
              <img src={logo} alt="ECI-1000 Logo" className="dashboard__logo-img" />
            </div>
            <div>
              <h1 className="dashboard__title">ECI-1000 E-Receipt System</h1>
              <p className="dashboard__subtitle">Evangelical Church of India • Administrator Dashboard</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button variant="primary" size="small" onClick={handleLogout}>
            Logout
            </Button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="dashboard__nav">
        <button
          className={`dashboard__nav-item ${activeTab === 'upload' ? 'active' : ''}`}
          onClick={() => setActiveTab('upload')}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5.5 13a3.5 3.5 0 01-.369-6.98 4 4 0 117.753-1.977A4.5 4.5 0 1113.5 13H11V9.413l1.293 1.293a1 1 0 001.414-1.414l-3-3a1 1 0 00-1.414 0l-3 3a1 1 0 001.414 1.414L9 9.414V13H5.5z"/>
          </svg>
          Upload Excel
        </button>
        <button
          className={`dashboard__nav-item ${activeTab === 'preview' ? 'active' : ''}`}
          onClick={() => setActiveTab('preview')}
          disabled={!uploadedData}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
            <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"/>
          </svg>
          Data Preview
        </button>
        <button
          className={`dashboard__nav-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
            <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z"/>
            <path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"/>
          </svg>
          Receipt History
          {receiptHistory.length > 0 && (
            <span className="badge">{receiptHistory.length}</span>
          )}
        </button>
      </nav>

      {/* Content Area */}
      <main className="dashboard__content">
        {activeTab === 'upload' && (
          <ExcelUpload onDataUploaded={handleDataUploaded} />
        )}
        {activeTab === 'preview' && uploadedData && (
          <DataPreview 
            data={uploadedData} 
            onReceiptsGenerated={handleReceiptsGenerated}
            onCancel={() => {
              setUploadedData(null);
              setActiveTab('upload');
            }}
          />
        )}
        {activeTab === 'history' && (
          <ReceiptHistory 
            history={receiptHistory}
            onUpdateHistory={setReceiptHistory}
            isLoading={isLoadingHistory}
          />
        )}
      </main>
    </div>
  );
};

export default Dashboard;
