import { Router } from 'express';
import { query } from '../../db.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// List all departments with employee counts
router.get('/', wrap(async (req, res) => {
  const result = await query(`
    SELECT 
      d.id, d.name, d.code, d.description, d.status, d.created_at, d.updated_at,
      u.name as head_name, u.email as head_email,
      COUNT(e.id) FILTER (WHERE e.is_archived = false AND e.employment_status = 'Active')::int as active_employee_count,
      COUNT(e.id)::int as total_employee_count
    FROM departments d
    LEFT JOIN users u ON u.id = d.head_id
    LEFT JOIN employees e ON e.department_id = d.id
    GROUP BY d.id, u.name, u.email
    ORDER BY d.name ASC
  `);
  res.json(result.rows);
}));

// Get single department with members
router.get('/:id', wrap(async (req, res) => {
  const deptRes = await query(`
    SELECT d.*, u.name as head_name, u.email as head_email
    FROM departments d
    LEFT JOIN users u ON u.id = d.head_id
    WHERE d.id = $1
  `, [req.params.id]);

  if (!deptRes.rows.length) {
    return res.status(404).json({ error: 'Department not found' });
  }

  const staffRes = await query(`
    SELECT 
      e.id, e.employee_code, e.first_name, e.last_name, e.work_email,
      e.designation, e.employment_status, e.employment_type
    FROM employees e
    WHERE e.department_id = $1 AND e.is_archived = false
    ORDER BY e.first_name ASC
  `, [req.params.id]);

  res.json({
    ...deptRes.rows[0],
    employees: staffRes.rows
  });
}));

// Create department (Super Admin, Admin, HR Manager)
router.post('/', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { name, code, description, head_id } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Department name is required' });
  }

  const nameCheck = await query('SELECT id FROM departments WHERE lower(name) = lower($1)', [name.trim()]);
  if (nameCheck.rows.length) {
    return res.status(409).json({ error: `Department '${name.trim()}' already exists` });
  }

  const insRes = await query(`
    INSERT INTO departments (name, code, description, head_id, status)
    VALUES ($1, $2, $3, $4, 'Active')
    RETURNING *
  `, [name.trim(), (code || '').trim().toUpperCase() || null, description || null, head_id || null]);

  res.status(201).json(insRes.rows[0]);
}));

// Update department
router.put('/:id', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { name, code, description, head_id, status } = req.body;
  const { id } = req.params;

  const current = await query('SELECT * FROM departments WHERE id = $1', [id]);
  if (!current.rows.length) {
    return res.status(404).json({ error: 'Department not found' });
  }

  if (name && name.trim()) {
    const dupCheck = await query('SELECT id FROM departments WHERE lower(name) = lower($1) AND id != $2', [name.trim(), id]);
    if (dupCheck.rows.length) {
      return res.status(409).json({ error: `Department name '${name.trim()}' already exists` });
    }
  }

  const updRes = await query(`
    UPDATE departments SET
      name = COALESCE($1, name),
      code = COALESCE($2, code),
      description = COALESCE($3, description),
      head_id = COALESCE($4, head_id),
      status = COALESCE($5, status),
      updated_at = now()
    WHERE id = $6
    RETURNING *
  `, [
    name ? name.trim() : null,
    code ? code.trim().toUpperCase() : null,
    description !== undefined ? description : null,
    head_id !== undefined ? head_id : null,
    status || null,
    id
  ]);

  res.json(updRes.rows[0]);
}));

// Delete department (Safety check: prevent deletion if employees assigned)
router.delete('/:id', authorize('Super Admin', 'Admin'), wrap(async (req, res) => {
  const { id } = req.params;

  const empCount = await query('SELECT count(*)::int as count FROM employees WHERE department_id = $1 AND is_archived = false', [id]);
  if (empCount.rows[0]?.count > 0) {
    return res.status(400).json({
      error: `Cannot delete department: ${empCount.rows[0].count} active employees are assigned to it. Reassign employees before deletion.`
    });
  }

  await query('DELETE FROM designations WHERE department_id = $1', [id]);
  const delRes = await query('DELETE FROM departments WHERE id = $1 RETURNING id, name', [id]);
  if (!delRes.rows.length) {
    return res.status(404).json({ error: 'Department not found' });
  }

  res.json({ success: true, message: `Department '${delRes.rows[0].name}' deleted.` });
}));

export default router;
