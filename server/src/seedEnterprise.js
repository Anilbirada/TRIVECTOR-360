import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool, query } from './db.js';

export async function runEnterpriseSeed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Seed 15 Enterprise Roles
    const rolesData = [
      { name: 'Super Admin', description: 'Full platform administrative access', permissions: ['*'] },
      { name: 'Admin', description: 'Enterprise administrative privileges', permissions: ['crm.*', 'sales.*', 'inventory.*', 'procurement.*', 'engineering.*', 'fulfilment.*', 'finance.*', 'service.*', 'hr.*', 'ai.*', 'reports.*'] },
      { name: 'Sales Manager', description: 'Sales team lead, quotes approval, pipeline', permissions: ['crm.*', 'sales.*', 'customers.*', 'quotations.*', 'orders.read', 'reports.sales'] },
      { name: 'Sales Executive', description: 'Lead handling, quotation drafting, customer relations', permissions: ['crm.read', 'crm.write', 'customers.read', 'customers.write', 'quotations.create', 'quotations.read'] },
      { name: 'Marketing Manager', description: 'Campaigns, lead generation tracking', permissions: ['crm.read', 'campaigns.*', 'reports.marketing'] },
      { name: 'Engineering Manager', description: 'Engineering projects, BOM signoff, drawing approvals', permissions: ['engineering.*', 'projects.*', 'bom.*', 'quality.*', 'inventory.read'] },
      { name: 'Engineering Employee', description: 'PLC/VFD programming, assembly tasks, drawings', permissions: ['engineering.read', 'projects.tasks', 'bom.read', 'quality.read'] },
      { name: 'Procurement Manager', description: 'Supplier management, purchase orders, requisitions', permissions: ['procurement.*', 'suppliers.*', 'po.*', 'inventory.read'] },
      { name: 'Delivery Manager', description: 'Warehouse operations, dispatch, challans, logistics', permissions: ['fulfilment.*', 'inventory.*', 'delivery.*', 'orders.read'] },
      { name: 'Finance Manager', description: 'Invoices, payments, credit/debit notes, financial reports', permissions: ['finance.*', 'invoices.*', 'payments.*', 'reports.finance'] },
      { name: 'HR Manager', description: 'Employees, attendance, leave approval, payroll overview', permissions: ['hr.*', 'employees.*', 'attendance.*', 'leaves.*'] },
      { name: 'Service Manager', description: 'Service desk, ticket allocation, warranty, AMC management', permissions: ['service.*', 'tickets.*', 'amc.*', 'warranty.*'] },
      { name: 'Service Engineer', description: 'Field service visits, commissioning, maintenance tickets', permissions: ['service.visits', 'tickets.read', 'tickets.update'] },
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

    // 2. Seed Departments
    const depts = [
      'Executive Leadership',
      'Industrial Automation & Engineering',
      'Sales & Business Development',
      'Procurement & Supply Chain',
      'Fulfilment & Logistics',
      'Finance & Corporate Accounts',
      'After-Sales & Field Service',
      'Human Resources'
    ];
    for (const d of depts) {
      await client.query(`INSERT INTO departments (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`, [d]);
    }

    // 3. Seed Users
    const defaultPasswordHash = await bcrypt.hash('Tri@360Admin!', 12);
    const customerPasswordHash = await bcrypt.hash('Customer@360!', 12);
    const adminTrivectorHash = await bcrypt.hash('Admin@123', 10);
    const customer123Hash = await bcrypt.hash('Customer@123', 10);
    const demo360Hash = await bcrypt.hash('Demo@360!', 10);

    const usersData = [
      { name: 'System Administrator', email: 'admin@trivector.com', role: 'Super Admin', dept: 'Executive Management', phone: '+91 98450 00000', hash: adminTrivectorHash },
      { name: 'System Administrator', email: 'admin@trivector360.local', role: 'Super Admin', dept: 'Executive Leadership', phone: '+91 98450 00001', hash: defaultPasswordHash },
      { name: 'Jamshedji Mistry', email: 'purchasing@tataadvanced.com', role: 'Customer', dept: 'Client Partner', phone: '+91 98450 99998', hash: customer123Hash },
      { name: 'Rajesh Kumar', email: 'rajesh.k@apexauto.demo', role: 'Customer', dept: 'Client Partner', phone: '+91 98450 99999', hash: demo360Hash },
      { name: 'Amit Deshpande', email: 'amit.d@trivector.demo', role: 'Sales Manager', dept: 'Sales & Business Development', phone: '+91 98450 00008', hash: demo360Hash },
      { name: 'Ramesh Hegde', email: 'ramesh.sales@trivector360.local', role: 'Sales Manager', dept: 'Sales & Business Development', phone: '+91 98450 00002', hash: defaultPasswordHash },
      { name: 'Pooja Sharma', email: 'pooja.engg@trivector360.local', role: 'Engineering Manager', dept: 'Industrial Automation & Engineering', phone: '+91 98450 00003', hash: defaultPasswordHash },
      { name: 'Karthik Rao', email: 'karthik.procure@trivector360.local', role: 'Procurement Manager', dept: 'Procurement & Supply Chain', phone: '+91 98450 00004', hash: defaultPasswordHash },
      { name: 'Ananya Deshmukh', email: 'ananya.finance@trivector360.local', role: 'Finance Manager', dept: 'Finance & Corporate Accounts', phone: '+91 98450 00005', hash: defaultPasswordHash },
      { name: 'Vikram Joshi', email: 'vikram.service@trivector360.local', role: 'Service Manager', dept: 'After-Sales & Field Service', phone: '+91 98450 00006', hash: defaultPasswordHash },
      { name: 'Siddharth Nair', email: 'siddharth.field@trivector360.local', role: 'Service Engineer', dept: 'After-Sales & Field Service', phone: '+91 98450 00007', hash: defaultPasswordHash },
      { name: 'Apex Customer Portal', email: 'customer@apexauto.local', role: 'Customer', dept: 'Client Partner', phone: '+91 98450 99999', hash: customerPasswordHash },
    ];

    const userMap = {};
    for (const u of usersData) {
      const res = await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, phone, active)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role_id = EXCLUDED.role_id
         RETURNING id, email`,
        [u.name, u.email, u.hash, roleMap[u.role], u.dept, u.phone]
      );
      userMap[res.rows[0].email] = res.rows[0].id;
    }

    // 4. Seed Warehouses
    const whData = [
      { code: 'WH-BLR-01', name: 'Bangalore Central Automation Depot', address: 'Plot 42, Peenya Industrial Area, Phase II, Bangalore - 560058', state_code: '29' },
      { code: 'WH-PUN-01', name: 'Pune Regional Logistics Centre', address: 'Sector 10, Bhosari MIDC, Pune - 411026', state_code: '27' },
      { code: 'WH-CHE-01', name: 'Chennai Assembly & Staging Hub', address: 'Ambattur Industrial Estate, Chennai - 600058', state_code: '33' }
    ];
    const whMap = {};
    for (const w of whData) {
      const res = await client.query(
        `INSERT INTO warehouses (code, name, address, state_code) 
         VALUES ($1, $2, $3, $4) 
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name 
         RETURNING id, code`,
        [w.code, w.name, w.address, w.state_code]
      );
      whMap[res.rows[0].code] = res.rows[0].id;
    }

    // 5. Seed Suppliers
    const suppliersData = [
      { code: 'SUP-001', name: 'Siemens Industrial Automation Ltd', contact: 'Deepak Patel', email: 'orders@siemens-dist.in', phone: '+91 22 3967 7000', gstin: '27AAACS1234F1Z1', state: '27', address: 'Worli, Mumbai, Maharashtra' },
      { code: 'SUP-002', name: 'Schneider Electric India Pvt Ltd', contact: 'Rahul Verma', email: 'supply@schneider.in', phone: '+91 80 4111 8000', gstin: '29AAECS5678G1Z2', state: '29', address: 'Whitefield, Bangalore, Karnataka' },
      { code: 'SUP-003', name: 'Delta Electronics India', contact: 'Manoj Kumar', email: 'sales@deltaww.in', phone: '+91 12 4487 4900', gstin: '06AAACD9012H1Z3', state: '06', address: 'Gurugram, Haryana' },
      { code: 'SUP-004', name: 'ABB India Limited', contact: 'Sunil Rao', email: 'automation.sales@in.abb.com', phone: '+91 80 2294 9150', gstin: '29AAACA1122K1Z9', state: '29', address: 'Peenya, Bangalore, Karnataka' }
    ];
    const suppMap = {};
    for (const s of suppliersData) {
      const res = await client.query(
        `INSERT INTO suppliers (supplier_code, name, contact_name, email, phone, gstin, state_code, address)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (supplier_code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, supplier_code`,
        [s.code, s.name, s.contact, s.email, s.phone, s.gstin, s.state, s.address]
      );
      suppMap[res.rows[0].supplier_code] = res.rows[0].id;
    }

    // 6. Link Customer to Customer User
    const custRes = await client.query(`SELECT id, company_name FROM customers WHERE company_name ILIKE '%Apex%' LIMIT 1`);
    if (custRes.rows.length) {
      await client.query(`UPDATE customers SET user_id = $1, pan = 'AAACA1234D', state_code = '29', credit_limit = 1500000 WHERE id = $2`, [userMap['customer@apexauto.local'], custRes.rows[0].id]);
    }

    // 7. Seed Warehouse stock for existing products
    const prods = (await client.query(`SELECT id, stock_qty, selling_price, purchase_price FROM products`)).rows;
    for (const p of prods) {
      // Bangalore main warehouse gets 70%, Pune gets 30%
      const qBlr = Math.floor(Number(p.stock_qty) * 0.7);
      const qPun = Number(p.stock_qty) - qBlr;
      await client.query(
        `INSERT INTO warehouse_stock (warehouse_id, product_id, stock_qty, reserved_qty)
         VALUES ($1, $2, $3, 0)
         ON CONFLICT (warehouse_id, product_id) DO UPDATE SET stock_qty = EXCLUDED.stock_qty`,
        [whMap['WH-BLR-01'], p.id, qBlr]
      );
      await client.query(
        `INSERT INTO warehouse_stock (warehouse_id, product_id, stock_qty, reserved_qty)
         VALUES ($1, $2, $3, 0)
         ON CONFLICT (warehouse_id, product_id) DO UPDATE SET stock_qty = EXCLUDED.stock_qty`,
        [whMap['WH-PUN-01'], p.id, qPun]
      );
    }

    // 8. Seed AI Industrial Knowledge Base Documents
    const docs = [
      {
        title: 'Trivector VFD-A500 Series User & Commissioning Manual',
        category: 'Manual',
        filename: 'VFD-A500-Manual-Rev3.pdf',
        content: `Trivector VFD-A500 High-Performance Variable Frequency Drive.
Input Voltage: 380-480V 3-Phase AC ±10%, 50/60Hz.
Output Frequency: 0.1Hz to 599Hz. Control Mode: Sensorless Vector Control (SVC), V/F Control, Closed Loop FOC.
Overload Capacity: 150% for 60 seconds (Heavy Duty), 120% for 60 seconds (Normal Duty).
Protection Features: Overcurrent (OC), Overvoltage (OV), Undervoltage (UV), Inverter Overheat (OH), Motor Overload (OL1).
Wiring: Terminals R/L1, S/L2, T/L3 for 3-phase line input. Terminals U/T1, V/T2, W/T3 for 3-phase AC motor output.
Braking resistor connection: Terminals P(+) and B. Maximum cable length without line reactor: 50 meters.
Communication: Modbus RTU onboard RS-485 via RJ45 port. Baud rates supported: 9600, 19200, 38400 bps. 8 data bits, 1 stop bit, even parity default.
Parameter P0-02 selects command source: 0=Keypad, 1=Terminal run/stop (DI1-DI6), 2=Communication (Modbus).
Parameter P0-03 selects frequency reference: 0=Keypad potentiometer, 1=Analog AI1 (0-10V), 2=Analog AI2 (4-20mA), 3=Modbus write.`
      },
      {
        title: 'Industrial PLC Modbus TCP & Fieldbus Communication Protocol',
        category: 'Technical Specification',
        filename: 'PLC-Modbus-TCP-Guide.pdf',
        content: `Trivector PLC Controller Communication Architecture.
Standard Protocols: Modbus TCP (Port 502), Modbus RTU (RS-485), EtherNet/IP, PROFINET IO (via gateway).
Memory Mapping:
- Discrete Inputs: %IX0.0 - %IX31.7 (Modbus 1xxxx)
- Discrete Outputs / Coils: %QX0.0 - %QX31.7 (Modbus 0xxxx)
- Input Registers: %IW0 - %IW128 (Modbus 3xxxx)
- Holding Registers: %MW0 - %MW1024 (Modbus 4xxxx)
IP Configuration: Default Static IP 192.168.1.200, Subnet Mask 255.255.255.0, Gateway 192.168.1.1.
To link Trivector VFD with Trivector PLC:
1. Connect Ethernet cable from PLC Port 1 to managed industrial switch.
2. Poll VFD Modbus register 42001 for Running Status (Bit 0: Running, Bit 1: Forward/Reverse, Bit 3: Fault).
3. Write Target Frequency to Holding Register 42002 in 0.01 Hz units (e.g. 5000 = 50.00 Hz).`
      },
      {
        title: 'AC Servo Drive Tuning, Alarm Codes & Troubleshooting SOP',
        category: 'Troubleshooting Guide',
        filename: 'Servo-Tuning-Troubleshooting-SOP.pdf',
        content: `Trivector Motion Series AC Servo System Troubleshooting Standard Operating Procedure.
Common Alarm Codes:
- AL-01 Overcurrent: Inspect motor phase wiring U/V/W for short circuit, verify ground isolation, check encoder cable shielding.
- AL-02 Overvoltage: Deceleration time is too aggressive. Increase parameter Pr-12 Decel Time or install external dynamic brake resistor.
- AL-06 Position Deviation Excess: Load inertia ratio too high, mechanical jamming in ball screw or rack & pinion, encoder slip.
- AL-09 Encoder Error: Check optical encoder 17-bit / 23-bit serial cable connection, verify pinout: Pin 1 5V, Pin 2 GND, Pin 3 Data+, Pin 4 Data-.
Inertia Ratio Auto-Tuning:
Set Parameter Pr-20 to Mode 1 (Real-time auto-tuning). Command 3 forward and reverse cycles at 500 RPM. Observe estimated load ratio on display.`
      },
      {
        title: 'Control Panel Manufacturing & Testing Quality Checklist SOP',
        category: 'Quality SOP',
        filename: 'Control-Panel-Testing-SOP-QMS.pdf',
        content: `Standard Operating Procedure: Industrial Control Panel & MCC Quality Inspection.
1. Visual & Mechanical Inspection:
- Verify panel sheet metal gauge (minimum 2.0mm CRCA sheet for industrial MCC panels).
- Check powder coating thickness: 70 to 90 microns, RAL 7035 finish.
- Verify door gasket IP54/IP55 sealing, door grounding copper braid.
2. Wiring & Electrical Safety:
- Phase identification: Red, Yellow, Blue for AC phases; Black for Neutral; Green/Yellow for Earth.
- Wire ferruling matching the approved engineering schematic at both ends.
- High Voltage Dielectric Insulation Test: Apply 2.5 kV AC for 1 minute between power busbars and earth. Leakage current must remain < 5mA.
- Insulation Resistance (Megger Test): 500V DC Megger between phases and earth. Must be > 10 Megaohms.
3. Functional Testing:
- Energize 24V DC control circuit first. Verify emergency stop circuit drops main contactor.
- Test PLC I/O loop: Inject 4-20mA to analog inputs, observe HMI display accuracy.`
      }
    ];

    for (const d of docs) {
      const res = await client.query(
        `INSERT INTO ai_documents (title, category, filename, content_text, chunk_count, uploaded_by)
         VALUES ($1, $2, $3, $4, 2, $5)
         RETURNING id`,
        [d.title, d.category, d.filename, d.content, userMap['admin@trivector360.local']]
      );
      const docId = res.rows[0].id;
      // split into 2 chunks
      const half = Math.floor(d.content.length / 2);
      await client.query(
        `INSERT INTO ai_document_chunks (document_id, chunk_index, chunk_text)
         VALUES ($1, 0, $2), ($1, 1, $3)`,
        [docId, d.content.substring(0, half), d.content.substring(half)]
      );
    }

    // 9. Seed Sample Engineering Project with BOM
    const custId = custRes.rows[0]?.id;
    if (custId) {
      const prj = await client.query(
        `INSERT INTO projects (project_no, name, customer_id, manager_id, project_type, status, progress_pct, start_date, target_date, description)
         VALUES ($1, $2, $3, $4, 'Robotics & Control Panel Integration', 'Assembly', 65, CURRENT_DATE - 20, CURRENT_DATE + 30, 'Design, manufacturing and PLC/SCADA programming of 4-Axis robotic palletizing cell with integrated servo drive motion.')
         ON CONFLICT (project_no) DO NOTHING
         RETURNING id`,
        ['PRJ-2026-001', 'Automated Robotic Palletizer Cell', custId, userMap['pooja.engg@trivector360.local']]
      );

      if (prj.rows.length) {
        const prjId = prj.rows[0].id;
        // BOM
        const bom = await client.query(
          `INSERT INTO project_boms (project_id, bom_no, title, revision, status, estimated_cost)
           VALUES ($1, 'BOM-2026-001', 'Master BOM for Palletizing Control System', 'R1', 'Approved', 320000)
           ON CONFLICT (bom_no) DO NOTHING
           RETURNING id`,
          [prjId]
        );
        if (bom.rows.length) {
          const bomId = bom.rows[0].id;
          await client.query(
            `INSERT INTO bom_items (bom_id, item_code, description, quantity, unit, estimated_rate, line_total)
             VALUES 
             ($1, 'ELEC-PNL-01', 'CRCA Powder Coated Floor Standing Enclosure 2000x800x600', 1, 'Nos', 45000, 45000),
             ($1, 'PLC-CPU-01', 'Trivector Modular PLC CPU 32 I/O with Ethernet', 1, 'Nos', 75000, 75000),
             ($1, 'SRV-DRV-02', 'AC Servo Drive 2.0 kW with 23-bit absolute encoder', 2, 'Sets', 85000, 170000),
             ($1, 'HMI-CAP-10', '10.1 inch Industrial Touch Screen HMI', 1, 'Nos', 30000, 30000)`,
            [bomId]
          );
        }

        // Milestones
        await client.query(
          `INSERT INTO project_milestones (project_id, title, target_date, status, progress_pct, description)
           VALUES
           ($1, 'Engineering Schematics & GA Drawings', CURRENT_DATE - 15, 'Completed', 100, 'Customer approved electrical wiring diagram'),
           ($1, 'Panel Fabrication & Component Assembly', CURRENT_DATE - 5, 'Completed', 100, 'Control panel wired and tagged'),
           ($1, 'PLC & HMI Programming', CURRENT_DATE + 10, 'In Progress', 70, 'Ladder logic and motion control sequencing'),
           ($1, 'FAT (Factory Acceptance Testing)', CURRENT_DATE + 20, 'Pending', 0, 'Internal quality and safety checklist')`,
          [prjId]
        );
      }

      // Seed Service Ticket & AMC Contract
      const amc = await client.query(
        `INSERT INTO amc_contracts (contract_no, customer_id, title, contract_type, start_date, end_date, contract_value, visits_per_year, visits_completed, status)
         VALUES ($1, $2, 'Comprehensive Industrial Automation AMC', 'Comprehensive AMC', CURRENT_DATE - 60, CURRENT_DATE + 305, 185000, 4, 1, 'Active')
         ON CONFLICT (contract_no) DO NOTHING
         RETURNING id`,
        ['AMC-2026-018', custId]
      );

      await client.query(
        `INSERT INTO service_tickets (ticket_no, customer_id, contract_id, equipment_name, serial_no, priority, category, issue_description, status, assigned_engineer_id, sla_due_date)
         VALUES ($1, $2, $3, 'VFD Line 2 Conveyor Drive', 'SN-VFD-2026-9812', 'High', 'Breakdown', 'Motor trips with AL-01 overcurrent alarm during acceleration under full conveyor load.', 'In Progress', $4, now() + interval '8 hours')
         ON CONFLICT (ticket_no) DO NOTHING`,
        ['TCK-2026-042', custId, amc.rows[0]?.id || null, userMap['siddharth.field@trivector360.local']]
      );
    }

    await client.query('COMMIT');
    console.log('Enterprise seed complete successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Enterprise seed error:', err);
    throw err;
  } finally {
    client.release();
  }
}

if (process.argv[1]?.endsWith('seedEnterprise.js')) {
  runEnterpriseSeed().then(() => process.exit(0)).catch(() => process.exit(1));
}
