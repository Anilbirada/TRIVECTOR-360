import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';
import { calculateLineGst, toMoney } from '../../utils/decimal.js';
import { generateQuotationPdf } from '../../utils/pdf.js';

export async function listQuotations({ search, status, customerId, page = 1, limit = 100 }) {
  let sql = `
    SELECT q.*, c.company_name, c.contact_name, c.email, c.phone, u.name as created_by_name
    FROM quotations q
    LEFT JOIN customers c ON c.id = q.customer_id
    LEFT JOIN users u ON u.id = q.created_by
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (q.quote_no ILIKE $${params.length} OR c.company_name ILIKE $${params.length})`;
  }
  if (status) {
    params.push(status);
    sql += ` AND q.status = $${params.length}`;
  }
  if (customerId) {
    params.push(customerId);
    sql += ` AND q.customer_id = $${params.length}`;
  }

  sql += ` ORDER BY q.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countRes = await query(`SELECT count(*)::int as total FROM quotations`);
  return { quotations: res.rows, total: countRes.rows[0].total };
}

export async function getQuotationById(id) {
  const qRes = await query(
    `SELECT q.*, c.company_name, c.contact_name, c.email, c.phone, c.gstin, c.billing_address, c.shipping_address, c.state_code,
            u.name as created_by_name, app.name as approved_by_name, o.order_no as converted_order_no
     FROM quotations q
     LEFT JOIN customers c ON c.id = q.customer_id
     LEFT JOIN users u ON u.id = q.created_by
     LEFT JOIN users app ON app.id = q.approved_by
     LEFT JOIN orders o ON o.id = q.converted_to_order_id
     WHERE q.id = $1`,
    [id]
  );
  if (!qRes.rows.length) return null;

  const itemsRes = await query(
    `SELECT qi.*, p.name as product_name, p.sku
     FROM quotation_items qi
     LEFT JOIN products p ON p.id = qi.product_id
     WHERE qi.quotation_id = $1
     ORDER BY qi.id ASC`,
    [id]
  );

  return { ...qRes.rows[0], items: itemsRes.rows };
}

export async function createQuotation(data, userId) {
  return await withTransaction(async (client) => {
    const custRes = await client.query('SELECT * FROM customers WHERE id = $1', [data.customer_id]);
    if (!custRes.rows.length) throw new Error('Customer record not found');
    const customer = custRes.rows[0];

    // Check if customer state is outside Karnataka (29) -> Inter-state IGST
    const isInterState = customer.state_code && customer.state_code !== '29';

    const quoteNo = 'QT-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    
    // Calculate line items accurately
    let subtotal = 0;
    let taxTotal = 0;
    const computedItems = [];

    for (const item of (data.items || [])) {
      const calc = calculateLineGst({
        quantity: item.quantity,
        unitPrice: item.unit_price,
        discountPct: item.discount_pct || 0,
        gstRate: item.gst_rate || 18,
        isInterState
      });

      subtotal += calc.taxableValue;
      taxTotal += calc.taxTotal;

      computedItems.push({
        productId: item.product_id || null,
        description: item.description,
        hsnSac: item.hsn_sac || '8504',
        quantity: item.quantity,
        unitPrice: item.unit_price,
        discountPct: item.discount_pct || 0,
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

    const qRes = await client.query(
      `INSERT INTO quotations (
        quote_no, customer_id, lead_id, status, valid_until, 
        subtotal, tax_total, grand_total, terms, created_by
      ) VALUES ($1, $2, $3, 'Draft', $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        quoteNo, customer.id, data.lead_id || null, 
        data.valid_until || null, subtotal, taxTotal, grandTotal, 
        data.terms || '30 days validity, 18% GST extra, 1 yr warranty', userId
      ]
    );
    const quotation = qRes.rows[0];

    for (const ci of computedItems) {
      await client.query(
        `INSERT INTO quotation_items (
          quotation_id, product_id, description, hsn_sac, quantity, unit_price,
          discount_pct, taxable_value, gst_rate, cgst_amount, sgst_amount, igst_amount, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          quotation.id, ci.productId, ci.description, ci.hsnSac, ci.quantity, ci.unitPrice,
          ci.discountPct, ci.taxableValue, ci.gstRate, ci.cgstAmount, ci.sgstAmount, ci.igstAmount, ci.lineTotal
        ]
      );
    }

    return quotation;
  });
}

export async function updateQuotationStatus(id, { status, rejection_reason }, userId) {
  return await withTransaction(async (client) => {
    const qRes = await client.query('SELECT * FROM quotations WHERE id = $1', [id]);
    if (!qRes.rows.length) throw new Error('Quotation not found');
    const quote = qRes.rows[0];

    let approvedBy = quote.approved_by;
    if (status === 'Approved' && !approvedBy) {
      approvedBy = userId;
    }

    const res = await client.query(
      `UPDATE quotations 
       SET status = $1, rejection_reason = $2, approved_by = $3, updated_at = now() 
       WHERE id = $4 
       RETURNING *`,
      [status, rejection_reason || null, approvedBy, id]
    );
    return res.rows[0];
  });
}

export async function convertQuotationToOrder(quotationId, userId) {
  return await withTransaction(async (client) => {
    const qRes = await client.query('SELECT * FROM quotations WHERE id = $1', [quotationId]);
    if (!qRes.rows.length) throw new Error('Quotation not found');
    const quote = qRes.rows[0];

    if (quote.converted_to_order_id) {
      throw new Error('This quotation has already been converted to an order');
    }

    const items = (await client.query('SELECT * FROM quotation_items WHERE quotation_id = $1', [quotationId])).rows;
    if (!items.length) throw new Error('Quotation has no line items');

    const orderNo = 'SO-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    
    // Create Sales Order
    const oRes = await client.query(
      `INSERT INTO orders (
        order_no, quotation_id, customer_id, status, subtotal, tax_total, grand_total, assigned_to
      ) VALUES ($1, $2, $3, 'Order Received', $4, $5, $6, $7)
      RETURNING *`,
      [orderNo, quote.id, quote.customer_id, quote.subtotal, quote.tax_total, quote.grand_total, userId]
    );
    const order = oRes.rows[0];

    // Transfer items
    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (
          order_id, product_id, description, quantity, unit_price, gst_rate, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [order.id, item.product_id, item.description, item.quantity, item.unit_price, item.gst_rate, item.line_total]
      );
    }

    // Record initial event
    await client.query(
      `INSERT INTO order_events (order_id, status, note, created_by)
       VALUES ($1, 'Order Received', $2, $3)`,
      [order.id, `Converted from approved quotation ${quote.quote_no}`, userId]
    );

    // Link back to quotation
    await client.query(
      `UPDATE quotations SET converted_to_order_id = $1, status = 'Accepted' WHERE id = $2`,
      [order.id, quotationId]
    );

    return order;
  });
}

export async function getQuotationPdfBuffer(id) {
  const quote = await getQuotationById(id);
  if (!quote) throw new Error('Quotation not found');
  return await generateQuotationPdf(quote, quote.items, quote);
}
