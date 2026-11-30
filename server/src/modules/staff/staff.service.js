import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, query } from '../../db.js';

// ============================================================================
// 1. DASHBOARD STATISTICS (Calculated from actual database data)
// ============================================================================
export async function getStaffStats() {
  const [empCounts, deptCount, invCount] = await Promise.all([
    query(`
      SELECT 
        COUNT(*)::int as total,
        COUNT(*) FILTER (WHERE employment_status = 'Active' AND is_archived = false)::int as active,
        COUNT(*) FILTER (WHERE employment_status = 'Inactive' AND is_archived = false)::int as inactive,
        COUNT(*) FILTER (WHERE employment_status = 'On Leave' AND is_archived = false)::int as on_leave,
        COUNT(*) FILTER (WHERE is_archived = true)::int as archived
      FROM employees
    `),
    query(`SELECT COUNT(*)::int as count FROM departments WHERE status = 'Active'`),
    query(`SELECT COUNT(*)::int as count FROM employee_invitations WHERE status = 'Pending' AND expires_at > now()`)
  ]);

  const counts = empCounts.rows[0] || {};
  return {
    totalEmployees: counts.total || 0,
    activeEmployees: counts.active || 0,
    inactiveEmployees: counts.inactive || 0,
    onLeaveEmployees: counts.on_leave || 0,
    archivedEmployees: counts.archived || 0,
    departmentsCount: deptCount.rows[0]?.count || 0,
    pendingInvitationsCount: invCount.rows[0]?.count || 0
  };
}

// ============================================================================
// 2. STAFF DIRECTORY WITH SEARCH, FILTERING & PAGINATION
// ============================================================================
export async function listStaff({
  search = '',
  department_id = null,
  status = null,
  employment_type = null,
  designation_id = null,
  manager_id = null,
  is_archived = false,
  page = 1,
  limit = 20,
  sortBy = 'employee_code',
  sortOrder = 'ASC'
}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
  const offset = (p - 1) * l;

  let baseSql = `
    FROM employees e
    LEFT JOIN users u ON u.id = e.user_id
    LEFT JOIN departments d ON d.id = e.department_id
    LEFT JOIN designations des ON des.id = e.designation_id
    LEFT JOIN employees mgr ON mgr.id = e.manager_id
    LEFT JOIN users m ON m.id = mgr.user_id
    LEFT JOIN roles ro ON ro.id = u.role_id
    WHERE e.is_archived = $1
  `;
  const params = [Boolean(is_archived === 'true' || is_archived === true)];

  if (search && search.trim()) {
    params.push(`%${search.trim().toLowerCase()}%`);
    const sIdx = params.length;
    baseSql += ` AND (
      lower(e.first_name) LIKE $${sIdx} OR
      lower(e.last_name) LIKE $${sIdx} OR
      lower(COALESCE(u.name, '')) LIKE $${sIdx} OR
      lower(e.employee_code) LIKE $${sIdx} OR
      lower(COALESCE(e.work_email, u.email, '')) LIKE $${sIdx} OR
      lower(COALESCE(e.phone, u.phone, '')) LIKE $${sIdx} OR
      lower(COALESCE(d.name, u.department, '')) LIKE $${sIdx} OR
      lower(COALESCE(des.name, e.designation, '')) LIKE $${sIdx}
    )`;
  }

  if (department_id) {
    params.push(department_id);
    baseSql += ` AND e.department_id = $${params.length}`;
  }

  if (status) {
    params.push(status);
    baseSql += ` AND e.employment_status = $${params.length}`;
  }

  if (employment_type) {
    params.push(employment_type);
    baseSql += ` AND e.employment_type = $${params.length}`;
  }

  if (designation_id) {
    params.push(designation_id);
    baseSql += ` AND e.designation_id = $${params.length}`;
  }

  if (manager_id) {
    params.push(manager_id);
    baseSql += ` AND e.manager_id = $${params.length}`;
  }

  // Count total
  const countRes = await query(`SELECT COUNT(*)::int as total ${baseSql}`, params);
  const total = countRes.rows[0]?.total || 0;

  // Sorting columns whitelist
  const allowedSortCols = {
    employee_code: 'e.employee_code',
    name: 'COALESCE(u.name, e.first_name)',
    department: 'COALESCE(d.name, u.department)',
    designation: 'COALESCE(des.name, e.designation)',
    joining_date: 'e.joining_date',
    status: 'e.employment_status',
    created_at: 'e.created_at'
  };
  const sortCol = allowedSortCols[sortBy] || 'e.employee_code';
  const sortDir = String(sortOrder).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  const dataSql = `
    SELECT 
      e.id, e.user_id, e.employee_code, e.first_name, e.last_name,
      COALESCE(u.name, TRIM(CONCAT(e.first_name, ' ', e.last_name))) as full_name,
      COALESCE(e.work_email, u.email) as email,
      COALESCE(e.phone, u.phone) as phone,
      e.personal_email, e.personal_phone,
      e.department_id, COALESCE(d.name, u.department) as department_name, d.code as department_code,
      e.designation_id, COALESCE(des.name, e.designation) as designation_name,
      e.employment_type, e.joining_date, e.employment_status,
      e.manager_id, COALESCE(m.name, TRIM(CONCAT(mgr.first_name, ' ', mgr.last_name))) as manager_name,
      e.salary, e.work_location, e.profile_photo, e.job_description,
      e.is_archived, e.created_at, e.updated_at,
      u.active as account_active, ro.name as role_name, ro.id as role_id,
      (SELECT status FROM employee_invitations WHERE employee_id = e.id ORDER BY created_at DESC LIMIT 1) as invitation_status
    ${baseSql}
    ORDER BY ${sortCol} ${sortDir}
    LIMIT $${params.length + 1} OFFSET $${params.length + 2}
  `;

  const rowsRes = await query(dataSql, [...params, l, offset]);

  return {
    employees: rowsRes.rows,
    total,
    page: p,
    limit: l,
    totalPages: Math.ceil(total / l)
  };
}

