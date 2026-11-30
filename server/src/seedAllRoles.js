import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

export async function seedAllRolesAndAccounts() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🌱 Ensuring all 17 enterprise roles and dedicated accounts exist...');

    // 1. Roles Definition
    const rolesData = [
      { name: 'Super Admin', description: 'Full platform administrative access', permissions: ['*'] },
      { name: 'Admin', description: 'Enterprise administrative privileges', permissions: ['crm.*', 'sales.*', 'inventory.*', 'procurement.*', 'engineering.*', 'fulfilment.*', 'finance.*', 'service.*', 'hr.*', 'ai.*', 'reports.*'] },
      { name: 'Sales Manager', description: 'Sales team lead, quotes approval, pipeline', permissions: ['crm.*', 'sales.*', 'customers.*', 'quotations.*', 'orders.read', 'reports.sales'] },
      { name: 'Sales Executive', description: 'Lead handling, quotation drafting, customer relations', permissions: ['crm.read', 'crm.write', 'customers.read', 'customers.write', 'quotations.create', 'quotations.read', 'orders.read'] },
      { name: 'Marketing Manager', description: 'Campaigns, lead generation tracking', permissions: ['crm.read', 'campaigns.*', 'reports.marketing'] },
      { name: 'Engineering Manager', description: 'Engineering projects, BOM signoff, drawing approvals', permissions: ['engineering.*', 'projects.*', 'bom.*', 'drawings.*', 'quality.*', 'inventory.read'] },
      { name: 'Engineer', description: 'PLC/VFD programming, engineering assembly, testing, BOM management and quality inspections', permissions: ['engineering.read', 'engineering.write', 'projects.tasks', 'bom.read', 'bom.edit', 'quality.read', 'quality.write', 'attendance.self', 'leaves.self', 'employee.self'] },
      { name: 'Designer', description: 'CAD/Electrical drawings, 3D models, drawing revisions R0-Rn, BOM drafting and engineering review submissions', permissions: ['engineering.read', 'projects.assigned', 'drawings.*', 'bom.draft', 'bom.read', 'tasks.assigned', 'tasks.update', 'attendance.self', 'leaves.self', 'employee.self'] },
      { name: 'Worker', description: 'Panel assembly, wiring, field execution, checklist completion, material requests and work progress tracking', permissions: ['tasks.assigned', 'tasks.progress', 'tasks.checklist', 'inventory.material_request', 'attendance.self', 'leaves.self', 'employee.self'] },
      { name: 'Procurement Manager', description: 'Supplier management, purchase orders, requisitions', permissions: ['procurement.*', 'suppliers.*', 'po.*', 'inventory.read'] },
      { name: 'Delivery Manager', description: 'Warehouse operations, dispatch, challans, logistics', permissions: ['fulfilment.*', 'inventory.*', 'delivery.*', 'orders.read'] },
      { name: 'Finance Manager', description: 'Invoices, payments, credit/debit notes, financial reports', permissions: ['finance.*', 'invoices.*', 'payments.*', 'reports.finance'] },
      { name: 'HR Manager', description: 'Employees, attendance, leave approval, payroll overview', permissions: ['hr.*', 'employees.*', 'attendance.*', 'leaves.*'] },
      { name: 'Service Manager', description: 'Service desk, ticket allocation, warranty, AMC management', permissions: ['service.*', 'tickets.*', 'amc.*', 'warranty.*'] },
      { name: 'Service Engineer', description: 'Field service visits, commissioning, maintenance tickets', permissions: ['service.visits', 'tickets.read', 'tickets.update', 'attendance.self', 'leaves.self', 'employee.self'] },
      { name: 'Employee', description: 'General employee portal, personal attendance and leaves', permissions: ['employee.self', 'attendance.self', 'leaves.self'] },
      { name: 'Customer', description: 'External customer portal access strictly scoped to own account', permissions: ['portal.customer'] },
    ];

    const roleMap = {};
    for (const r of rolesData) {
      const res = await client.query(
        `INSERT INTO roles (name, description, permissions)
         VALUES ($1, $2, $3)
         ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description, permissions = EXCLUDED.permissions
         RETURNING id, name`,
        [r.name, r.description, JSON.stringify(r.permissions)]
      );
      roleMap[res.rows[0].name] = res.rows[0].id;
    }

    // 2. Fetch or seed departments
    const deptRes = await client.query(`SELECT id, name FROM departments`);
    const deptMap = {};
    for (const d of deptRes.rows) {
      deptMap[d.name] = d.id;
    }

    // 3. Dedicated Individual Role Accounts
    // Each role gets its own unique email and secure individual password
    const accounts = [
      { name: 'System Administrator', email: 'admin@trivector.com', password: 'Admin@123', role: 'Super Admin', dept: 'Executive Management', phone: '+91 98450 00000', code: 'EMP-001' },
      { name: 'Enterprise Admin', email: 'admin@trivector360.local', password: 'Tri@360Admin!', role: 'Admin', dept: 'Executive Leadership', phone: '+91 98450 00001', code: 'EMP-002' },
      { name: 'Amit Deshpande', email: 'amit.d@trivector.demo', password: 'Demo@360!', role: 'Sales Manager', dept: 'Sales & Business Development', phone: '+91 98450 00008', code: 'EMP-004' },
      { name: 'Priya Nambiar', email: 'priya.sales@trivector.demo', password: 'Sales@360Pass!', role: 'Sales Executive', dept: 'Sales & Business Development', phone: '+91 98450 00015', code: 'EMP-005' },
      { name: 'Sunil Rao', email: 'marketing@trivector.demo', password: 'Mktg@360Pass!', role: 'Marketing Manager', dept: 'Sales & Business Development', phone: '+91 98450 00016', code: 'EMP-021' },
      { name: 'Siddharth Joshi', email: 'siddharth.j@trivector.demo', password: 'Demo@360!', role: 'Engineering Manager', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00002', code: 'EMP-003' },
      { name: 'Kavitha Ranganathan', email: 'kavitha.engg@trivector.demo', password: 'Engg@360Pass!', role: 'Engineer', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00003', code: 'EMP-022' },
      { name: 'Rohan Deshmukh', email: 'designer@trivector.demo', password: 'Designer@360Pass!', role: 'Designer', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00018', code: 'EMP-030' },
      { name: 'Naveen Kumar', email: 'worker@trivector.demo', password: 'Worker@360Pass!', role: 'Worker', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00019', code: 'EMP-031' },
      { name: 'Karthik Rao', email: 'karthik.procure@trivector360.local', password: 'Procure@360Pass!', role: 'Procurement Manager', dept: 'Procurement & Supply Chain', phone: '+91 98450 00004', code: 'EMP-006' },
      { name: 'Venkat Ramanathan', email: 'delivery@trivector.demo', password: 'Delivery@360Pass!', role: 'Delivery Manager', dept: 'Fulfilment & Logistics', phone: '+91 98450 00009', code: 'EMP-008' },
      { name: 'Ananya Deshmukh', email: 'ananya.finance@trivector360.local', password: 'Finance@360Pass!', role: 'Finance Manager', dept: 'Finance & Corporate Accounts', phone: '+91 98450 00005', code: 'EMP-009' },
      { name: 'Meenakshi Sundaram', email: 'hr@trivector.demo', password: 'HR@360Pass!', role: 'HR Manager', dept: 'Human Resources', phone: '+91 98450 00011', code: 'EMP-011' },
      { name: 'Vikram Joshi', email: 'vikram.service@trivector360.local', password: 'Service@360Pass!', role: 'Service Manager', dept: 'After-Sales & Field Service', phone: '+91 98450 00006', code: 'EMP-012' },
      { name: 'Siddharth Nair', email: 'siddharth.field@trivector360.local', password: 'Field@360Pass!', role: 'Service Engineer', dept: 'After-Sales & Field Service', phone: '+91 98450 00007', code: 'EMP-013' },
      { name: 'Arun Patel', email: 'employee@trivector.demo', password: 'Employee@360Pass!', role: 'Employee', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00014', code: 'EMP-025' },
      { name: 'Rajesh Kulkarni', email: 'rajesh.k@apexauto.demo', password: 'Demo@360!', role: 'Customer', dept: 'Client Partner', phone: '+91 98201 11221', code: null },
      { name: 'Jamshedji Mistry', email: 'purchasing@tataadvanced.com', password: 'Customer@123', role: 'Customer', dept: 'Client Partner', phone: '+91 98450 99998', code: null }
    ];

    const userMap = {};
    for (const acc of accounts) {
      const hash = await bcrypt.hash(acc.password, 10);
      const roleId = roleMap[acc.role];

      const uRes = await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, phone, active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (email) DO UPDATE 
         SET password_hash = EXCLUDED.password_hash, role_id = EXCLUDED.role_id, active = true, department = EXCLUDED.department
         RETURNING id, email, role_id`,
        [acc.name, acc.email.toLowerCase(), hash, roleId, acc.dept, acc.phone]
      );
      const userId = uRes.rows[0].id;
      userMap[acc.email.toLowerCase()] = userId;

      // If customer, ensure customer record links to user
      if (acc.role === 'Customer') {
        const existCust = await client.query('SELECT id FROM customers WHERE lower(email) = lower($1) LIMIT 1', [acc.email]);
        if (existCust.rows.length) {
          await client.query('UPDATE customers SET user_id = $1 WHERE id = $2', [userId, existCust.rows[0].id]);
        } else {
          await client.query(
            `INSERT INTO customers (company_name, contact_name, email, phone, user_id, industry)
             VALUES ($1, $2, $3, $4, $5, 'Industrial Automation')`,
            [`${acc.name} Industries`, acc.name, acc.email.toLowerCase(), acc.phone, userId]
          );
        }
      } else if (acc.code) {
        // Link to employee record
        const deptId = deptMap[acc.dept] || null;
        const names = acc.name.split(' ');
        const firstName = names[0];
        const lastName = names.slice(1).join(' ') || 'Staff';

        await client.query(
          `INSERT INTO employees (
             user_id, employee_code, first_name, last_name, work_email, phone,
             department_id, designation, employment_type, joining_date, employment_status, is_archived
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, $8, 'Full-time', CURRENT_DATE - INTERVAL '180 days', 'Active', false
           )
           ON CONFLICT (employee_code) DO UPDATE 
           SET user_id = EXCLUDED.user_id, work_email = EXCLUDED.work_email, department_id = EXCLUDED.department_id,
               designation = EXCLUDED.designation, employment_status = 'Active', is_archived = false`,
          [userId, acc.code, firstName, lastName, acc.email.toLowerCase(), acc.phone, deptId, acc.role]
        );
      }
    }

    // 4. Seed sample engineering project with drawings and tasks for Designer and Worker
    const designerId = userMap['designer@trivector.demo'];
    const workerId = userMap['worker@trivector.demo'];
    const engMgrId = userMap['siddharth.j@trivector.demo'];

    // Get a customer
    const custRes = await client.query(`SELECT id FROM customers LIMIT 1`);
    const custId = custRes.rows[0]?.id;

    if (custId && designerId && workerId) {
      const projRes = await client.query(`
        INSERT INTO projects (project_no, name, customer_id, manager_id, status, progress_pct, start_date, target_date, description)
        VALUES ('PRJ-2026-DES01', 'Multi-Axis Robotic Welding Automation Cell', $1, $2, 'In Progress', 45, CURRENT_DATE - 30, CURRENT_DATE + 60, 'Complete robotic turnkey cell with PLC & servo integration.')
        ON CONFLICT (project_no) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
      `, [custId, engMgrId]);
      const projId = projRes.rows[0].id;

      // Seed Project Documents / Drawings for Designer
      await client.query(`
        INSERT INTO project_documents (project_id, title, doc_type, file_url, file_size, revision, status, uploaded_by)
        VALUES 
          ($1, 'Electrical Schematic & Power Distribution Diagram', 'Electrical CAD', '/drawings/PRJ-2026-DES01-DWG-E01.dwg', 4820000, 'R2', 'Approved', $2),
          ($1, 'Control Panel Layout & GA Assembly Drawing', 'GA Drawing', '/drawings/PRJ-2026-DES01-DWG-M02.dwg', 3150000, 'R1', 'Submitted', $2),
          ($1, 'PLC & Servo I/O Interconnect Wiring Schedule', 'Wiring Diagram', '/drawings/PRJ-2026-DES01-SCH-IO.pdf', 1240000, 'R0', 'Draft', $2)
        ON CONFLICT DO NOTHING
      `, [projId, designerId]);

      // Seed Tasks for Worker
      const task1 = await client.query(`
        INSERT INTO project_tasks (project_id, title, description, assigned_to, due_date, priority, status, progress_percent, checklist)
        VALUES (
          $1, 
          'Control Panel Enclosure Backplate Component Mounting & DIN Rails',
          'Mount 24V DC power supplies, ABB contactors, circuit breakers and PLC rack according to GA drawing R1.',
          $2, CURRENT_DATE + 5, 'High', 'In Progress', 65,
          '[{"item": "Inspect enclosure IP55 seals", "done": true}, {"item": "Mount DIN rails with torque specs", "done": true}, {"item": "Fit trunking ducts and cable entry glands", "done": true}, {"item": "Install PLC rack and 24V DC PSU", "done": false}]'::jsonb
        ) RETURNING id
      `, [projId, workerId]);

      const task2 = await client.query(`
        INSERT INTO project_tasks (project_id, title, description, assigned_to, due_date, priority, status, progress_percent, checklist)
        VALUES (
          $1, 
          'Servo Drive & Safety Circuit Point-to-Point Ferrule Wiring',
          'Wire 3-axis servo drive power and resolver feedback cables with heat-shrink identification ferrules.',
          $2, CURRENT_DATE + 10, 'Critical', 'To Do', 0,
          '[{"item": "Verify wire gauge per electrical drawing R2", "done": false}, {"item": "Crimp bootlace ferrules", "done": false}, {"item": "Test emergency stop dual-channel safety relays", "done": false}]'::jsonb
        ) RETURNING id
      `, [projId, workerId]);

      // Seed Material Request for Worker
      await client.query(`
        INSERT INTO material_requests (request_no, project_id, task_id, requested_by, item_description, quantity, unit, status, urgency, notes)
        VALUES 
          ('MAT-2026-001', $1, $2, $3, 'DIN-Rail 2.5mm Push-in Terminal Blocks (Grey & Blue)', 50, 'Nos', 'Approved', 'Normal', 'Required for PLC digital I/O termination rack.'),
          ('MAT-2026-002', $1, $2, $3, 'Shielded Twisted Pair Feedback Cable 4x0.5mm²', 25, 'Meters', 'Pending', 'High', 'For Servo Motor resolver connection.')
        ON CONFLICT (request_no) DO NOTHING
      `, [projId, task1.rows[0]?.id, workerId]);
    }

    await client.query('COMMIT');
    console.log('✅ All 17 enterprise roles and dedicated test accounts successfully seeded.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Failed to seed roles & accounts:', err);
    throw err;
  } finally {
    client.release();
  }
}

// CLI runner
if (process.argv[1]?.includes('seedAllRoles.js')) {
  seedAllRolesAndAccounts().then(() => process.exit(0)).catch(() => process.exit(1));
}
