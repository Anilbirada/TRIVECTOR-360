import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function getCustomerProfile(customerId) {
  const custRes = await query(`SELECT * FROM customers WHERE id = $1`, [customerId]);
  if (!custRes.rows.length) return null;
  return custRes.rows[0];
}

export async function getCustomerQuotations(customerId) {
  const res = await query(
    `SELECT * FROM quotations 
     WHERE customer_id = $1 
     ORDER BY created_at DESC`,
    [customerId]
  );
  return res.rows;
}

export async function respondToQuotation(customerId, quoteId, { action, reason }) {
  const qRes = await query('SELECT * FROM quotations WHERE id = $1 AND customer_id = $2', [quoteId, customerId]);
  if (!qRes.rows.length) throw new Error('Quotation not found or not authorized');

  const newStatus = action === 'accept' ? 'Accepted' : 'Rejected';
  const res = await query(
    `UPDATE quotations 
     SET status = $1, rejection_reason = $2, updated_at = now() 
     WHERE id = $3 AND customer_id = $4 
     RETURNING *`,
    [newStatus, reason || null, quoteId, customerId]
  );
  return res.rows[0];
}

export async function getCustomerOrders(customerId) {
  const res = await query(
    `SELECT o.*, 
            (SELECT count(*)::int FROM order_items WHERE order_id = o.id) as item_count,
            (SELECT json_agg(oe ORDER BY created_at ASC) FROM order_events oe WHERE oe.order_id = o.id AND oe.visible_to_customer = true) as public_timeline
     FROM orders o
     WHERE o.customer_id = $1
     ORDER BY o.created_at DESC`,
    [customerId]
  );
  return res.rows;
}

export async function getCustomerInvoices(customerId) {
  const res = await query(
    `SELECT i.*, 
            (SELECT count(*)::int FROM invoice_items WHERE invoice_id = i.id) as item_count,
            (i.grand_total - i.amount_paid)::numeric as balance_due
     FROM invoices i
     WHERE i.customer_id = $1
     ORDER BY i.invoice_date DESC`,
    [customerId]
  );
  return res.rows;
}

export async function getCustomerWarrantiesAndAmc(customerId) {
  const [warranties, amc] = await Promise.all([
    query(
      `SELECT w.*, p.name as product_name, p.sku 
       FROM warranties w 
       JOIN products p ON p.id = w.product_id 
       WHERE w.customer_id = $1 
       ORDER BY w.end_date DESC`,
      [customerId]
    ),
    query(`SELECT * FROM amc_contracts WHERE customer_id = $1 ORDER BY end_date DESC`, [customerId])
  ]);

  return { warranties: warranties.rows, amc_contracts: amc.rows };
}

export async function getCustomerServiceTickets(customerId) {
  const res = await query(
    `SELECT st.*, u.name as engineer_name,
            (SELECT count(*)::int FROM service_visits WHERE ticket_id = st.id) as visit_count
     FROM service_tickets st
     LEFT JOIN users u ON u.id = st.assigned_engineer_id
     WHERE st.customer_id = $1
     ORDER BY st.created_at DESC`,
    [customerId]
  );
  return res.rows;
}

export async function customerRaiseTicket(customerId, { equipment_name, serial_no, priority, category, issue_description }) {
  const ticketNo = 'TCK-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  
  let slaHours = 24;
  if (priority === 'Critical') slaHours = 4;
  else if (priority === 'High') slaHours = 8;

  const res = await query(
    `INSERT INTO service_tickets (
      ticket_no, customer_id, equipment_name, serial_no, priority, category,
      issue_description, status, sla_due_date
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'Open', now() + ($8 || ' hours')::interval)
    RETURNING *`,
    [
      ticketNo, customerId, equipment_name, serial_no || null, priority || 'Medium',
      category || 'Breakdown', issue_description, String(slaHours)
    ]
  );
  return res.rows[0];
}
