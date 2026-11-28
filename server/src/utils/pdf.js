import PDFDocument from 'pdfkit';

function createBaseDocument(title) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  // Company Header
  doc.fontSize(18).font('Helvetica-Bold').fillColor('#0284c7').text('TRIVECTOR SOLUTIONS', 40, 40);
  doc.fontSize(8).font('Helvetica').fillColor('#475569')
    .text('Industrial Automation | Drives | Robotics | Control Panels', 40, 62)
    .text('Plot 42, Peenya Industrial Area, Phase II, Bangalore - 560058', 40, 72)
    .text('GSTIN: 29AABCT1360Z1Z5 | Email: contact@trivector360.local | Phone: +91 80 4111 3600', 40, 82);

  // Document Title Banner
  doc.fontSize(14).font('Helvetica-Bold').fillColor('#0f172a').text(title.toUpperCase(), 350, 40, { align: 'right' });
  doc.moveTo(40, 98).lineTo(555, 98).strokeColor('#cbd5e1').lineWidth(1).stroke();

  return doc;
}

export function generateQuotationPdf(quote, items = [], customer = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = createBaseDocument('Commercial Quotation');
      const buffers = [];
      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      // Metadata section
      let y = 110;
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#1e293b').text('QUOTATION DETAILS', 40, y);
      doc.text('CUSTOMER / BILL TO', 300, y);
      y += 14;

      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(`Quote No: ${quote.quote_no || 'DRAFT'}`, 40, y);
      doc.text(`Company: ${customer.company_name || quote.company_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Date: ${new Date(quote.created_at || Date.now()).toLocaleDateString('en-IN')}`, 40, y);
      doc.text(`Contact: ${customer.contact_name || quote.contact_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Valid Until: ${quote.valid_until ? new Date(quote.valid_until).toLocaleDateString('en-IN') : '30 Days'}`, 40, y);
      doc.text(`GSTIN: ${customer.gstin || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Status: ${quote.status || 'Draft'}`, 40, y);
      doc.text(`Address: ${customer.billing_address || 'As per records'}`, 300, y);

      // Line items table
      y += 25;
      doc.rect(40, y, 515, 20).fill('#f1f5f9');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('#', 45, y + 6);
      doc.text('Description / Specifications', 70, y + 6);
      doc.text('Qty', 310, y + 6, { width: 40, align: 'right' });
      doc.text('Unit Rate', 360, y + 6, { width: 60, align: 'right' });
      doc.text('GST %', 430, y + 6, { width: 40, align: 'right' });
      doc.text('Total (INR)', 480, y + 6, { width: 70, align: 'right' });

      y += 24;
      doc.font('Helvetica').fillColor('#334155');
      items.forEach((item, idx) => {
        const itemTotal = Number(item.line_total || item.quantity * item.unit_price);
        doc.text(`${idx + 1}`, 45, y);
        doc.text(item.description || item.name || 'Industrial Item', 70, y, { width: 235 });
        doc.text(`${Number(item.quantity)}`, 310, y, { width: 40, align: 'right' });
        doc.text(`₹${Number(item.unit_price).toLocaleString('en-IN')}`, 360, y, { width: 60, align: 'right' });
        doc.text(`${item.gst_rate || 18}%`, 430, y, { width: 40, align: 'right' });
        doc.text(`₹${itemTotal.toLocaleString('en-IN')}`, 480, y, { width: 70, align: 'right' });
        y += 18;
      });

      // Totals
      y += 10;
      doc.moveTo(40, y).lineTo(555, y).strokeColor('#e2e8f0').stroke();
      y += 8;
      doc.font('Helvetica-Bold');
      doc.text('Subtotal:', 360, y, { width: 100, align: 'right' });
      doc.text(`₹${Number(quote.subtotal || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });
      y += 14;
      doc.text('Applicable GST (CGST+SGST/IGST):', 300, y, { width: 160, align: 'right' });
      doc.text(`₹${Number(quote.tax_total || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });
      y += 16;
      doc.fontSize(10).fillColor('#0284c7');
      doc.text('Grand Total:', 360, y, { width: 100, align: 'right' });
      doc.text(`₹${Number(quote.grand_total || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });

      // Terms
      y += 30;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#1e293b').text('TERMS & CONDITIONS:', 40, y);
      y += 12;
      doc.font('Helvetica').fillColor('#64748b')
        .text('1. Payment: 30% advance with purchase order, balance against proforma before dispatch.', 40, y)
        .text('2. Delivery: 3 to 4 weeks from date of technically and commercially clear order.', 40, y + 10)
        .text('3. Warranty: 12 months from date of commissioning or 18 months from delivery.', 40, y + 20)
        .text('4. Taxes: GST extra as applicable at time of invoicing.', 40, y + 30);

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

export function generateInvoicePdf(inv, items = [], customer = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = createBaseDocument('Tax Invoice');
      const buffers = [];
      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      let y = 110;
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#1e293b').text('INVOICE DETAILS', 40, y);
      doc.text('BILLED TO', 300, y);
      y += 14;

      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(`Invoice No: ${inv.invoice_no}`, 40, y);
      doc.text(`Customer: ${customer.company_name || inv.company_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Invoice Date: ${new Date(inv.invoice_date || Date.now()).toLocaleDateString('en-IN')}`, 40, y);
      doc.text(`GSTIN: ${customer.gstin || inv.customer_gstin || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Due Date: ${inv.due_date ? new Date(inv.due_date).toLocaleDateString('en-IN') : 'Net 30'}`, 40, y);
      doc.text(`Place of Supply: ${inv.place_of_supply || 'Karnataka (29)'}`, 300, y);
      y += 12;
      doc.text(`Payment Status: ${inv.status}`, 40, y);
      doc.text(`Address: ${customer.billing_address || 'As per PO records'}`, 300, y);

      y += 25;
      doc.rect(40, y, 515, 20).fill('#f1f5f9');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('#', 45, y + 6);
      doc.text('Item Description & HSN', 70, y + 6);
      doc.text('Qty', 310, y + 6, { width: 40, align: 'right' });
      doc.text('Rate', 360, y + 6, { width: 60, align: 'right' });
      doc.text('Taxable', 420, y + 6, { width: 60, align: 'right' });
      doc.text('Total', 490, y + 6, { width: 60, align: 'right' });

      y += 24;
      doc.font('Helvetica').fillColor('#334155');
      items.forEach((item, idx) => {
        doc.text(`${idx + 1}`, 45, y);
        doc.text(`${item.description || item.name} (HSN: ${item.hsn_sac || '8504'})`, 70, y, { width: 235 });
        doc.text(`${Number(item.quantity)}`, 310, y, { width: 40, align: 'right' });
        doc.text(`₹${Number(item.unit_price).toLocaleString('en-IN')}`, 360, y, { width: 60, align: 'right' });
        doc.text(`₹${Number(item.taxable_value || item.quantity * item.unit_price).toLocaleString('en-IN')}`, 420, y, { width: 60, align: 'right' });
        doc.text(`₹${Number(item.line_total || item.quantity * item.unit_price * 1.18).toLocaleString('en-IN')}`, 490, y, { width: 60, align: 'right' });
        y += 18;
      });

      y += 10;
      doc.moveTo(40, y).lineTo(555, y).strokeColor('#e2e8f0').stroke();
      y += 8;
      doc.font('Helvetica-Bold');
      doc.text('Taxable Value:', 360, y, { width: 100, align: 'right' });
      doc.text(`₹${Number(inv.subtotal || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });
      y += 14;
      doc.text('Total GST:', 360, y, { width: 100, align: 'right' });
      doc.text(`₹${Number(inv.tax_total || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });
      y += 16;
      doc.fontSize(10).fillColor('#0284c7');
      doc.text('Total Invoice Value:', 340, y, { width: 120, align: 'right' });
      doc.text(`₹${Number(inv.grand_total || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });

      // Bank Details
      y += 30;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#1e293b').text('BANK DETAILS FOR NEFT/RTGS:', 40, y);
      y += 12;
      doc.font('Helvetica').fillColor('#475569')
        .text('Beneficiary: Trivector Solutions Pvt Ltd', 40, y)
        .text('Bank: HDFC Bank Ltd, Peenya Industrial Branch', 40, y + 10)
        .text('A/C No: 50200084920192 | IFSC: HDFC0001234', 40, y + 20);

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

export function generatePurchaseOrderPdf(po, items = [], supplier = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = createBaseDocument('Purchase Order');
      const buffers = [];
      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      let y = 110;
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#1e293b').text('PO DETAILS', 40, y);
      doc.text('VENDOR / SUPPLIER', 300, y);
      y += 14;

      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(`PO Number: ${po.po_no}`, 40, y);
      doc.text(`Vendor: ${supplier.name || po.supplier_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`PO Date: ${new Date(po.created_at || Date.now()).toLocaleDateString('en-IN')}`, 40, y);
      doc.text(`Contact: ${supplier.contact_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Expected Date: ${po.expected_date ? new Date(po.expected_date).toLocaleDateString('en-IN') : 'Urgent'}`, 40, y);
      doc.text(`GSTIN: ${supplier.gstin || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Status: ${po.status}`, 40, y);
      doc.text(`Address: ${supplier.address || 'N/A'}`, 300, y);

      y += 25;
      doc.rect(40, y, 515, 20).fill('#f1f5f9');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('#', 45, y + 6);
      doc.text('Component / Description', 70, y + 6);
      doc.text('Qty', 310, y + 6, { width: 40, align: 'right' });
      doc.text('Unit Price', 360, y + 6, { width: 60, align: 'right' });
      doc.text('GST %', 430, y + 6, { width: 40, align: 'right' });
      doc.text('Line Total', 480, y + 6, { width: 70, align: 'right' });

      y += 24;
      doc.font('Helvetica').fillColor('#334155');
      items.forEach((item, idx) => {
        doc.text(`${idx + 1}`, 45, y);
        doc.text(item.description || 'Automation Component', 70, y, { width: 235 });
        doc.text(`${Number(item.quantity)}`, 310, y, { width: 40, align: 'right' });
        doc.text(`₹${Number(item.unit_price).toLocaleString('en-IN')}`, 360, y, { width: 60, align: 'right' });
        doc.text(`${item.gst_rate || 18}%`, 430, y, { width: 40, align: 'right' });
        doc.text(`₹${Number(item.line_total).toLocaleString('en-IN')}`, 480, y, { width: 70, align: 'right' });
        y += 18;
      });

      y += 10;
      doc.moveTo(40, y).lineTo(555, y).strokeColor('#e2e8f0').stroke();
      y += 8;
      doc.font('Helvetica-Bold');
      doc.text('PO Total Value:', 360, y, { width: 100, align: 'right' });
      doc.text(`₹${Number(po.grand_total || 0).toLocaleString('en-IN')}`, 470, y, { width: 80, align: 'right' });

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

export function generateDeliveryChallanPdf(challan, items = [], customer = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = createBaseDocument('Delivery Challan');
      const buffers = [];
      doc.on('data', b => buffers.push(b));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      let y = 110;
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#1e293b').text('DISPATCH DETAILS', 40, y);
      doc.text('CONSIGNEE / DESTINATION', 300, y);
      y += 14;

      doc.fontSize(8).font('Helvetica').fillColor('#334155');
      doc.text(`Challan No: ${challan.challan_no}`, 40, y);
      doc.text(`Customer: ${customer.company_name || challan.customer_name || 'N/A'}`, 300, y);
      y += 12;
      doc.text(`Dispatch Date: ${new Date(challan.dispatch_date || Date.now()).toLocaleDateString('en-IN')}`, 40, y);
      doc.text(`Vehicle No: ${challan.vehicle_no || 'Direct Dispatch'}`, 300, y);
      y += 12;
      doc.text(`Transporter: ${challan.transporter_name || 'Self / Dedicated'}`, 40, y);
      doc.text(`E-Way Bill: ${challan.eway_bill_no || 'NA (Within threshold)'}`, 300, y);

      y += 25;
      doc.rect(40, y, 515, 20).fill('#f1f5f9');
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#0f172a');
      doc.text('#', 45, y + 6);
      doc.text('Item Description', 70, y + 6);
      doc.text('Dispatched Qty', 350, y + 6, { width: 80, align: 'right' });
      doc.text('Serial Numbers', 440, y + 6, { width: 110 });

      y += 24;
      doc.font('Helvetica').fillColor('#334155');
      items.forEach((item, idx) => {
        doc.text(`${idx + 1}`, 45, y);
        doc.text(item.description || item.name || 'Equipment', 70, y, { width: 270 });
        doc.text(`${Number(item.quantity)}`, 350, y, { width: 80, align: 'right' });
        doc.text(item.serial_numbers || '—', 440, y, { width: 110 });
        y += 18;
      });

      y += 30;
      doc.fontSize(8).font('Helvetica-Bold').fillColor('#1e293b').text('RECEIVER ACKNOWLEDGEMENT & STAMP:', 40, y);
      doc.text('AUTHORISED SIGNATORY (TRIVECTOR SOLUTIONS):', 300, y);
      y += 35;
      doc.moveTo(40, y).lineTo(200, y).strokeColor('#94a3b8').stroke();
      doc.moveTo(300, y).lineTo(480, y).strokeColor('#94a3b8').stroke();
      y += 5;
      doc.font('Helvetica').fontSize(7).fillColor('#64748b');
      doc.text('Received materials in good condition', 40, y);
      doc.text('For Trivector Solutions Pvt Ltd', 300, y);

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}
