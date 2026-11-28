import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listOrders({ search, status, customerId, page = 1, limit = 100 }) {
  let sql = `
    SELECT o.*, c.company_name as customer_name, c.contact_name, c.email, c.phone, u.name as assigned_to_name,
           (SELECT count(*)::int FROM order_items WHERE order_id = o.id) as item_count
    FROM orders o
    LEFT JOIN customers c ON c.id = o.customer_id
    LEFT JOIN users u ON u.id = o.assigned_to
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (o.order_no ILIKE $${params.length} OR c.company_name ILIKE $${params.length})`;
  }
  if (status) {
    params.push(status);
    sql += ` AND o.status = $${params.length}`;
  }
  if (customerId) {
    params.push(customerId);
    sql += ` AND o.customer_id = $${params.length}`;
  }

  sql += ` ORDER BY o.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countRes = await query('SELECT count(*)::int as total FROM orders');
  return { orders: res.rows, total: countRes.rows[0].total };
}

export async function getOrderById(id, userRole = null) {
  const oRes = await query(
    `SELECT o.*, c.company_name as customer_name, c.contact_name, c.email, c.phone, c.gstin, c.shipping_address, c.billing_address,
            u.name as assigned_to_name, q.quote_no
     FROM orders o
     LEFT JOIN customers c ON c.id = o.customer_id
     LEFT JOIN users u ON u.id = o.assigned_to
     LEFT JOIN quotations q ON q.id = o.quotation_id
     WHERE o.id = $1`,
    [id]
  );
  if (!oRes.rows.length) return null;

  const [items, events, comments, invoice, challan] = await Promise.all([
    query(
      `SELECT oi.*, p.name as product_name, p.sku, p.brand 
       FROM order_items oi 
       LEFT JOIN products p ON p.id = oi.product_id 
       WHERE oi.order_id = $1`,
      [id]
    ),
    query(
      `SELECT oe.*, u.name as created_by_name 
       FROM order_events oe 
       LEFT JOIN users u ON u.id = oe.created_by 
       WHERE oe.order_id = $1 AND (oe.visible_to_customer = true OR $2 != 'Customer') 
       ORDER BY oe.created_at ASC`,
      [id, userRole || '']
    ),
    query(
      `SELECT cm.*, u.name as user_name 
       FROM comments cm 
       LEFT JOIN users u ON u.id = cm.user_id 
       WHERE cm.entity_type = 'order' AND cm.entity_id = $1 AND (cm.customer_visible = true OR $2 != 'Customer') 
       ORDER BY cm.created_at ASC`,
      [id, userRole || '']
    ),
    query(`SELECT * FROM invoices WHERE order_id = $1 LIMIT 1`, [id]),
    query(`SELECT * FROM delivery_challans WHERE order_id = $1 ORDER BY created_at DESC`, [id])
  ]);

  return {
    ...oRes.rows[0],
    items: items.rows,
    events: events.rows,
    comments: comments.rows,
    invoice: invoice.rows[0] || null,
    challans: challan.rows
  };
}

export async function createDirectOrder(data, userId) {
  return await withTransaction(async (client) => {
    const custRes = await client.query('SELECT * FROM customers WHERE id = $1', [data.customer_id]);
    if (!custRes.rows.length) throw new Error('Customer not found');

    const orderNo = 'SO-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    let subtotal = 0;
    let taxTotal = 0;

    for (const item of (data.items || [])) {
      const line = Number(item.quantity) * Number(item.unit_price);
      const tax = line * (Number(item.gst_rate || 18) / 100);
      subtotal += line;
      taxTotal += tax;
    }

    const grandTotal = subtotal + taxTotal;

    const oRes = await client.query(
      `INSERT INTO orders (
        order_no, customer_id, status, promised_date, delivery_address,
        subtotal, tax_total, grand_total, assigned_to
      ) VALUES ($1, $2, 'Order Received', $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [orderNo, data.customer_id, data.promised_date || null, data.delivery_address || null, subtotal, taxTotal, grandTotal, userId]
    );
    const order = oRes.rows[0];

    for (const item of (data.items || [])) {
      const line = Number(item.quantity) * Number(item.unit_price);
      await client.query(
        `INSERT INTO order_items (
          order_id, product_id, description, quantity, unit_price, gst_rate, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [order.id, item.product_id || null, item.description, item.quantity, item.unit_price, item.gst_rate || 18, line]
      );
    }

    await client.query(
      `INSERT INTO order_events (order_id, status, note, created_by)
       VALUES ($1, 'Order Received', 'Direct sales order registered', $2)`,
      [order.id, userId]
    );

    return order;
  });
}

export async function updateOrderStatus(orderId, { status, note, visible_to_customer = true }, userId) {
  return await withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE orders SET status = $1, updated_at = now() WHERE id = $2 RETURNING *`,
      [status, orderId]
    );
    if (!res.rows.length) throw new Error('Order not found');

    await client.query(
      `INSERT INTO order_events (order_id, status, note, visible_to_customer, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [orderId, status, note || `Status updated to ${status}`, visible_to_customer, userId]
    );

    return res.rows[0];
  });
}

export async function addOrderComment(orderId, { message, customer_visible = false }, userId) {
  const res = await query(
    `INSERT INTO comments (entity_type, entity_id, user_id, message, customer_visible)
     VALUES ('order', $1, $2, $3, $4)
     RETURNING *`,
    [orderId, userId, message, customer_visible]
  );
  return res.rows[0];
}
