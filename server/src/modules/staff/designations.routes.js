import { Router } from 'express';
import { query } from '../../db.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// List all designations
router.get('/', wrap(async (req, res) => {
  const { department_id } = req.query;
  let sql = `
    SELECT 
      des.*, 
      d.name as department_name, d.code as department_code,
      COUNT(e.id) FILTER (WHERE e.is_archived = false AND e.employment_status = 'Active')::int as active_employee_count
    FROM designations des
    LEFT JOIN departments d ON d.id = des.department_id
    LEFT JOIN employees e ON e.designation_id = des.id
    WHERE 1=1
  `;
  const params = [];
  if (department_id) {
    params.push(department_id);
    sql += ` AND des.department_id = $${params.length}`;
  }
  sql += ` GROUP BY des.id, d.name, d.code ORDER BY des.reporting_level DESC, des.name ASC`;

  const result = await query(sql, params);
  res.json(result.rows);
}));

// Create designation
router.post('/', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { name, department_id, description, reporting_level } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Designation title is required' });
  }

  const insRes = await query(`
    INSERT INTO designations (name, department_id, description, reporting_level, status)
    VALUES ($1, $2, $3, $4, 'Active')
    RETURNING *
  `, [name.trim(), department_id || null, description || null, parseInt(reporting_level, 10) || 1]);

  res.status(201).json(insRes.rows[0]);
}));

// Update designation
router.put('/:id', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { name, department_id, description, reporting_level, status } = req.body;
  const { id } = req.params;

  const updRes = await query(`
    UPDATE designations SET
      name = COALESCE($1, name),
      department_id = COALESCE($2, department_id),
      description = COALESCE($3, description),
      reporting_level = COALESCE($4, reporting_level),
      status = COALESCE($5, status),
      updated_at = now()
    WHERE id = $6
    RETURNING *
  `, [
    name ? name.trim() : null,
    department_id !== undefined ? department_id : null,
    description !== undefined ? description : null,
    reporting_level !== undefined ? parseInt(reporting_level, 10) : null,
    status || null,
    id
  ]);

  if (!updRes.rows.length) {
    return res.status(404).json({ error: 'Designation not found' });
  }
  res.json(updRes.rows[0]);
}));

// Delete designation
router.delete('/:id', authorize('Super Admin', 'Admin'), wrap(async (req, res) => {
  const { id } = req.params;

  const empCount = await query('SELECT count(*)::int as count FROM employees WHERE designation_id = $1 AND is_archived = false', [id]);
  if (empCount.rows[0]?.count > 0) {
    return res.status(400).json({
      error: `Cannot delete designation: ${empCount.rows[0].count} active employees currently hold this title. Reassign designations before deletion.`
    });
  }

  const delRes = await query('DELETE FROM designations WHERE id = $1 RETURNING id, name', [id]);
  if (!delRes.rows.length) {
    return res.status(404).json({ error: 'Designation not found' });
  }

  res.json({ success: true, message: `Designation '${delRes.rows[0].name}' deleted.` });
}));

export default router;
