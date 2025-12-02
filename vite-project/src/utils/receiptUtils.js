import jsPDF from 'jspdf';

// Safely convert values to strings
const safeText = (value) => value ? String(value) : 'N/A';
const safeNumber = (value) => {
  const num = parseFloat(value);
  return isNaN(num) ? '0.00' : num.toFixed(2);
};

// Generate PDF Receipt with Perfect Manual Alignment
export const generatePDF = async (receiptData) => {
  const doc = new jsPDF();
  
  // Church Header with Perfect Alignment
  doc.setFillColor(31, 58, 95); // Deep Navy
  doc.rect(0, 0, 210, 50, 'F');
  
  // Church Name - Centered
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(26);
  doc.setFont('helvetica', 'bold');
  doc.text('ECI 1000 GOOD SHEPHERD CHURCH', 105, 28, { align: 'center' });
  
  // Receipt Details Box - Left Aligned
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  
  const leftMargin = 20;
  const rightMargin = 190;
  let yPos = 60;
  
  // Receipt Info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Receipt Information', leftMargin, yPos);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  
  yPos += 7;
  doc.text('Receipt ID:', leftMargin, yPos);
  doc.text(safeText(receiptData.receiptId), 60, yPos);
  
  yPos += 6;
  doc.text('Date:', leftMargin, yPos);
  const dateStr = receiptData.date ? new Date(receiptData.date).toLocaleDateString('en-IN') : 'N/A';
  doc.text(dateStr, 60, yPos);
  
  yPos += 6;
  doc.text('Batch ID:', leftMargin, yPos);
  doc.text(safeText(receiptData.batchId), 60, yPos);
  
  // Divider Line
  yPos += 8;
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(leftMargin, yPos, rightMargin, yPos);
  
  // Member Details - Left Aligned
  yPos += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Member Details', leftMargin, yPos);
  
  yPos += 8;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Name:', leftMargin, yPos);
  doc.text(safeText(receiptData.name), 60, yPos);
  
  yPos += 6;
  doc.text('Mobile:', leftMargin, yPos);
  doc.text(safeText(receiptData.mobileNumber), 60, yPos);
  
  // Divider Line
  yPos += 8;
  doc.line(leftMargin, yPos, rightMargin, yPos);
  
  // Offering Details Table - Manual Perfect Alignment
  yPos += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Offering Details', leftMargin, yPos);
  
  yPos += 8;
  
  // Table Header Background
  const tableTopY = yPos; // remember top of header for outer border
  doc.setFillColor(31, 58, 95);
  doc.rect(leftMargin, yPos - 5, 170, 8, 'F');
  
  // Table Header Text
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Offering Type', leftMargin + 5, yPos);
  doc.text('Amount', rightMargin - 30, yPos, { align: 'right' });
  
  yPos += 8;
  
  // Table Rows - Perfectly Aligned
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  
  // Subsidary and Tithes Offering
  doc.setFillColor(249, 249, 249);
  doc.rect(leftMargin, yPos - 5, 170, 7, 'F');
  doc.text('Subsidary and Tithes Offering', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering1), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;
  
  // Thanksgiving Offering
  doc.text('Thanksgiving Offering', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering2), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;
  
  // Child Offering
  doc.setFillColor(249, 249, 249);
  doc.rect(leftMargin, yPos - 5, 170, 7, 'F');
  doc.text('Child Offering', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering3), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;
  
  // Missionary offering
  doc.text('Missionary offering', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering4), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;
  
  // Auction Offering
  doc.setFillColor(249, 249, 249);
  doc.rect(leftMargin, yPos - 5, 170, 7, 'F');
  doc.text('Auction Offering', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering5), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;

  // Building Fund
  doc.text('Building Fund', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering6 ?? 0), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;

  // Poor Fund
  doc.setFillColor(249, 249, 249);
  doc.rect(leftMargin, yPos - 5, 170, 7, 'F');
  doc.text('Poor Fund', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering7 ?? 0), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;

  // Others
  doc.text('Others', leftMargin + 5, yPos);
  doc.text('Rs ' + safeNumber(receiptData.offering8 ?? 0), rightMargin - 5, yPos, { align: 'right' });
  yPos += 7;
  
  // Outer Table Border including header + rows (header 8px + 8 rows * 7px = 64px)
  doc.setDrawColor(31, 58, 95);
  doc.setLineWidth(0.5);
  doc.rect(leftMargin, tableTopY - 5, 170, 64);
  
  // Total Amount Box - Highlighted
  yPos += 10;
  
  // Background box for total
  doc.setFillColor(31, 58, 95);
  doc.roundedRect(leftMargin, yPos, 170, 20, 3, 3, 'F');
  
  // Total text
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Total Amount:', leftMargin + 10, yPos + 13);
  
  // Amount - Right aligned
  doc.setFontSize(18);
  doc.text('Rs ' + safeNumber(receiptData.totalAmount), rightMargin - 10, yPos + 13, { align: 'right' });
  
  // Thank you message - Centered
  const thankYouY = yPos + 35;
  doc.setTextColor(127, 155, 101); // Olive Green
  doc.setFontSize(11);
  doc.setFont('helvetica', 'italic');
  doc.text('Thank you for your generous contribution!', 105, thankYouY, { align: 'center' });
  
  // Church footer - Centered
  doc.setTextColor(100, 100, 100);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('ECI 1000 GOOD SHEPHERD CHURCH', 105, thankYouY + 10, { align: 'center' });
  
  // Divider Line
  doc.setDrawColor(200, 200, 200);
  doc.line(leftMargin, 260, rightMargin, 260);
  
  // Footer - Small print, centered
  doc.setTextColor(128, 128, 128);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('This is a computer-generated receipt and does not require a signature.', 105, 270, { align: 'center' });
  doc.text('Generated on: ' + new Date().toLocaleString('en-IN'), 105, 276, { align: 'center' });
  
  // Border around entire receipt
  doc.setDrawColor(31, 58, 95);
  doc.setLineWidth(1);
  doc.rect(10, 10, 190, 277);
  
  return doc.output('blob');
};

// Download PDF to user's computer
export const downloadPDF = async (receiptData) => {
  try {
    console.log('📥 Starting PDF generation for:', receiptData);
    const pdfBlob = await generatePDF(receiptData);
    console.log('✅ PDF generated successfully');
    
    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    link.href = url;
    const safeName = receiptData.name ? String(receiptData.name).replace(/\s+/g, '_') : 'Receipt';
    const safeId = receiptData.receiptId ? String(receiptData.receiptId) : 'unknown';
    link.download = `Receipt_${safeId}_${safeName}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    console.log('✅ PDF downloaded successfully');
    return { success: true };
  } catch (error) {
    console.error('❌ Error downloading PDF:', error);
    return { success: false, error: error.message };
  }
};

// Simulate email sending (for backward compatibility)
export const sendEmail = async (mobileNumber, receiptId) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const success = Math.random() > 0.1; // 90% success rate
      resolve({
        success,
        error: success ? null : 'Email delivery failed'
      });
    }, 800);
  });
};