// ============================================================================
// 3. GET SINGLE EMPLOYEE PROFILE
// ============================================================================
export async function getStaffById(id) {
  const res = await query(`
    SELECT 
      e.*,
      COALESCE(u.name, TRIM(CONCAT(e.first_name, ' ', e.last_name))) as full_name,
      COALESCE(e.work_email, u.email) as email,
      COALESCE(e.phone, u.phone) as phone,
      d.name as department_name, d.code as department_code,
      des.name as designation_name, des.reporting_level,
      COALESCE(m.name, TRIM(CONCAT(mgr.first_name, ' ', mgr.last_name))) as manager_name,
      mgr.employee_code as manager_code,
      u.active as account_active, u.id as user_account_id,
      ro.name as role_name, ro.id as role_id, ro.permissions as role_permissions
    FROM employees e
    LEFT JOIN users u ON u.id = e.user_id
    LEFT JOIN departments d ON d.id = e.department_id
    LEFT JOIN designations des ON des.id = e.designation_id
    LEFT JOIN employees mgr ON mgr.id = e.manager_id
    LEFT JOIN users m ON m.id = mgr.user_id
    LEFT JOIN roles ro ON ro.id = u.role_id
    WHERE e.id = $1
  `, [id]);

  if (!res.rows.length) return null;
  const emp = res.rows[0];

  // Fetch recent history
  const historyRes = await query(`
    SELECT h.*, u.name as changed_by_name
    FROM employee_history h
    LEFT JOIN users u ON u.id = h.changed_by
    WHERE h.employee_id = $1
    ORDER BY h.created_at DESC
    LIMIT 25
  `, [id]);

  // Fetch documents
  const docsRes = await query(`
    SELECT doc.*, u.name as uploaded_by_name
    FROM employee_documents doc
    LEFT JOIN users u ON u.id = doc.uploaded_by
    WHERE doc.employee_id = $1
    ORDER BY doc.created_at DESC
  `, [id]);

  // Fetch invitations
  const invRes = await query(`
    SELECT inv.*, ro.name as role_name, u.name as created_by_name
    FROM employee_invitations inv
    LEFT JOIN roles ro ON ro.id = inv.role_id
    LEFT JOIN users u ON u.id = inv.created_by
    WHERE inv.employee_id = $1
    ORDER BY inv.created_at DESC
  `, [id]);

  // Fetch attendance summary
  const attRes = await query(`
    SELECT 
      COUNT(*) FILTER (WHERE status = 'Present')::int as days_present,
      COUNT(*) FILTER (WHERE status = 'Absent')::int as days_absent,
      COUNT(*) FILTER (WHERE status = 'Half Day')::int as half_days
    FROM attendance
    WHERE employee_id = $1 AND work_date >= CURRENT_DATE - INTERVAL '30 days'
  `, [id]);

  return {
    ...emp,
    history: historyRes.rows,
    documents: docsRes.rows,
    invitations: invRes.rows,
    attendance_summary: attRes.rows[0] || { days_present: 0, days_absent: 0, half_days: 0 }
  };
}

