import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';
import { calculateLineGst, toMoney } from '../../utils/decimal.js';
import { generateInvoicePdf } from '../../utils/pdf.js';

export async function listInvoices({ customerId, status, page = 1, limit = 100 }) {
  let sql = `
    SELECT i.*, c.company_name as customer_name, c.contact_name, c.email, c.phone, o.order_no,
           (i.grand_total - i.amount_paid)::numeric as balance_due
    FROM invoices i
    LEFT JOIN customers c ON c.id = i.customer_id
    LEFT JOIN orders o ON o.id = i.order_id
    WHERE 1=1
  `;
  const params = [];

  if (customerId) {
    params.push(customerId);
    sql += ` AND i.customer_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND i.status = $${params.length}`;
  }

  sql += ` ORDER BY i.invoice_date DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countRes = await query('SELECT count(*)::int as total FROM invoices');
  return { invoices: res.rows, total: countRes.rows[0].total };
}

export async function getInvoiceById(id) {
  const invRes = await query(
    `SELECT i.*, c.company_name as customer_name, c.contact_name, c.email, c.phone, c.billing_address, c.gstin as customer_gstin,
            o.order_no
     FROM invoices i
     LEFT JOIN customers c ON c.id = i.customer_id
     LEFT JOIN orders o ON o.id = i.order_id
     WHERE i.id = $1`,
    [id]
  );
  if (!invRes.rows.length) return null;

  const [items, payments] = await Promise.all([
    query(
      `SELECT ii.*, p.name as product_name, p.sku 
       FROM invoice_items ii 
       LEFT JOIN products p ON p.id = ii.product_id 
       WHERE ii.invoice_id = $1`,
      [id]
    ),
    query(
      `SELECT pe.*, u.name as recorded_by_name 
       FROM payment_entries pe 
       LEFT JOIN users u ON u.id = pe.recorded_by 
       WHERE pe.invoice_id = $1 
       ORDER BY pe.payment_date DESC`,
      [id]
    )
  ]);

  return { ...invRes.rows[0], items: items.rows, payments: payments.rows };
}

export async function createInvoiceFromOrder(orderId, { due_date }, userId) {
  return await withTransaction(async (client) => {
    // Check if invoice already exists for this order
    const existing = await client.query('SELECT id, invoice_no FROM invoices WHERE order_id = $1', [orderId]);
    if (existing.rows.length) {
      throw new Error(`Invoice already generated for this order (${existing.rows[0].invoice_no})`);
    }

    const oRes = await client.query(
      `SELECT o.*, c.state_code, c.gstin as customer_gstin 
       FROM orders o 
       JOIN customers c ON c.id = o.customer_id 
       WHERE o.id = $1`,
      [orderId]
    );
    if (!oRes.rows.length) throw new Error('Order not found');
    const order = oRes.rows[0];

    const isInterState = order.state_code && order.state_code !== '29';
    const invoiceNo = 'INV-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));

    const items = (await client.query('SELECT * FROM order_items WHERE order_id = $1', [orderId])).rows;

    let subtotal = 0;
    let taxTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    const computedItems = [];

    for (const item of items) {
      const calc = calculateLineGst({
        quantity: item.quantity,
        unitPrice: item.unit_price,
        gstRate: item.gst_rate || 18,
        isInterState
      });

      subtotal += calc.taxableValue;
      taxTotal += calc.taxTotal;
      cgstTotal += calc.cgstAmount;
      sgstTotal += calc.sgstAmount;
      igstTotal += calc.igstAmount;

      computedItems.push({
        productId: item.product_id,
        description: item.description,
        hsnSac: '8504',
        quantity: item.quantity,
        unitPrice: item.unit_price,
        discountAmount: calc.discountAmount,
        taxableValue: calc.taxableValue,
        gstRate: calc.gstRate,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        lineTotal: calc.lineTotal
      });
    }

    subtotal = toMoney(subtotal);
    taxTotal = toMoney(taxTotal);
    const grandTotal = toMoney(subtotal + taxTotal);

    const invRes = await client.query(
      `INSERT INTO invoices (
        invoice_no, order_id, customer_id, invoice_date, due_date,
        subtotal, tax_total, grand_total, amount_paid, status,
        place_of_supply, company_gstin, customer_gstin, cgst_amount, sgst_amount, igst_amount
      ) VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, $6, $7, 0, 'Unpaid', $8, '29AABCT1360Z1Z5', $9, $10, $11, $12)
      RETURNING *`,
      [
        invoiceNo, order.id, order.customer_id, due_date || null,
        subtotal, taxTotal, grandTotal,
        isInterState ? 'Inter-State (IGST)' : 'Karnataka (29)',
        order.customer_gstin, cgstTotal, sgstTotal, igstTotal
      ]
    );
    const invoice = invRes.rows[0];

    for (const ci of computedItems) {
      await client.query(
        `INSERT INTO invoice_items (
          invoice_id, product_id, description, hsn_sac, quantity, unit_price,
          discount_amount, taxable_value, gst_rate, cgst_amount, sgst_amount, igst_amount, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          invoice.id, ci.productId, ci.description, ci.hsnSac, ci.quantity, ci.unitPrice,
          ci.discountAmount, ci.taxableValue, ci.gstRate, ci.cgstAmount, ci.sgstAmount, ci.igstAmount, ci.lineTotal
        ]
      );
    }

    return invoice;
  });
}

