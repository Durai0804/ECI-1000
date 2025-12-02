import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Button from '../ui/Button';
import './ExcelUpload.css';

const ExcelUpload = ({ onDataUploaded }) => {
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const requiredColumns = [
    'S.no',
    'Name',
    'Subsidary and Tithes Offering',
    'Thanksgiving Offering',
    'Child Offering',
    'Missionary offering',
    'Auction Offering',
    'Building Fund',
    'Poor Fund',
    'Others',
    'Total',
    'Mobile number'
  ];

  // Normalize a header for comparison: trim, lowercase, remove non-alphanumerics except spaces, collapse spaces
  const normalize = (s = '') => String(s)
    .trim()
    .toLowerCase()
    .replace(/[_\.]/g, ' ')
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ');

  // Canonical keys and accepted variants (normalized)
  const headerAliases = {
    sno: ['s no', 'sno', 's number', 's num', 'sno.', 's. no', 's. no.', 's. no', 's no.'],
    name: ['name'],
    offering1: ['subsidary and tithes offering', 'subsisdary and tithes offering', 'subsidiary and tithes offering', 'tithes offering', 'tithe offering'],
    offering2: ['thanksgiving offering', 'thanks giving offering', 'thanks giving'],
    offering3: ['child offering', 'children offering', 'kids offering'],
    offering4: ['missionary offering', 'missionary offering', 'missionary offerring', 'mission offering'],
    offering5: ['auction offering'],
    offering6: ['building fund', 'building offering', 'building'],
    offering7: ['poor fund', 'poor offering', 'benevolence fund'],
    offering8: ['others', 'other'],
    total: ['total', 'total amount'],
    mobile: ['mobile number', 'mobile no', 'mobile', 'phone number', 'phone']
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      handleFileSelection(selectedFile);
    }
  };

  const handleFileSelection = (selectedFile) => {
    setError('');
    
    const fileExtension = selectedFile.name.split('.').pop().toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(fileExtension)) {
      setError('Please upload a valid Excel file (.xlsx, .xls, or .csv)');
      setFile(null);
      return;
    }
    setFile(selectedFile);
  };

  const validateColumns = (columns) => {
    if (!columns || columns.length === 0) {
      return { valid: false, message: 'Excel file is empty' };
    }


    // Build headerMap from actual column names to canonical keys
    const headerMap = {};
    const used = new Set();
    const findAlias = (targetKey) => {
      const options = headerAliases[targetKey] || [];
      for (const col of columns) {
        if (used.has(col)) continue;
        const n = normalize(col);
        if (options.includes(n)) {
          used.add(col);
          return col;
        }
      }
      return null;
    };

    const requiredOrderKeys = ['sno','name','offering1','offering2','offering3','offering4','offering5','offering6','offering7','offering8','total','mobile'];
    const missing = [];
    requiredOrderKeys.forEach((key, idx) => {
      const match = findAlias(key);
      if (match) headerMap[key] = match; else missing.push(requiredColumns[idx]);
    });

    if (missing.length > 0) {
      return {
        valid: false,
        message: `Missing required columns: ${missing.join(', ')}`
      };
    }

    // Enforce order by comparing normalized forms
    for (let i = 0; i < requiredColumns.length; i++) {
      const expectedKey = requiredOrderKeys[i];
      const expectedVariants = headerAliases[expectedKey];
      const actual = columns[i];
      if (!expectedVariants.includes(normalize(actual))) {
        return {
          valid: false,
          message: `Incorrect column order. Expected '${requiredColumns[i]}' at position ${i + 1}, found '${actual || 'N/A'}'`
        };
      }
    }

    return { valid: true, headerMap };
  };

  const processExcelData = (data, headerMap) => {
    return data.map((row, index) => {
      const offering1 = parseFloat(row[headerMap.offering1]) || 0;
      const offering2 = parseFloat(row[headerMap.offering2]) || 0;
      const offering3 = parseFloat(row[headerMap.offering3]) || 0;
      const offering4 = parseFloat(row[headerMap.offering4]) || 0;
      const offering5 = parseFloat(row[headerMap.offering5]) || 0;
      const offering6 = parseFloat(row[headerMap.offering6]) || 0;
      const offering7 = parseFloat(row[headerMap.offering7]) || 0;
      const offering8 = parseFloat(row[headerMap.offering8]) || 0;
      const totalAmount = parseFloat(row[headerMap.total]) || 0;

      const calculatedTotal = offering1 + offering2 + offering3 + offering4 + offering5 + offering6 + offering7 + offering8;

      return {
        id: parseInt(row[headerMap.sno]) || index + 1,
        name: row[headerMap.name] || '',
        offering1,
        offering2,
        offering3,
        offering4,
        offering5,
        offering6,
        offering7,
        offering8,
        totalAmount,
        calculatedTotal,
        mobileNumber: row[headerMap.mobile] ? String(row[headerMap.mobile]) : '',
        date: row['Date'] || new Date().toISOString().split('T')[0],
        status: 'pending',
        errors: []
      };
    });
  };

  const validateRecords = (records) => {
    return records.map(record => {
      const errors = [];
      
      if (!record.name || record.name.trim() === '') {
        errors.push('Name is required');
      }
      
      if (record.totalAmount <= 0 && record.calculatedTotal <= 0) {
        errors.push('At least one offering amount is required');
      }

      if (record.totalAmount > 0 && record.calculatedTotal > 0) {
        if (Math.abs(record.totalAmount - record.calculatedTotal) > 0.01) {
          errors.push('Total Amount mismatch with sum of offerings');
        }
      }
      
      if (!record.mobileNumber || record.mobileNumber.length < 10) {
        errors.push('Valid mobile number is required (10 digits)');
      }
      
      // Date is optional; will default to today if missing

      return {
        ...record,
        errors,
        status: errors.length > 0 ? 'invalid' : 'valid'
      };
    });
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file first');
      return;
    }

    setIsProcessing(true);
    setError('');

    try {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          // Extract header row exactly as present in the sheet
          const rowsMatrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, blankrows: false });
          const headers = Array.isArray(rowsMatrix) && rowsMatrix.length > 0 ? rowsMatrix[0].map(h => (h == null ? '' : String(h))) : [];

          // Parse data rows as objects using default header detection
          const jsonData = XLSX.utils.sheet_to_json(worksheet);

          const validation = validateColumns(headers);
          if (!validation.valid) {
            setError(validation.message);
            setIsProcessing(false);
            return;
          }

          const processedData = processExcelData(jsonData, validation.headerMap);
          const validatedData = validateRecords(processedData);

          onDataUploaded({
            records: validatedData,
            fileName: file.name,
            uploadDate: new Date().toISOString(),
            totalRecords: validatedData.length,
            validRecords: validatedData.filter(r => r.status === 'valid').length,
            invalidRecords: validatedData.filter(r => r.status === 'invalid').length
          });

          setFile(null);
          setIsProcessing(false);
        } catch (err) {
          setError('Error processing Excel file: ' + err.message);
          setIsProcessing(false);
        }
      };

      reader.onerror = () => {
        setError('Error reading file');
        setIsProcessing(false);
      };

      reader.readAsArrayBuffer(file);
    } catch (err) {
      setError('Error uploading file: ' + err.message);
      setIsProcessing(false);
    }
  };

  const handleBrowseClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  const handleDropzoneClick = () => {
    if (!file) {
      fileInputRef.current?.click();
    }
  };

  return (
    <div className="excel-upload">
      <div className="excel-upload__card">
        <div className="excel-upload__header">
          <h2>Upload Weekly Offering Excel Sheet</h2>
          <p>Upload your Excel file to process member offerings</p>
        </div>

        <div className="excel-upload__requirements">
          <h3>Required Columns:</h3>
          <div className="columns-grid">
            {requiredColumns.map(col => (
              <div key={col} className="column-item">
                <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"/>
                </svg>
                <span>{col}</span>
              </div>
            ))}
          </div>
        </div>

        <div 
          className={`excel-upload__dropzone ${dragActive ? 'excel-upload__dropzone--active' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={handleDropzoneClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            id="file-upload"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="excel-upload__input"
          />
          <div className="excel-upload__dropzone-content">
            <svg className="excel-upload__icon" width="64" height="64" viewBox="0 0 24 24" fill="none">
              <path d="M7 18C5.17107 18.4117 4 19.0443 4 19.7537C4 20.9943 7.58172 22 12 22C16.4183 22 20 20.9943 20 19.7537C20 19.0443 18.8289 18.4117 17 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              <path d="M14.5 9C14.5 10.3807 13.3807 11.5 12 11.5C10.6193 11.5 9.5 10.3807 9.5 9C9.5 7.61929 10.6193 6.5 12 6.5C13.3807 6.5 14.5 7.61929 14.5 9Z" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M13.2574 17.4936C12.9201 17.8184 12.4693 18 12.0002 18C11.531 18 11.0802 17.8184 10.7429 17.4936C7.6543 14.5008 3.51519 11.1575 5.53371 6.30373C6.6251 3.67932 9.24494 2 12.0002 2C14.7554 2 17.3752 3.67933 18.4666 6.30373C20.4826 11.1514 16.3536 14.5111 13.2574 17.4936Z" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
            
            {file ? (
              <div className="excel-upload__file-info">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <span className="excel-upload__filename">{file.name}</span>
                <span className="excel-upload__filesize">
                  ({(file.size / 1024).toFixed(2)} KB)
                </span>
              </div>
            ) : (
              <>
                <span className="excel-upload__text">
                  Drag and drop your Excel file here
                </span>
                <span className="excel-upload__divider">or</span>
                <div onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="button"
                    variant="secondary"
                    size="medium"
                    onClick={handleBrowseClick}
                  >
                    Browse Files
                  </Button>
                </div>
              </>
            )}
            
            <span className="excel-upload__hint">
              Supported formats: .xlsx, .xls, .csv (Max 10MB)
            </span>
          </div>
        </div>

        {error && (
          <div className="excel-upload__error">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"/>
            </svg>
            {error}
          </div>
        )}

        <div className="excel-upload__actions">
          {file && (
            <Button
              type="button"
              variant="ghost"
              size="medium"
              onClick={() => {
                setFile(null);
                setError('');
              }}
            >
              Clear Selection
            </Button>
          )}
          <Button
            type="button"
            variant="cta"
            size="large"
            fullWidth={!file}
            onClick={handleUpload}
            disabled={!file}
            isLoading={isProcessing}
          >
            {isProcessing ? 'Processing...' : 'Upload and Validate'}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ExcelUpload;