// ============================================================================
// 4. CREATE EMPLOYEE (With Transaction, Code Generation, Role/Invite)
// ============================================================================
export async function createStaff(data, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const firstName = (data.first_name || '').trim();
    const lastName = (data.last_name || '').trim();
    const email = (data.work_email || data.email || '').trim().toLowerCase();
    const phone = (data.phone || '').trim();
    const joiningDate = data.joining_date || new Date().toISOString().split('T')[0];

    if (!firstName || !email) {
      const err = new Error('First name and work email are required.');
      err.status = 400;
      throw err;
    }

    // Check unique email in employees
    const existEmp = await client.query('SELECT id FROM employees WHERE lower(work_email) = $1', [email]);
    if (existEmp.rows.length) {
      const err = new Error(`An employee with work email '${email}' already exists.`);
      err.status = 400;
      throw err;
    }

    // Generate employee code if not provided
    let empCode = (data.employee_code || '').trim().toUpperCase();
    if (!empCode) {
      const lastCodeRes = await client.query(`
        SELECT employee_code FROM employees 
        WHERE employee_code ~ '^EMP-[0-9]+$' 
        ORDER BY CAST(SUBSTRING(employee_code FROM 5) AS INT) DESC LIMIT 1
      `);
      if (lastCodeRes.rows.length) {
        const num = parseInt(lastCodeRes.rows[0].employee_code.replace('EMP-', ''), 10) + 1;
        empCode = `EMP-${String(num).padStart(3, '0')}`;
      } else {
        empCode = 'EMP-001';
      }
    } else {
      const codeCheck = await client.query('SELECT id FROM employees WHERE employee_code = $1', [empCode]);
      if (codeCheck.rows.length) {
        const err = new Error(`Employee ID code '${empCode}' is already assigned.`);
        err.status = 400;
        throw err;
      }
    }

    // Prevent circular reporting
    if (data.manager_id) {
      const mgrCheck = await client.query('SELECT id FROM employees WHERE id = $1', [data.manager_id]);
      if (!mgrCheck.rows.length) {
        const err = new Error('Specified reporting manager does not exist.');
        err.status = 400;
        throw err;
      }
    }

    // Resolve department and designation text names for denormalized compatibility
    let deptName = null;
    if (data.department_id) {
      const dRes = await client.query('SELECT name FROM departments WHERE id = $1', [data.department_id]);
      deptName = dRes.rows[0]?.name || null;
    }
    let desigName = null;
    if (data.designation_id) {
      const desRes = await client.query('SELECT name FROM designations WHERE id = $1', [data.designation_id]);
      desigName = desRes.rows[0]?.name || null;
    }

    let linkedUserId = null;
    // Check if user already exists
    const userExist = await client.query('SELECT id, role_id FROM users WHERE lower(email) = $1', [email]);
    if (userExist.rows.length) {
      linkedUserId = userExist.rows[0].id;
    } else if (data.create_user_account || data.create_account) {
      // Create active user account immediately with provided password or default
      const rawPassword = data.initial_password || data.password || 'Admin@123';
      const hash = await bcrypt.hash(rawPassword, 10);
      let roleId = data.role_id;
      if (!roleId && data.role_name) {
        const rRes = await client.query('SELECT id FROM roles WHERE lower(name) = lower($1) LIMIT 1', [data.role_name]);
        roleId = rRes.rows[0]?.id;
      }
      if (!roleId) {
        roleId = (await client.query("SELECT id FROM roles WHERE name = 'Employee' LIMIT 1")).rows[0]?.id;
      }
      const insUser = await client.query(`
        INSERT INTO users (name, email, password_hash, role_id, department, phone, active)
        VALUES ($1, $2, $3, $4, $5, $6, true)
        RETURNING id
      `, [`${firstName} ${lastName}`.trim(), email, hash, roleId, deptName || 'Operations', phone]);
      linkedUserId = insUser.rows[0].id;
    }

    // Insert employee
    const insEmp = await client.query(`
      INSERT INTO employees (
        user_id, employee_code, first_name, last_name, work_email, phone,
        personal_email, personal_phone, department_id, designation_id,
        designation, employment_type, joining_date, employment_status,
        manager_id, salary, work_location, profile_photo, job_description, is_archived
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14,
        $15, $16, $17, $18, $19, false
      ) RETURNING *
    `, [
      linkedUserId, empCode, firstName, lastName, email, phone,
      data.personal_email || null, data.personal_phone || null, data.department_id || null, data.designation_id || null,
      desigName || data.designation || 'Staff', data.employment_type || 'Full-time', joiningDate, data.employment_status || 'Active',
      data.manager_id || null, Number(data.salary || data.base_salary) || 0, data.work_location || 'Bangalore HQ', data.profile_photo || null,
      data.job_description || null
    ]);
    const newEmp = insEmp.rows[0];

    // Handle invitation if requested
    let invitation = null;
    if ((data.send_invitation || data.send_invite) && !linkedUserId) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      let roleId = data.role_id;
      if (!roleId && data.role_name) {
        const rRes = await client.query('SELECT id FROM roles WHERE lower(name) = lower($1) LIMIT 1', [data.role_name]);
        roleId = rRes.rows[0]?.id;
      }
      if (!roleId) {
        roleId = (await client.query("SELECT id FROM roles WHERE name = 'Employee' LIMIT 1")).rows[0]?.id;
      }

      const insInv = await client.query(`
        INSERT INTO employee_invitations (employee_id, email, token, role_id, status, expires_at, created_by)
        VALUES ($1, $2, $3, $4, 'Pending', $5, $6)
        RETURNING *
      `, [newEmp.id, email, token, roleId, expiresAt, actorId || null]);
      invitation = insInv.rows[0];
    }

    // Record History
    await client.query(`
      INSERT INTO employee_history (employee_id, event_type, new_values, changed_by, notes)
      VALUES ($1, 'Created', $2, $3, 'Employee profile initialized via Staff Management')
    `, [newEmp.id, JSON.stringify(newEmp), actorId || null]);

    // Record Audit Log
    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_CREATED', 'employee', $2, $3)
    `, [actorId || null, newEmp.id, JSON.stringify({ employee_code: empCode, email, name: `${firstName} ${lastName}` })]);

    await client.query('COMMIT');
    return {
      ...newEmp,
      invitation,
      invitation_token: invitation?.token || null
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 5. UPDATE EMPLOYEE (With Circular Manager Detection & Field Change Tracking)
// ============================================================================
export async function updateStaff(id, data, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currRes = await client.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!currRes.rows.length) {
      throw new Error('Employee not found.');
    }
    const current = currRes.rows[0];

    // Circular reporting check
    if (data.manager_id) {
      if (String(data.manager_id) === String(id)) {
        const err = new Error('An employee cannot be their own reporting manager.');
        err.status = 400;
        throw err;
      }
      // Cycle detection: traverse manager chain
      let cursor = data.manager_id;
      const visited = new Set([String(id)]);
      while (cursor) {
        if (visited.has(String(cursor))) {
          const err = new Error('Circular reporting relationship detected in management chain.');
          err.status = 400;
          throw err;
        }
        visited.add(String(cursor));
        const nextMgr = await client.query('SELECT manager_id FROM employees WHERE id = $1', [cursor]);
        cursor = nextMgr.rows[0]?.manager_id || null;
      }
    }

    // Check unique work_email if changed
    const newEmail = (data.work_email || current.work_email || '').trim().toLowerCase();
    if (newEmail && newEmail !== (current.work_email || '').toLowerCase()) {
      const existCheck = await client.query('SELECT id FROM employees WHERE lower(work_email) = $1 AND id != $2', [newEmail, id]);
      if (existCheck.rows.length) {
        throw new Error(`Work email '${newEmail}' is already registered to another employee.`);
      }
    }

    // Resolve department & designation names
    let deptName = null;
    const deptId = data.department_id !== undefined ? data.department_id : current.department_id;
    if (deptId) {
      const dRes = await client.query('SELECT name FROM departments WHERE id = $1', [deptId]);
      deptName = dRes.rows[0]?.name || null;
    }

    let desigName = null;
    const desigId = data.designation_id !== undefined ? data.designation_id : current.designation_id;
    if (desigId) {
      const desRes = await client.query('SELECT name FROM designations WHERE id = $1', [desigId]);
      desigName = desRes.rows[0]?.name || null;
    }

    const updatedFirst = data.first_name !== undefined ? data.first_name.trim() : current.first_name;
    const updatedLast = data.last_name !== undefined ? data.last_name.trim() : current.last_name;
    const updatedPhone = data.phone !== undefined ? data.phone.trim() : current.phone;
    const updatedStatus = data.employment_status !== undefined ? data.employment_status : current.employment_status;

    // Update linked user if present
    if (current.user_id) {
      const fullName = `${updatedFirst} ${updatedLast}`.trim();
      let userUpdateSql = `UPDATE users SET name = $1, email = $2, phone = $3, department = $4`;
      const userParams = [fullName, newEmail, updatedPhone, deptName || 'Operations'];

      if (data.role_id) {
        // Prevent revoking last Super Admin
        const roleRes = await client.query('SELECT name FROM roles WHERE id = $1', [data.role_id]);
        const targetRoleName = roleRes.rows[0]?.name;
        const currRoleRes = await client.query('SELECT r.name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1', [current.user_id]);
        if (currRoleRes.rows[0]?.name === 'Super Admin' && targetRoleName !== 'Super Admin') {
          const adminCount = await client.query(`
            SELECT count(*)::int as count FROM users u 
            JOIN roles r ON r.id = u.role_id 
            WHERE r.name = 'Super Admin' AND u.active = true AND u.id != $1
          `, [current.user_id]);
          if (adminCount.rows[0]?.count < 1) {
            throw new Error('Cannot revoke Super Admin role: At least one active Super Admin is required.');
          }
        }
        userParams.push(data.role_id);
        userUpdateSql += `, role_id = $${userParams.length}`;
      }

      if (data.employment_status) {
        const isActive = data.employment_status === 'Active';
        userParams.push(isActive);
        userUpdateSql += `, active = $${userParams.length}`;
      }

      userParams.push(current.user_id);
      userUpdateSql += ` WHERE id = $${userParams.length}`;
      await client.query(userUpdateSql, userParams);
    }

    // Update employee record
    const updRes = await client.query(`
      UPDATE employees SET
        first_name = $1,
        last_name = $2,
        work_email = $3,
        phone = $4,
        personal_email = COALESCE($5, personal_email),
        personal_phone = COALESCE($6, personal_phone),
        department_id = $7,
        designation_id = $8,
        designation = COALESCE($9, designation),
        employment_type = COALESCE($10, employment_type),
        joining_date = COALESCE($11, joining_date),
        employment_status = $12,
        manager_id = $13,
        salary = COALESCE($14, salary),
        work_location = COALESCE($15, work_location),
        profile_photo = COALESCE($16, profile_photo),
        job_description = COALESCE($17, job_description),
        updated_at = now()
      WHERE id = $18
      RETURNING *
    `, [
      updatedFirst, updatedLast, newEmail, updatedPhone,
      data.personal_email || null, data.personal_phone || null,
      deptId, desigId, desigName || data.designation,
      data.employment_type, data.joining_date, updatedStatus,
      data.manager_id !== undefined ? data.manager_id : current.manager_id,
      data.salary !== undefined ? Number(data.salary) : current.salary,
      data.work_location, data.profile_photo, data.job_description,
      id
    ]);
    const updatedEmp = updRes.rows[0];

    // Identify changed fields and record history
    const changes = {};
    for (const [key, val] of Object.entries(data)) {
      if (current[key] !== undefined && String(current[key]) !== String(val)) {
        changes[key] = { old: current[key], new: val };
      }
    }

    if (Object.keys(changes).length > 0) {
      await client.query(`
        INSERT INTO employee_history (employee_id, event_type, old_values, new_values, changed_by, notes)
        VALUES ($1, 'Updated', $2, $3, $4, 'Employee profile details updated')
      `, [id, JSON.stringify(current), JSON.stringify(changes), actorId || null]);
    }

    // Record Audit Log
    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_UPDATED', 'employee', $2, $3)
    `, [actorId || null, id, JSON.stringify({ employee_code: updatedEmp.employee_code, changes })]);

    await client.query('COMMIT');
    return updatedEmp;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 6. DEACTIVATE EMPLOYEE (Preserves business records & disables login)
