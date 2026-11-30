import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listProjects({ customerId, status, managerId }) {
  let sql = `
    SELECT pr.*, c.company_name as customer_name, u.name as manager_name, o.order_no,
           (SELECT count(*)::int FROM project_tasks WHERE project_id = pr.id) as total_tasks,
           (SELECT count(*)::int FROM project_tasks WHERE project_id = pr.id AND status = 'Done') as completed_tasks
    FROM projects pr
    LEFT JOIN customers c ON c.id = pr.customer_id
    LEFT JOIN users u ON u.id = pr.manager_id
    LEFT JOIN orders o ON o.id = pr.order_id
    WHERE 1=1
  `;
  const params = [];

  if (customerId) {
    params.push(customerId);
    sql += ` AND pr.customer_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND pr.status = $${params.length}`;
  }
  if (managerId) {
    params.push(managerId);
    sql += ` AND pr.manager_id = $${params.length}`;
  }

  sql += ` ORDER BY pr.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function getProjectById(id) {
  const prRes = await query(
    `SELECT pr.*, c.company_name as customer_name, c.contact_name, c.email, c.phone,
            u.name as manager_name, o.order_no
     FROM projects pr
     LEFT JOIN customers c ON c.id = pr.customer_id
     LEFT JOIN users u ON u.id = pr.manager_id
     LEFT JOIN orders o ON o.id = pr.order_id
     WHERE pr.id = $1`,
    [id]
  );
  if (!prRes.rows.length) return null;

  const [boms, milestones, tasks, documents, inspections] = await Promise.all([
    query(`SELECT * FROM project_boms WHERE project_id = $1 ORDER BY created_at DESC`, [id]),
    query(`SELECT * FROM project_milestones WHERE project_id = $1 ORDER BY target_date ASC`, [id]),
    query(
      `SELECT pt.*, u.name as assigned_to_name 
       FROM project_tasks pt 
       LEFT JOIN users u ON u.id = pt.assigned_to 
       WHERE pt.project_id = $1 
       ORDER BY pt.due_date ASC`,
      [id]
    ),
    query(
      `SELECT pd.*, u.name as uploaded_by_name 
       FROM project_documents pd 
       LEFT JOIN users u ON u.id = pd.uploaded_by 
       WHERE pd.project_id = $1 
       ORDER BY pd.created_at DESC`,
      [id]
    ),
    query(
      `SELECT qi.*, u.name as inspector_name 
       FROM quality_inspections qi 
       LEFT JOIN users u ON u.id = qi.inspector_id 
       WHERE qi.project_id = $1 
       ORDER BY qi.inspected_at DESC`,
      [id]
    )
  ]);

  // Load items for active BOM if exists
  let activeBomItems = [];
  if (boms.rows.length) {
    const items = await query(
      `SELECT bi.*, p.name as product_name, p.sku 
       FROM bom_items bi 
       LEFT JOIN products p ON p.id = bi.product_id 
       WHERE bi.bom_id = $1 
       ORDER BY bi.item_code ASC`,
      [boms.rows[0].id]
    );
    activeBomItems = items.rows;
  }

  return {
    ...prRes.rows[0],
    boms: boms.rows,
    active_bom_items: activeBomItems,
    milestones: milestones.rows,
    tasks: tasks.rows,
    documents: documents.rows,
    inspections: inspections.rows
  };
}

export async function createProject(data, userId) {
  const prNo = 'PRJ-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  const res = await query(
    `INSERT INTO projects (
      project_no, name, customer_id, order_id, manager_id, project_type,
      status, progress_pct, start_date, target_date, description, technical_specs
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, $9, $10, $11)
    RETURNING *`,
    [
      prNo, data.name, data.customer_id, data.order_id || null, data.manager_id || userId,
      data.project_type || 'Industrial Automation', data.status || 'Planning',
      data.start_date || new Date(), data.target_date || null, data.description,
      JSON.stringify(data.technical_specs || {})
    ]
  );
  return res.rows[0];
}

export async function updateProject(id, data) {
  const fields = ['name', 'status', 'progress_pct', 'manager_id', 'target_date', 'completion_date', 'description'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (data.technical_specs) {
    vals.push(JSON.stringify(data.technical_specs));
    updates.push(`"technical_specs" = $${vals.length}`);
  }

  if (!updates.length) return (await query('SELECT * FROM projects WHERE id = $1', [id])).rows[0];
  vals.push(id);

  const res = await query(
    `UPDATE projects SET ${updates.join(', ')}, updated_at = now() WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function createProjectBom(projectId, { title, revision = 'R0', items = [] }, userId) {
  return await withTransaction(async (client) => {
    const bomNo = 'BOM-' + Date.now().toString(36).toUpperCase();
    let totalCost = 0;

    for (const item of items) {
      totalCost += Number(item.quantity) * Number(item.estimated_rate || 0);
    }

    const bomRes = await client.query(
      `INSERT INTO project_boms (project_id, bom_no, title, revision, status, estimated_cost, approved_by, approved_at)
       VALUES ($1, $2, $3, $4, 'Draft', $5, $6, now())
       RETURNING *`,
      [projectId, bomNo, title, revision, totalCost, userId]
    );
    const bom = bomRes.rows[0];

    for (const item of items) {
      const lineTotal = Number(item.quantity) * Number(item.estimated_rate || 0);
      await client.query(
        `INSERT INTO bom_items (
          bom_id, parent_item_id, product_id, item_code, description, quantity, unit, estimated_rate, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          bom.id, item.parent_item_id || null, item.product_id || null,
          item.item_code || 'COMP', item.description, item.quantity,
          item.unit || 'Nos', item.estimated_rate || 0, lineTotal
        ]
      );
    }

    return bom;
  });
}

export async function addProjectTask(projectId, data) {
  const res = await query(
    `INSERT INTO project_tasks (project_id, milestone_id, title, description, assigned_to, due_date, priority, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      projectId, data.milestone_id || null, data.title, data.description,
      data.assigned_to || null, data.due_date || null, data.priority || 'Medium', data.status || 'To Do'
    ]
  );
  return res.rows[0];
}

export async function updateProjectTask(taskId, data) {
  const fields = ['title', 'description', 'assigned_to', 'due_date', 'priority', 'status', 'progress_percent', 'checklist', 'work_logs', 'issue_reports'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      const val = (f === 'checklist' || f === 'work_logs' || f === 'issue_reports') && typeof data[f] === 'object'
        ? JSON.stringify(data[f])
        : data[f];
      vals.push(val);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (!updates.length) return (await query('SELECT * FROM project_tasks WHERE id = $1', [taskId])).rows[0];
  vals.push(taskId);

  const res = await query(
    `UPDATE project_tasks SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function addProjectDocument(projectId, data, userId) {
  const res = await query(
    `INSERT INTO project_documents (project_id, title, doc_type, file_url, file_size, revision, status, uploaded_by, review_notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      projectId, data.title, data.doc_type || 'Electrical CAD',
      data.file_url || `/drawings/${data.title.replace(/\s+/g, '_')}.dwg`,
      Number(data.file_size) || 2048000,
      data.revision || 'R0',
      data.status || 'Draft',
      userId,
      data.review_notes || null
    ]
  );
  return res.rows[0];
}

export async function updateProjectDocument(docId, data, userId) {
  const fields = ['title', 'doc_type', 'file_url', 'revision', 'status', 'review_notes', 'approved_by', 'approved_at'];
  const updates = [];
  const vals = [];

  if (data.status === 'Approved' && !data.approved_by) {
    data.approved_by = userId;
    data.approved_at = new Date().toISOString();
  }

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (!updates.length) return (await query('SELECT * FROM project_documents WHERE id = $1', [docId])).rows[0];
  vals.push(docId);

  const res = await query(
    `UPDATE project_documents SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function listProjectDocuments(projectId) {
  const res = await query(
    `SELECT pd.*, u.name as uploaded_by_name, app.name as approved_by_name, pr.name as project_name
     FROM project_documents pd
     LEFT JOIN users u ON u.id = pd.uploaded_by
     LEFT JOIN users app ON app.id = pd.approved_by
     LEFT JOIN projects pr ON pr.id = pd.project_id
     WHERE ($1::uuid IS NULL OR pd.project_id = $1)
     ORDER BY pd.created_at DESC`,
    [projectId || null]
  );
  return res.rows;
}

export async function getMyTasks(userId) {
  const res = await query(
    `SELECT pt.*, pr.name as project_name, pr.project_no, u.name as assigned_to_name
     FROM project_tasks pt
     JOIN projects pr ON pr.id = pt.project_id
     LEFT JOIN users u ON u.id = pt.assigned_to
     WHERE pt.assigned_to = $1
     ORDER BY pt.due_date ASC NULLS LAST, pt.created_at DESC`,
    [userId]
  );
  return res.rows;
}

export async function getMyDrawings(userId, isDesigner = false) {
  let sql = `
    SELECT pd.*, pr.name as project_name, pr.project_no, u.name as uploaded_by_name, app.name as approved_by_name
    FROM project_documents pd
    JOIN projects pr ON pr.id = pd.project_id
    LEFT JOIN users u ON u.id = pd.uploaded_by
    LEFT JOIN users app ON app.id = pd.approved_by
  `;
  const params = [];
  if (isDesigner) {
    params.push(userId);
    sql += ` WHERE pd.uploaded_by = $1`;
  }
  sql += ` ORDER BY pd.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function addMaterialRequest(data, userId) {
  const reqNo = 'MAT-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  const res = await query(
    `INSERT INTO material_requests (request_no, project_id, task_id, requested_by, product_id, item_description, quantity, unit, urgency, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      reqNo, data.project_id || null, data.task_id || null, userId,
      data.product_id || null, data.item_description, Number(data.quantity) || 1,
      data.unit || 'Nos', data.urgency || 'Normal', data.notes || null
    ]
  );
  return res.rows[0];
}

export async function listMaterialRequests(queryOpts = {}, user = null) {
  let sql = `
    SELECT mr.*, pr.name as project_name, pt.title as task_title, u.name as requested_by_name, rev.name as reviewed_by_name
    FROM material_requests mr
    LEFT JOIN projects pr ON pr.id = mr.project_id
    LEFT JOIN project_tasks pt ON pt.id = mr.task_id
    LEFT JOIN users u ON u.id = mr.requested_by
    LEFT JOIN users rev ON rev.id = mr.reviewed_by
    WHERE 1=1
  `;
  const params = [];
  if (user?.role === 'Worker') {
    params.push(user.id);
    sql += ` AND mr.requested_by = $${params.length}`;
  }
  if (queryOpts.project_id) {
    params.push(queryOpts.project_id);
    sql += ` AND mr.project_id = $${params.length}`;
  }
  if (queryOpts.status) {
    params.push(queryOpts.status);
    sql += ` AND mr.status = $${params.length}`;
  }
  sql += ` ORDER BY mr.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function updateMaterialRequest(reqId, data, userId) {
  const fields = ['status', 'urgency', 'notes'];
  const updates = [];
  const vals = [];

  if (data.status && data.status !== 'Pending') {
    updates.push(`"reviewed_by" = $${vals.length + 1}`);
    vals.push(userId);
    updates.push(`"reviewed_at" = now()`);
  }

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  updates.push(`"updated_at" = now()`);
  vals.push(reqId);

  const res = await query(
    `UPDATE material_requests SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function addQualityInspection(projectId, data, userId) {
  const inspNo = 'QA-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
  const res = await query(
    `INSERT INTO quality_inspections (inspection_no, project_id, order_id, inspection_type, inspector_id, checklist, status, remarks)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      inspNo, projectId, data.order_id || null, data.inspection_type || 'Final Quality Inspection',
      userId, JSON.stringify(data.checklist || []), data.status || 'Passed', data.remarks
    ]
  );
  return res.rows[0];
}
