import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listCustomers({ search, industry, page = 1, limit = 100 }) {
  let sql = `
    SELECT c.*, 
           coalesce(sum(i.grand_total - i.amount_paid) FILTER (WHERE i.status != 'Paid'), 0)::numeric as outstanding_balance,
           count(DISTINCT o.id)::int as total_orders
    FROM customers c
    LEFT JOIN invoices i ON i.customer_id = c.id
    LEFT JOIN orders o ON o.customer_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (c.company_name ILIKE $${params.length} OR c.contact_name ILIKE $${params.length} OR c.email ILIKE $${params.length} OR c.gstin ILIKE $${params.length})`;
  }
  if (industry) {
    params.push(industry);
    sql += ` AND c.industry = $${params.length}`;
  }

  sql += ` GROUP BY c.id ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countSql = `SELECT count(*)::int as total FROM customers`;
  const countRes = await query(countSql);

  return { customers: res.rows, total: countRes.rows[0].total };
}

export async function getCustomer360(customerId) {
  const custRes = await query(`SELECT * FROM customers WHERE id = $1`, [customerId]);
  if (!custRes.rows.length) return null;
  const customer = custRes.rows[0];

  const [contacts, quotations, orders, invoices, payments, amc, tickets] = await Promise.all([
    query(`SELECT * FROM customer_contacts WHERE customer_id = $1 ORDER BY is_primary DESC, created_at ASC`, [customerId]),
    query(`SELECT * FROM quotations WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 10`, [customerId]),
    query(`SELECT * FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 10`, [customerId]),
    query(`SELECT * FROM invoices WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 10`, [customerId]),
    query(`SELECT * FROM payment_entries WHERE customer_id = $1 ORDER BY payment_date DESC LIMIT 10`, [customerId]),
    query(`SELECT * FROM amc_contracts WHERE customer_id = $1 ORDER BY start_date DESC`, [customerId]),
    query(`SELECT * FROM service_tickets WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 10`, [customerId])
  ]);

  return {
    ...customer,
    contacts: contacts.rows,
    quotations: quotations.rows,
    orders: orders.rows,
    invoices: invoices.rows,
    payments: payments.rows,
    amc_contracts: amc.rows,
    service_tickets: tickets.rows
  };
}

export async function createCustomer(data) {
  return await withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO customers (
        company_name, contact_name, email, phone, gstin, pan, 
        billing_address, shipping_address, industry, state_code, credit_limit, payment_terms_days
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        data.company_name, data.contact_name, data.email, data.phone,
        data.gstin, data.pan, data.billing_address, data.shipping_address,
        data.industry || 'Industrial Automation', data.state_code || '29',
        data.credit_limit || 500000, data.payment_terms_days || 30
      ]
    );
    const customer = res.rows[0];

    if (data.contacts && Array.isArray(data.contacts)) {
      for (const c of data.contacts) {
        if (c.name) {
          await client.query(
            `INSERT INTO customer_contacts (customer_id, name, email, phone, designation, is_primary)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [customer.id, c.name, c.email, c.phone, c.designation, !!c.is_primary]
          );
        }
      }
    }

    return customer;
  });
}

export async function updateCustomer(id, data) {
  const fields = ['company_name', 'contact_name', 'email', 'phone', 'gstin', 'pan', 'billing_address', 'shipping_address', 'industry', 'state_code', 'credit_limit', 'payment_terms_days', 'rating'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (!updates.length) return (await query('SELECT * FROM customers WHERE id = $1', [id])).rows[0];
  vals.push(id);

  const res = await query(
    `UPDATE customers SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function addCustomerContact(customerId, contact) {
  const res = await query(
    `INSERT INTO customer_contacts (customer_id, name, email, phone, designation, is_primary)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [customerId, contact.name, contact.email, contact.phone, contact.designation, !!contact.is_primary]
  );
  return res.rows[0];
}