// ============================================================================
export async function deactivateStaff(id, reason, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const empRes = await client.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!empRes.rows.length) throw new Error('Employee not found.');
    const emp = empRes.rows[0];

    // Prevent deactivating final Super Admin
    if (emp.user_id) {
      const adminCount = await client.query(`
        SELECT count(*)::int as count FROM users u 
        JOIN roles r ON r.id = u.role_id 
        WHERE r.name = 'Super Admin' AND u.active = true AND u.id != $1
      `, [emp.user_id]);
      if (adminCount.rows[0]?.count < 1) {
        throw new Error('Security policy violation: Cannot deactivate the final active Super Admin account.');
      }

      // Deactivate user account
      await client.query('UPDATE users SET active = false WHERE id = $1', [emp.user_id]);
    }

    // Set employee status
    const updRes = await client.query(`
      UPDATE employees 
      SET employment_status = 'Inactive', updated_at = now() 
      WHERE id = $1 
      RETURNING *
    `, [id]);

    // Record history
    await client.query(`
      INSERT INTO employee_history (employee_id, event_type, old_values, new_values, changed_by, notes)
      VALUES ($1, 'Deactivated', $2, $3, $4, $5)
    `, [id, JSON.stringify({ status: emp.employment_status }), JSON.stringify({ status: 'Inactive' }), actorId || null, reason || 'Employee account deactivated']);

    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_DEACTIVATED', 'employee', $2, $3)
    `, [actorId || null, id, JSON.stringify({ employee_code: emp.employee_code, reason })]);

    await client.query('COMMIT');
    return updRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 7. RESTORE EMPLOYEE
// ============================================================================
export async function restoreStaff(id, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const empRes = await client.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!empRes.rows.length) throw new Error('Employee not found.');
    const emp = empRes.rows[0];

    if (emp.user_id) {
      await client.query('UPDATE users SET active = true WHERE id = $1', [emp.user_id]);
    }

    const updRes = await client.query(`
      UPDATE employees 
      SET employment_status = 'Active', is_archived = false, updated_at = now() 
      WHERE id = $1 
      RETURNING *
    `, [id]);

    await client.query(`
      INSERT INTO employee_history (employee_id, event_type, old_values, new_values, changed_by, notes)
      VALUES ($1, 'Restored', $2, $3, $4, 'Employee reactivated and restored to active directory')
    `, [id, JSON.stringify({ status: emp.employment_status }), JSON.stringify({ status: 'Active' }), actorId || null]);

    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_RESTORED', 'employee', $2, $3)
    `, [actorId || null, id, JSON.stringify({ employee_code: emp.employee_code })]);

    await client.query('COMMIT');
    return updRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 8. ARCHIVE EMPLOYEE
