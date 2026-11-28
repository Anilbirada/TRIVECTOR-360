import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../../db.js';
import { authenticate, authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Public Login Endpoint
router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const r = await query(
    `SELECT u.*, ro.name as role_name, ro.permissions, c.id as customer_id
     FROM users u
     JOIN roles ro ON ro.id = u.role_id
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE lower(u.email) = lower($1) AND u.active = true`,
    [email]
  );
  const u = r.rows[0];

  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign(
    {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role_name,
      roleId: u.role_id,
      permissions: u.permissions,
      customerId: u.customer_id || null
    },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );

  res.json({
    token,
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role_name,
      department: u.department,
      phone: u.phone,
      permissions: u.permissions,
      customerId: u.customer_id || null
    }
  });
}));

// Authenticated me endpoint
router.get('/me', authenticate, wrap(async (req, res) => {
  const r = await query(
    `SELECT u.id, u.name, u.email, u.department, u.phone, ro.name as role, ro.permissions, c.id as customer_id
     FROM users u
     JOIN roles ro ON ro.id = u.role_id
     LEFT JOIN customers c ON c.user_id = u.id
     WHERE u.id = $1`,
    [req.user.id]
  );
  if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
  res.json(r.rows[0]);
}));

// Change own password
router.post('/change-password', authenticate, wrap(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Current and new password required' });
  }

  const r = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!r.rows.length || !(await bcrypt.compare(current_password, r.rows[0].password_hash))) {
    return res.status(400).json({ error: 'Current password incorrect' });
  }

  const newHash = await bcrypt.hash(new_password, 12);
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);
  res.json({ message: 'Password updated successfully' });
}));

// Admin User Management
router.get('/users', authenticate, authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (_req, res) => {
  const r = await query(`
    SELECT u.id, u.name, u.email, u.department, u.phone, u.active, u.created_at,
           ro.name as role, ro.id as role_id, c.company_name as customer_company
    FROM users u
    JOIN roles ro ON ro.id = u.role_id
    LEFT JOIN customers c ON c.user_id = u.id
    ORDER BY u.created_at DESC
  `);
  res.json(r.rows);
}));

router.post('/users', authenticate, authorize('Super Admin', 'Admin'), wrap(async (req, res) => {
  const { name, email, password, role_id, department, phone } = req.body;
  if (!name || !email || !password || !role_id) {
    return res.status(400).json({ error: 'Name, email, password, and role required' });
  }

  const hash = await bcrypt.hash(password, 12);
  const r = await query(
    `INSERT INTO users (name, email, password_hash, role_id, department, phone, active)
     VALUES ($1, $2, $3, $4, $5, $6, true)
     RETURNING id, name, email, role_id, department, phone, active`,
    [name, email, hash, role_id, department || null, phone || null]
  );
  res.status(201).json(r.rows[0]);
}));

router.patch('/users/:id', authenticate, authorize('Super Admin', 'Admin'), wrap(async (req, res) => {
  const fields = ['name', 'role_id', 'department', 'phone', 'active'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (req.body[f] !== undefined) {
      vals.push(req.body[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (req.body.password) {
    const hash = await bcrypt.hash(req.body.password, 12);
    vals.push(hash);
    updates.push(`"password_hash" = $${vals.length}`);
  }

  if (!updates.length) return res.status(400).json({ error: 'No fields to update' });
  vals.push(req.params.id);

  const r = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING id, name, email, department, phone, active`,
    vals
  );
  res.json(r.rows[0]);
}));

// Roles listing & configuration
router.get('/roles', authenticate, wrap(async (_req, res) => {
  const r = await query(`
    SELECT ro.*, count(u.id)::int as user_count 
    FROM roles ro 
    LEFT JOIN users u ON u.role_id = ro.id 
    GROUP BY ro.id 
    ORDER BY ro.name ASC
  `);
  res.json(r.rows);
}));

router.patch('/roles/:id', authenticate, authorize('Super Admin'), wrap(async (req, res) => {
  const { permissions, description } = req.body;
  const r = await query(
    `UPDATE roles 
     SET permissions = COALESCE($1, permissions), description = COALESCE($2, description)
     WHERE id = $3 
     RETURNING *`,
    [permissions ? JSON.stringify(permissions) : null, description, req.params.id]
  );
  res.json(r.rows[0]);
}));

export default router;
