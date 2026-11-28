import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listLeads({ search, stage, priority, ownerId, page = 1, limit = 100 }) {
  let sql = `
    SELECT l.*, u.name as owner_name, c.company_name as converted_customer_name
    FROM leads l
    LEFT JOIN users u ON u.id = l.owner_id
    LEFT JOIN customers c ON c.id = l.converted_to_customer_id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (l.company_name ILIKE $${params.length} OR l.contact_name ILIKE $${params.length} OR l.lead_no ILIKE $${params.length} OR l.email ILIKE $${params.length})`;
  }
  if (stage) {
    params.push(stage);
    sql += ` AND l.stage = $${params.length}`;
  }
  if (priority) {
    params.push(priority);
    sql += ` AND l.priority = $${params.length}`;
  }
  if (ownerId) {
    params.push(ownerId);
    sql += ` AND l.owner_id = $${params.length}`;
  }

  sql += ` ORDER BY l.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countSql = `SELECT count(*)::int as total FROM leads`;
  const countRes = await query(countSql);

  return { leads: res.rows, total: countRes.rows[0].total };
}

export async function getLeadById(id) {
  const lead = await query(
    `SELECT l.*, u.name as owner_name, c.company_name as converted_customer_name 
     FROM leads l 
     LEFT JOIN users u ON u.id = l.owner_id 
     LEFT JOIN customers c ON c.id = l.converted_to_customer_id
     WHERE l.id = $1`,
    [id]
  );
  if (!lead.rows.length) return null;

  const activities = await query(
    `SELECT a.*, u.name as user_name 
     FROM lead_activities a 
     LEFT JOIN users u ON u.id = a.user_id 
     WHERE a.lead_id = $1 
     ORDER BY a.created_at DESC`,
    [id]
  );

  return { ...lead.rows[0], activities: activities.rows };
}

export async function createLead(data, userId) {
  const leadNo = 'LD-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  
  return await withTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO leads (
        lead_no, company_name, contact_name, email, phone, source, industry, 
        requirement, estimated_value, stage, priority, owner_id, next_follow_up
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        leadNo, data.company_name, data.contact_name, data.email, data.phone,
        data.source || 'Website', data.industry || 'Manufacturing',
        data.requirement, data.estimated_value || 0, data.stage || 'New',
        data.priority || 'Medium', data.owner_id || userId, data.next_follow_up || null
      ]
    );

    const lead = res.rows[0];
    await client.query(
      `INSERT INTO lead_activities (lead_id, user_id, activity_type, notes)
       VALUES ($1, $2, 'Lead Created', $3)`,
      [lead.id, userId, `Lead registered from source ${lead.source}`]
    );

    return lead;
  });
}

export async function updateLead(id, data, userId) {
  const existing = await query('SELECT * FROM leads WHERE id = $1', [id]);
  if (!existing.rows.length) throw new Error('Lead not found');
  const prev = existing.rows[0];

  const fields = ['company_name', 'contact_name', 'email', 'phone', 'source', 'industry', 'requirement', 'estimated_value', 'stage', 'priority', 'owner_id', 'next_follow_up', 'lost_reason'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (!updates.length) return prev;
  vals.push(id);

  return await withTransaction(async (client) => {
    const res = await client.query(
      `UPDATE leads SET ${updates.join(', ')}, updated_at = now() WHERE id = $${vals.length} RETURNING *`,
      vals
    );
    const updated = res.rows[0];

    // Log activity if stage changed
    if (data.stage && data.stage !== prev.stage) {
      let note = `Stage updated from ${prev.stage} to ${data.stage}`;
      if (data.stage === 'Lost' && data.lost_reason) {
        note += ` (Reason: ${data.lost_reason})`;
      }
      await client.query(
        `INSERT INTO lead_activities (lead_id, user_id, activity_type, notes)
         VALUES ($1, $2, 'Stage Changed', $3)`,
        [id, userId, note]
      );
    }

    return updated;
  });
}

export async function addLeadActivity(leadId, { activity_type, notes, scheduled_at }, userId) {
  const res = await query(
    `INSERT INTO lead_activities (lead_id, user_id, activity_type, notes, scheduled_at, completed_at)
     VALUES ($1, $2, $3, $4, $5, now())
     RETURNING *`,
    [leadId, userId, activity_type, notes, scheduled_at || null]
  );
  return res.rows[0];
}

export async function convertLeadToCustomer(leadId, userId) {
  return await withTransaction(async (client) => {
    const leadRes = await client.query('SELECT * FROM leads WHERE id = $1', [leadId]);
    if (!leadRes.rows.length) throw new Error('Lead not found');
    const lead = leadRes.rows[0];

    if (lead.converted_to_customer_id) {
      throw new Error('Lead already converted to customer');
    }

    // Create customer
    const custRes = await client.query(
      `INSERT INTO customers (company_name, contact_name, email, phone, industry)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [lead.company_name, lead.contact_name, lead.email, lead.phone, lead.industry]
    );
    const customer = custRes.rows[0];

    // Mark lead as converted and Won
    await client.query(
      `UPDATE leads 
       SET stage = 'Won', converted_to_customer_id = $1, converted_at = now(), updated_at = now()
       WHERE id = $2`,
      [customer.id, leadId]
    );

    // Record activity
    await client.query(
      `INSERT INTO lead_activities (lead_id, user_id, activity_type, notes)
       VALUES ($1, $2, 'Converted to Customer', $3)`,
      [leadId, userId, `Successfully converted lead to customer account: ${customer.company_name}`]
    );

    return customer;
  });
}

export async function getPipelineAnalytics() {
  const stageSummary = await query(`
    SELECT stage, count(*)::int as count, coalesce(sum(estimated_value), 0)::numeric as total_value
    FROM leads
    GROUP BY stage
  `);

  const sourceSummary = await query(`
    SELECT source, count(*)::int as count, coalesce(sum(estimated_value), 0)::numeric as total_value
    FROM leads
    GROUP BY source
  `);

  const repPerformance = await query(`
    SELECT u.name, count(l.id)::int as total_leads,
           count(l.id) FILTER (WHERE l.stage = 'Won')::int as won_count,
           coalesce(sum(l.estimated_value) FILTER (WHERE l.stage = 'Won'), 0)::numeric as won_value
    FROM users u
    JOIN leads l ON l.owner_id = u.id
    GROUP BY u.id, u.name
  `);

  return {
    byStage: stageSummary.rows,
    bySource: sourceSummary.rows,
    salespeople: repPerformance.rows
  };
}