// ============================================================================
export async function archiveStaff(id, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const empRes = await client.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!empRes.rows.length) throw new Error('Employee not found.');
    const emp = empRes.rows[0];

    if (emp.user_id) {
      await client.query('UPDATE users SET active = false WHERE id = $1', [emp.user_id]);
    }

    const updRes = await client.query(`
      UPDATE employees 
      SET is_archived = true, employment_status = 'Archived', updated_at = now() 
      WHERE id = $1 
      RETURNING *
    `, [id]);

    await client.query(`
      INSERT INTO employee_history (employee_id, event_type, old_values, new_values, changed_by, notes)
      VALUES ($1, 'Archived', $2, $3, $4, 'Employee record archived for long-term retention')
    `, [id, JSON.stringify({ archived: false }), JSON.stringify({ archived: true }), actorId || null]);

    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_ARCHIVED', 'employee', $2, $3)
    `, [actorId || null, id, JSON.stringify({ employee_code: emp.employee_code })]);

    await client.query('COMMIT');
    return updRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 9. PERMANENT DELETE (Only permitted if zero historical dependencies exist)
// ============================================================================
export async function deleteStaff(id, actorId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const empRes = await client.query('SELECT * FROM employees WHERE id = $1', [id]);
    if (!empRes.rows.length) throw new Error('Employee not found.');
    const emp = empRes.rows[0];

    // Check historical dependencies
    const [attCount, leaveCount, taskCount, ticketCount, quoteCount] = await Promise.all([
      client.query('SELECT count(*)::int as count FROM attendance WHERE employee_id = $1', [id]),
      client.query('SELECT count(*)::int as count FROM leave_requests WHERE employee_id = $1', [id]),
      client.query('SELECT count(*)::int as count FROM tasks WHERE assigned_to = $1', [emp.user_id || '00000000-0000-0000-0000-000000000000']),
      client.query('SELECT count(*)::int as count FROM service_tickets WHERE assigned_engineer_id = $1', [emp.user_id || '00000000-0000-0000-0000-000000000000']),
      client.query('SELECT count(*)::int as count FROM quotations WHERE created_by = $1', [emp.user_id || '00000000-0000-0000-0000-000000000000'])
    ]);

    const totalDeps = (attCount.rows[0]?.count || 0) +
                      (leaveCount.rows[0]?.count || 0) +
                      (taskCount.rows[0]?.count || 0) +
                      (ticketCount.rows[0]?.count || 0) +
                      (quoteCount.rows[0]?.count || 0);

    if (totalDeps > 0) {
      throw new Error(`Cannot permanently delete employee (${emp.employee_code}): ${totalDeps} historical records (orders, attendance, tickets) depend on this profile. Use 'Deactivate' or 'Archive' instead to preserve statutory audit history.`);
    }

    // Clean documents, invitations, history
    await client.query('DELETE FROM employee_documents WHERE employee_id = $1', [id]);
    await client.query('DELETE FROM employee_invitations WHERE employee_id = $1', [id]);
    await client.query('DELETE FROM employee_history WHERE employee_id = $1', [id]);
    await client.query('DELETE FROM employees WHERE id = $1', [id]);

    if (emp.user_id) {
      await client.query('DELETE FROM users WHERE id = $1', [emp.user_id]);
    }

    await client.query(`
      INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
      VALUES ($1, 'EMPLOYEE_PERMANENTLY_DELETED', 'employee', $2, $3)
    `, [actorId || null, id, JSON.stringify({ employee_code: emp.employee_code, email: emp.work_email })]);

    await client.query('COMMIT');
    return { success: true, message: `Employee ${emp.employee_code} permanently removed.` };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============================================================================
// 10. EMPLOYEE INVITATION WORKFLOW
// ============================================================================
export async function createEmployeeInvitation(employeeId, roleId, actorId) {
  const empRes = await query('SELECT * FROM employees WHERE id = $1', [employeeId]);
  if (!empRes.rows.length) throw new Error('Employee not found.');
  const emp = empRes.rows[0];

  const email = (emp.work_email || '').toLowerCase().trim();
  if (!email) throw new Error('Employee does not have a valid work email.');

  // Invalidate previous pending invitations
  await query(`
    UPDATE employee_invitations 
    SET status = 'Cancelled' 
    WHERE employee_id = $1 AND status = 'Pending'
  `, [employeeId]);

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const assignedRoleId = roleId || (await query("SELECT id FROM roles WHERE name = 'Employee' LIMIT 1")).rows[0]?.id;

  const insRes = await query(`
    INSERT INTO employee_invitations (employee_id, email, token, role_id, status, expires_at, created_by)
    VALUES ($1, $2, $3, $4, 'Pending', $5, $6)
    RETURNING *
  `, [employeeId, email, token, assignedRoleId, expiresAt, actorId || null]);
  const inv = insRes.rows[0];

  await query(`
    INSERT INTO employee_history (employee_id, event_type, new_values, changed_by, notes)
    VALUES ($1, 'Invitation Sent', $2, $3, 'Portal onboarding invitation generated')
  `, [employeeId, JSON.stringify({ token: inv.token, expires_at: inv.expires_at }), actorId || null]);

  return inv;
}

export async function getInvitationByToken(token) {
  const res = await query(`
    SELECT 
      inv.*, 
      e.first_name, e.last_name, e.employee_code, e.work_location,
      d.name as department_name, des.name as designation_name,
      ro.name as role_name
    FROM employee_invitations inv
    JOIN employees e ON e.id = inv.employee_id
    LEFT JOIN departments d ON d.id = e.department_id
    LEFT JOIN designations des ON des.id = e.designation_id
    LEFT JOIN roles ro ON ro.id = inv.role_id
    WHERE inv.token = $1
  `, [token]);

  if (!res.rows.length) {
    throw new Error('Invitation not found.');
  }
  const inv = res.rows[0];

  if (inv.status !== 'Pending') {
    throw new Error(`Invitation is already ${inv.status.toLowerCase()}.`);
  }
  if (new Date(inv.expires_at) < new Date()) {
    throw new Error('Invitation has expired. Please request a new invitation from your administrator.');
  }

  return inv;
}

export async function acceptEmployeeInvitation(token, password) {
  if (!password || password.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const inv = await getInvitationByToken(token);
    const hash = await bcrypt.hash(password, 10);
    const fullName = `${inv.first_name || ''} ${inv.last_name || ''}`.trim() || 'Employee';

    let userId = null;
    // Check if user already exists
    const userRes = await client.query('SELECT id FROM users WHERE lower(email) = lower($1)', [inv.email]);
    if (userRes.rows.length) {
      userId = userRes.rows[0].id;
      await client.query(`
        UPDATE users 
        SET password_hash = $1, role_id = $2, active = true, department = $3
        WHERE id = $4
      `, [hash, inv.role_id, inv.department_name || 'Operations', userId]);
    } else {
      const insUser = await client.query(`
        INSERT INTO users (name, email, password_hash, role_id, department, active)
        VALUES ($1, $2, $3, $4, $5, true)
        RETURNING id
      `, [fullName, inv.email.toLowerCase(), hash, inv.role_id, inv.department_name || 'Operations']);
      userId = insUser.rows[0].id;
    }

    // Link user to employee
    await client.query(`
      UPDATE employees 
      SET user_id = $1, employment_status = 'Active', updated_at = now()
      WHERE id = $2
    `, [userId, inv.employee_id]);

    // Mark invitation accepted
    await client.query(`
      UPDATE employee_invitations 
      SET status = 'Accepted', accepted_at = now()
      WHERE id = $1
    `, [inv.id]);

    // Record history
    await client.query(`
      INSERT INTO employee_history (employee_id, event_type, new_values, changed_by, notes)
      VALUES ($1, 'Invitation Accepted', $2, $3, 'Employee set password and activated portal account')
    `, [inv.employee_id, JSON.stringify({ user_id: userId }), userId]);

    // Generate login token
    const roleName = inv.role_name || 'Employee';
    const jwtToken = jwt.sign(
      {
        id: userId,
        email: inv.email,
        name: fullName,
        role: roleName,
        roleId: inv.role_id,
        permissions: ['*'],
        customerId: null
      },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    await client.query('COMMIT');

    return {
      success: true,
      token: jwtToken,
      user: {
        id: userId,
        name: fullName,
        email: inv.email,
        role: roleName,
        department: inv.department_name
      }
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
