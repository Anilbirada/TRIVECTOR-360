import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listServiceTickets({ customerId, status, engineerId, priority }) {
  let sql = `
    SELECT st.*, c.company_name as customer_name, c.contact_name, c.phone, c.billing_address,
           u.name as engineer_name, u.phone as engineer_phone,
           (SELECT count(*)::int FROM service_visits WHERE ticket_id = st.id) as visit_count
    FROM service_tickets st
    LEFT JOIN customers c ON c.id = st.customer_id
    LEFT JOIN users u ON u.id = st.assigned_engineer_id
    WHERE 1=1
  `;
  const params = [];

  if (customerId) {
    params.push(customerId);
    sql += ` AND st.customer_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND st.status = $${params.length}`;
  }
  if (engineerId) {
    params.push(engineerId);
    sql += ` AND st.assigned_engineer_id = $${params.length}`;
  }
  if (priority) {
    params.push(priority);
    sql += ` AND st.priority = $${params.length}`;
  }

  sql += ` ORDER BY st.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function getServiceTicketById(id) {
  const tRes = await query(
    `SELECT st.*, c.company_name as customer_name, c.contact_name, c.phone, c.email, c.billing_address,
            u.name as engineer_name, u.phone as engineer_phone,
            amc.title as contract_title, amc.contract_type
     FROM service_tickets st
     LEFT JOIN customers c ON c.id = st.customer_id
     LEFT JOIN users u ON u.id = st.assigned_engineer_id
     LEFT JOIN amc_contracts amc ON amc.id = st.contract_id
     WHERE st.id = $1`,
    [id]
  );
  if (!tRes.rows.length) return null;

  const visits = await query(
    `SELECT sv.*, u.name as engineer_name 
     FROM service_visits sv 
     LEFT JOIN users u ON u.id = sv.engineer_id 
     WHERE sv.ticket_id = $1 
     ORDER BY sv.created_at DESC`,
    [id]
  );

  return { ...tRes.rows[0], visits: visits.rows };
}

export async function createServiceTicket(data, userId) {
  const ticketNo = 'TCK-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  
  // Calculate SLA due date: Critical=4hrs, High=8hrs, Medium=24hrs, Low=48hrs
  let slaHours = 24;
  if (data.priority === 'Critical') slaHours = 4;
  else if (data.priority === 'High') slaHours = 8;
  else if (data.priority === 'Low') slaHours = 48;

  const res = await query(
    `INSERT INTO service_tickets (
      ticket_no, customer_id, contract_id, warranty_id, equipment_name,
      serial_no, priority, category, issue_description, status, assigned_engineer_id, sla_due_date
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Open', $10, now() + ($11 || ' hours')::interval)
    RETURNING *`,
    [
      ticketNo, data.customer_id, data.contract_id || null, data.warranty_id || null,
      data.equipment_name, data.serial_no || null, data.priority || 'Medium',
      data.category || 'Breakdown', data.issue_description, data.assigned_engineer_id || null,
      String(slaHours)
    ]
  );
  return res.rows[0];
}

export async function updateServiceTicket(id, data) {
  const fields = ['status', 'assigned_engineer_id', 'priority', 'resolution_notes', 'customer_rating'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (data.status === 'Closed' || data.status === 'Resolved') {
    updates.push(`closed_at = now()`);
  }

  if (!updates.length) return (await query('SELECT * FROM service_tickets WHERE id = $1', [id])).rows[0];
  vals.push(id);

  const res = await query(
    `UPDATE service_tickets SET ${updates.join(', ')}, updated_at = now() WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function recordServiceVisit(ticketId, data, userId) {
  return await withTransaction(async (client) => {
    const visitNo = 'VIS-' + Date.now().toString(36).toUpperCase();
    const res = await client.query(
      `INSERT INTO service_visits (
        visit_no, ticket_id, engineer_id, visit_date, check_in_time, check_out_time,
        work_summary, spare_parts_consumed, customer_signatory_name, status
      ) VALUES ($1, $2, $3, $4, $5, now(), $6, $7, $8, 'Completed')
      RETURNING *`,
      [
        visitNo, ticketId, userId, data.visit_date || new Date(), data.check_in_time || new Date(),
        data.work_summary, JSON.stringify(data.spare_parts_consumed || []),
        data.customer_signatory_name || null
      ]
    );

    // Update ticket status to In Progress or Resolved
    await client.query(
      `UPDATE service_tickets SET status = 'Resolved', updated_at = now() WHERE id = $1`,
      [ticketId]
    );

    return res.rows[0];
  });
}

export async function listAmcContracts({ customerId, status }) {
  let sql = `
    SELECT amc.*, c.company_name as customer_name, c.contact_name, c.phone
    FROM amc_contracts amc
    LEFT JOIN customers c ON c.id = amc.customer_id
    WHERE 1=1
  `;
  const params = [];

  if (customerId) {
    params.push(customerId);
    sql += ` AND amc.customer_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND amc.status = $${params.length}`;
  }

  sql += ` ORDER BY amc.start_date DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function createAmcContract(data) {
  const contractNo = 'AMC-' + new Date().getFullYear() + '-' + String(Math.floor(100 + Math.random() * 900));
  const res = await query(
    `INSERT INTO amc_contracts (
      contract_no, customer_id, title, contract_type, start_date, end_date,
      contract_value, visits_per_year, visits_completed, status, terms
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, 'Active', $9)
    RETURNING *`,
    [
      contractNo, data.customer_id, data.title, data.contract_type || 'Comprehensive AMC',
      data.start_date, data.end_date, data.contract_value || 0, data.visits_per_year || 4,
      data.terms || 'Covers quarterly preventive maintenance and breakdown visits.'
    ]
  );
  return res.rows[0];
}