export async function recordPaymentEntry({ invoice_id, customer_id, amount, payment_mode, reference_no, notes }, userId) {
  return await withTransaction(async (client) => {
    const invRes = await client.query('SELECT * FROM invoices WHERE id = $1 FOR UPDATE', [invoice_id]);
    if (!invRes.rows.length) throw new Error('Invoice not found');
    const invoice = invRes.rows[0];

    const payAmount = toMoney(amount);
    const newPaid = toMoney(Number(invoice.amount_paid) + payAmount);
    const grandTotal = toMoney(invoice.grand_total);

    let status = 'Partially Paid';
    if (newPaid >= grandTotal) {
      status = 'Paid';
    }

    const payNo = 'PAY-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));

    const payRes = await client.query(
      `INSERT INTO payment_entries (
        payment_no, invoice_id, customer_id, payment_date, amount, payment_mode, reference_no, notes, recorded_by
      ) VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, $6, $7, $8)
      RETURNING *`,
      [payNo, invoice_id, customer_id || invoice.customer_id, payAmount, payment_mode, reference_no, notes, userId]
    );

    await client.query(
      `UPDATE invoices SET amount_paid = $1, status = $2 WHERE id = $3`,
      [newPaid, status, invoice_id]
    );

    return {
      payment: payRes.rows[0],
      invoice_status: status,
      total_paid: newPaid,
      outstanding_balance: toMoney(grandTotal - newPaid)
    };
  });
}

export async function getCustomerLedger(customerId) {
  const [invoices, payments, credits] = await Promise.all([
    query(`SELECT invoice_no as ref, invoice_date as date, 'Invoice' as type, grand_total as debit, 0 as credit FROM invoices WHERE customer_id = $1`, [customerId]),
    query(`SELECT payment_no as ref, payment_date as date, 'Payment' as type, 0 as debit, amount as credit FROM payment_entries WHERE customer_id = $1`, [customerId]),
    query(`SELECT note_no as ref, created_at as date, note_type as type, 0 as debit, total_amount as credit FROM credit_debit_notes WHERE customer_id = $1`, [customerId])
  ]);

  const all = [...invoices.rows, ...payments.rows, ...credits.rows];
  all.sort((a, b) => new Date(a.date) - new Date(b.date));

  let runningBalance = 0;
  const ledger = all.map(entry => {
    runningBalance += Number(entry.debit) - Number(entry.credit);
    return {
      ...entry,
      balance: toMoney(runningBalance)
    };
  });

  return ledger;
}

export async function getInvoicePdfBuffer(id) {
  const inv = await getInvoiceById(id);
  if (!inv) throw new Error('Invoice not found');
  return await generateInvoicePdf(inv, inv.items, inv);
}
