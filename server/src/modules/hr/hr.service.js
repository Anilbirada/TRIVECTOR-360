import { query } from '../../db.js';

export async function listEmployees({ department, status }) {
  let sql = `
    SELECT e.*, u.name, u.email, u.phone, u.department, u.active,
           m.name as manager_name, ro.name as role_name
    FROM employees e
    JOIN users u ON u.id = e.user_id
    LEFT JOIN roles ro ON ro.id = u.role_id
    LEFT JOIN employees mgr ON mgr.id = e.manager_id
    LEFT JOIN users m ON m.id = mgr.user_id
    WHERE e.is_archived = false
  `;
  const params = [];

  if (department) {
    params.push(department);
    sql += ` AND u.department = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND e.employment_status = $${params.length}`;
  }

  sql += ` ORDER BY e.employee_code ASC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function getAttendanceRecord(userId, date = null) {
  const targetDate = date || new Date().toISOString().split('T')[0];
  const res = await query(
    `SELECT a.*, e.employee_code, u.name 
     FROM attendance a 
     JOIN employees e ON e.id = a.employee_id 
     JOIN users u ON u.id = e.user_id 
     WHERE e.user_id = $1 AND a.work_date = $2`,
    [userId, targetDate]
  );
  return res.rows[0] || null;
}

export async function checkIn(userId) {
  const emp = (await query('SELECT id FROM employees WHERE user_id = $1', [userId])).rows[0];
  if (!emp) throw new Error('Employee profile not configured for user');

  const res = await query(
    `INSERT INTO attendance (employee_id, work_date, check_in, status)
     VALUES ($1, CURRENT_DATE, now(), 'Present')
     ON CONFLICT (employee_id, work_date) 
     DO UPDATE SET check_in = COALESCE(attendance.check_in, now())
     RETURNING *`,
    [emp.id]
  );
  return res.rows[0];
}

export async function checkOut(userId) {
  const emp = (await query('SELECT id FROM employees WHERE user_id = $1', [userId])).rows[0];
  if (!emp) throw new Error('Employee profile not configured for user');

  const res = await query(
    `UPDATE attendance 
     SET check_out = now() 
     WHERE employee_id = $1 AND work_date = CURRENT_DATE 
     RETURNING *`,
    [emp.id]
  );
  if (!res.rows.length) throw new Error('No check-in record found for today');
  return res.rows[0];
}

export async function listAttendance({ date, department }) {
  const targetDate = date || new Date().toISOString().split('T')[0];
  let sql = `
    SELECT a.*, e.employee_code, u.name, u.department, e.designation
    FROM attendance a
    JOIN employees e ON e.id = a.employee_id
    JOIN users u ON u.id = e.user_id
    WHERE a.work_date = $1
  `;
  const params = [targetDate];

  if (department) {
    params.push(department);
    sql += ` AND u.department = $2`;
  }

  sql += ` ORDER BY u.name ASC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function listLeaveRequests({ userId = null, status = null }) {
  let sql = `
    SELECT l.*, u.name as employee_name, u.department, e.employee_code,
           app.name as approver_name
    FROM leave_requests l
    JOIN employees e ON e.id = l.employee_id
    JOIN users u ON u.id = e.user_id
    LEFT JOIN users app ON app.id = l.approver_id
    WHERE 1=1
  `;
  const params = [];

  if (userId) {
    params.push(userId);
    sql += ` AND e.user_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND l.status = $${params.length}`;
  }

  sql += ` ORDER BY l.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function submitLeaveRequest(data, userId) {
  const emp = (await query('SELECT id FROM employees WHERE user_id = $1', [userId])).rows[0];
  if (!emp) throw new Error('Employee profile not configured for user');

  const res = await query(
    `INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, reason, status)
     VALUES ($1, $2, $3, $4, $5, 'Pending')
     RETURNING *`,
    [emp.id, data.leave_type || 'Casual Leave', data.start_date, data.end_date, data.reason]
  );
  return res.rows[0];
}

export async function updateLeaveStatus(leaveId, status, approverId) {
  const res = await query(
    `UPDATE leave_requests 
     SET status = $1, approver_id = $2 
     WHERE id = $3 
     RETURNING *`,
    [status, approverId, leaveId]
  );
  if (!res.rows.length) throw new Error('Leave request not found');
  return res.rows[0];
}

export async function listDepartments() {
  const res = await query(`
    SELECT d.*, count(u.id)::int as employee_count 
    FROM departments d 
    LEFT JOIN users u ON u.department = d.name 
    GROUP BY d.id 
    ORDER BY d.name ASC
  `);
  return res.rows;
}
