import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

export async function runDemoSeed() {
  if (process.env.APP_ENV === 'production' && process.env.ENABLE_DEMO_DATA !== 'true') {
    console.error('⛔ Demo seeding blocked: Running in production without ENABLE_DEMO_DATA=true');
    return;
  }

  console.log('🌱 Starting Trivector 360 Industrial Demo Data Seeder...');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Fetch Key Roles & Admin User
    const superAdminRoleRes = await client.query(`SELECT id FROM roles WHERE name = 'Super Admin' LIMIT 1`);
    const superAdminRoleId = superAdminRoleRes.rows[0]?.id;

    const customerRoleRes = await client.query(`SELECT id FROM roles WHERE name = 'Customer' LIMIT 1`);
    const customerRoleId = customerRoleRes.rows[0]?.id;

    const salesRoleRes = await client.query(`SELECT id FROM roles WHERE name = 'Sales Executive' OR name = 'Sales Manager' LIMIT 1`);
    const salesRoleId = salesRoleRes.rows[0]?.id || customerRoleId;

    const engRoleRes = await client.query(`SELECT id FROM roles WHERE name = 'Engineering Employee' OR name = 'Engineering Manager' LIMIT 1`);
    const engRoleId = engRoleRes.rows[0]?.id || customerRoleId;

    const adminHash = await bcrypt.hash('Admin@123', 10);
    const localAdminHash = await bcrypt.hash('Tri@360Admin!', 10);
    const testCustHash = await bcrypt.hash('Customer@360!', 10);
    const customerHash = await bcrypt.hash('Customer@123', 10);
    const demoPasswordHash = await bcrypt.hash('Demo@360!', 10);

    // Upsert Super Admin accounts
    let superAdminRes = await client.query(`SELECT id FROM users WHERE lower(email) = 'admin@trivector.com' LIMIT 1`);
    let adminId;
    if (superAdminRes.rows.length) {
      adminId = superAdminRes.rows[0].id;
      await client.query(`UPDATE users SET password_hash = $1, role_id = $2, active = true WHERE id = $3`, [adminHash, superAdminRoleId, adminId]);
    } else {
      const insAdmin = await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, active)
         VALUES ('System Administrator', 'admin@trivector.com', $1, $2, 'Executive Management', true)
         RETURNING id`,
        [adminHash, superAdminRoleId]
      );
      adminId = insAdmin.rows[0].id;
    }

    // Ensure admin@trivector360.local has Tri@360Admin! for test suite
    const localAdminRes = await client.query(`SELECT id FROM users WHERE lower(email) = 'admin@trivector360.local' LIMIT 1`);
    if (localAdminRes.rows.length) {
      await client.query(`UPDATE users SET password_hash = $1, role_id = $2, active = true WHERE id = $3`, [localAdminHash, superAdminRoleId, localAdminRes.rows[0].id]);
    } else {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, active)
         VALUES ('System Administrator', 'admin@trivector360.local', $1, $2, 'Executive Management', true)`,
        [localAdminHash, superAdminRoleId]
      );
    }

    // Ensure customer@apexauto.local exists for test suite
    const testCustRes = await client.query(`SELECT id FROM users WHERE lower(email) = 'customer@apexauto.local' LIMIT 1`);
    if (testCustRes.rows.length) {
      await client.query(`UPDATE users SET password_hash = $1, role_id = $2, active = true WHERE id = $3`, [testCustHash, customerRoleId, testCustRes.rows[0].id]);
    } else {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, active)
         VALUES ('Apex Auto Client', 'customer@apexauto.local', $1, $2, 'Procurement', true)`,
        [testCustHash, customerRoleId]
      );
    }

    // Upsert VP Sales demo account
    const vpSalesRes = await client.query(`SELECT id FROM users WHERE lower(email) = 'amit.d@trivector.demo' LIMIT 1`);
    if (vpSalesRes.rows.length) {
      await client.query(`UPDATE users SET password_hash = $1, role_id = $2, active = true WHERE id = $3`, [demoPasswordHash, salesRoleId, vpSalesRes.rows[0].id]);
    } else {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role_id, department, active)
         VALUES ('Amit Deshmukh', 'amit.d@trivector.demo', $1, $2, 'Industrial Sales', true)`,
        [demoPasswordHash, salesRoleId]
      );
    }

    // 2. Seed 30 Industrial Automation Customers
    console.log('  → Seeding 30 Industrial Customer Companies...');
    const customerNames = [
      ['Apex Industrial Systems Pvt Ltd', 'Rajesh Kulkarni', 'rajesh.k@apexauto.demo', '+91 98201 11221', '27AABCU9603R1ZM', 'Bhosari MIDC, Pune, Maharashtra 411026', 'Automotive Assembly'],
      ['Nova Robotics Technologies', 'Vikramaditya Rao', 'v.rao@novarobotics.demo', '+91 98450 33442', '29AABCN4412Q1ZL', 'Whitefield Industrial Area, Bangalore 560066', 'Robotic Automation'],
      ['Vertex Automation Works', 'Siddharth Deshmukh', 'siddharth@vertexauto.demo', '+91 97654 55663', '27AAECV1109P1ZK', 'Chakan Industrial Phase 2, Pune 410501', 'Special Purpose Machines'],
      ['BlueCore Engineering Ltd', 'Anita Narayanan', 'anita.n@bluecore.demo', '+91 94440 77884', '33AABCB8819M1ZJ', 'Ambattur Industrial Estate, Chennai 600058', 'Power & Electrical'],
      ['Prime Motion Controls', 'Manoj Soni', 'manoj@primemotion.demo', '+91 98250 99005', '24AAACP5520K1ZI', 'GIDC Vatva, Ahmedabad, Gujarat 382445', 'Motion Control Systems'],
      ['NextWave Manufacturing Corp', 'Sunil Gavaskar Iyer', 'sunil@nextwavemfg.demo', '+91 99001 22336', '29AADCN7731J1ZH', 'Peenya Industrial Area Stage 1, Bangalore 560058', 'Precision Machining'],
      ['Orion Electrical Solutions', 'Preeti Bhonsle', 'preeti@orionelec.demo', '+91 98190 44557', '27AAECO3390H1ZG', 'Rabale MIDC, Navi Mumbai 400701', 'Switchgear & MCC Panels'],
      ['Titanium Heavy Automations', 'Harish Chandra', 'harish@titaniumauto.demo', '+91 94220 66778', '27AABCT2201G1ZF', 'Waluj MIDC, Aurangabad 431136', 'Heavy Fabrication'],
      ['Kalyani Precision Drives', 'Santosh Pawar', 'santosh@kalyaniprec.demo', '+91 98223 88999', '27AAACK1104F1ZE', 'Hadapsar Industrial Estate, Pune 411013', 'CNC Machine Tools'],
      ['Schneider Drives & Motion Labs', 'Abhishek Sengupta', 'abhishek@driveslab.demo', '+91 98300 00110', '19AABCS9982E1ZD', 'Salt Lake Sector V, Kolkata 700091', 'Process Automation'],
      ['Bharat Precision Gears Ltd', 'Rameshwar Patel', 'ramesh@bharatgear.demo', '+91 98240 22331', '24AAACB3391D1ZC', 'Makarpura GIDC, Vadodara 390010', 'Industrial Gearboxes'],
      ['Indo-German Robotic Welds', 'Klaus D. Sharma', 'klaus@indogerman.demo', '+91 98801 44552', '29AABCI5544C1ZB', 'Bommasandra Industrial Area, Bangalore 560099', 'Welding Automation'],
      ['Precision Conveyors & Packaging', 'Ganesh Moorthy', 'ganesh@conveyorpack.demo', '+91 94431 66773', '33AABCP7788B1ZA', 'Coimbatore SIDCO Phase 1 641021', 'Packaging Systems'],
      ['Dynamic Servo Solutions', 'Sachin Tendulkar Joshi', 'sachin@dynamicservo.demo', '+91 98205 88994', '27AABCD9911A1Z9', 'Thane Belapur Road, Navi Mumbai 400705', 'High-Speed Packaging'],
      ['ElectroDrive Automation Hub', 'Naveen Reddy', 'naveen@electrodrive.demo', '+91 98490 00115', '36AABCE2233L1Z8', 'Sanathnagar IE, Hyderabad 500018', 'Textile Machinery'],
      ['Matrix Motion & Robotics', 'Arun Swaminathan', 'arun@matrixmotion.demo', '+91 98840 22336', '33AABCM4455K1Z7', 'Sriperumbudur SIPCOT, Tamil Nadu 602105', 'Automotive Robotics'],
      ['Pinnacle Control Systems', 'Deepak Verma', 'deepak@pinnaclectrl.demo', '+91 98110 44557', '07AABCP6677J1Z6', 'Okhla Industrial Area Phase 3, Delhi 110020', 'SCADA & Building Mgmt'],
      ['Universal Panel Builders', 'Bipin Gandhi', 'bipin@universalpanel.demo', '+91 98251 66778', '24AABCU8899H1Z5', 'Odhav Industrial Estate, Ahmedabad 382415', 'LT/HT Control Panels'],
      ['Zenith Industrial Motion', 'Kiran Kumar', 'kiran@zenithmotion.demo', '+91 99450 88999', '29AABCZ1122G1Z4', 'Dabaspet Industrial Area, Tumkur Road 562111', 'Servo Gantry Cranes'],
      ['Southern Automation Works', 'Murugan Pillai', 'murugan@southernauto.demo', '+91 94441 00110', '33AABCS3344F1Z3', 'Ranipet SIPCOT Phase 2 632403', 'Leather & Chemical SPM'],
      ['Tata Advanced Systems OEM', 'Jamshedji Mistry', 'purchasing@tataadvanced.com', '+91 98200 12345', '27AAACT0001A1Z1', 'Pimpri Industrial Zone, Pune 411018', 'Aerospace Automation'],
      ['Mahindra Auto Component Plant', 'Anand K. Shinde', 'anand.s@mahindra-demo.local', '+91 98220 23456', '27AAACM1234B1Z2', 'Kandivali West Industrial Estate, Mumbai 400067', 'Automobile Assembly'],
      ['Kirloskar Power Systems', 'Pradeep Kirloskar', 'pradeep@kirloskar-demo.local', '+91 98230 34567', '27AAACK5678C1Z3', 'Kirloskarvadi, Sangli, Maharashtra 416308', 'Pump & Motor Automation'],
      ['Godrej Automation & Storage', 'Ratan Godrej', 'ratan.g@godrej-demo.local', '+91 98190 45678', '27AAACG9012D1Z4', 'Vikhroli East, Mumbai 400079', 'Warehouse AS/RS Systems'],
      ['Bajaj Auto Robotics Division', 'Rahul Bajaj Rao', 'rahul.b@bajaj-demo.local', '+91 98210 56789', '27AAACB3456E1Z5', 'Akurdi, Pune, Maharashtra 411035', 'Two-Wheeler Assembly'],
      ['Larsen & Toubro Heavy Controls', 'Suresh Kumar Menon', 'suresh.m@lnt-demo.local', '+91 98200 67890', '27AAACL7890F1Z6', 'Powai Works, Mumbai 400072', 'Defense Automation'],
      ['Thermax Energy Automation', 'Meher Pudumjee', 'meher@thermax-demo.local', '+91 98220 78901', '27AAACT2345G1Z7', 'Chinchwad, Pune 411019', 'Boiler SCADA Controls'],
      ['Suzlon Wind Automation Cell', 'Tulsi Tanti Jr', 'tulsi@suzlon-demo.local', '+91 98230 89012', '27AAACS6789H1Z8', 'Hadapsar One Earth Campus, Pune 411028', 'Renewable Energy'],
      ['Cummins Emission Control Works', 'Ashwath Ram', 'ashwath@cummins-demo.local', '+91 98220 90123', '27AAACC0123I1Z9', 'Kothrud, Pune 411038', 'Engine Test Benches'],
      ['Bharat Forge Robotic Forging', 'Baba Kalyani Team', 'kalyani.team@bforge-demo.local', '+91 98230 01234', '27AAACB4567J1Z0', 'Mundhwa, Pune 411036', 'Automated Press Lines']
    ];

    const customerIds = [];
    for (const [name, contact, email, phone, gstin, addr, ind] of customerNames) {
      let userId = null;
      const targetHash = email.toLowerCase() === 'purchasing@tataadvanced.com' ? customerHash : demoPasswordHash;
      const uRes = await client.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [email]);
      if (uRes.rows.length) {
        userId = uRes.rows[0].id;
        await client.query(`UPDATE users SET password_hash = $1, role_id = $2, active = true WHERE id = $3`, [targetHash, customerRoleId, userId]);
      } else {
        const insU = await client.query(
          `INSERT INTO users (name, email, password_hash, role_id, department, phone, active)
           VALUES ($1, $2, $3, $4, 'Client Procurement', $5, true)
           RETURNING id`,
          [contact, email.toLowerCase(), targetHash, customerRoleId, phone]
        );
        userId = insU.rows[0].id;
      }

      const cExist = await client.query(`SELECT id FROM customers WHERE lower(email) = lower($1)`, [email]);
      let custId;
      if (cExist.rows.length) {
        custId = cExist.rows[0].id;
        await client.query(
          `UPDATE customers SET company_name = $1, contact_name = $2, phone = $3, gstin = $4, billing_address = $5, shipping_address = $5, industry = $6, user_id = $7 WHERE id = $8`,
          [name, contact, phone, gstin, addr, ind, userId, custId]
        );
      } else {
        const cRes = await client.query(
          `INSERT INTO customers (company_name, contact_name, email, phone, gstin, billing_address, shipping_address, industry, user_id)
           VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
           RETURNING id`,
          [name, contact, email.toLowerCase(), phone, gstin, addr, ind, userId]
        );
        custId = cRes.rows[0].id;
      }
      customerIds.push(custId);
    }

    // 3. Seed 60 Industrial Automation Products across 10 Categories
    console.log('  → Seeding 60 Industrial Automation Products...');
    const productsData = [
      ['DRV-VFD-015', 'Trivector VFD 15kW Heavy Duty 3-Phase 415V', 'VFD / AC Drives', 'Trivector / Danfoss', 'Heavy industrial duty AC drive with Modbus RTU & dual braking chopper', 48500, 36000, 18, 45, 10],
      ['DRV-VFD-022', 'Trivector VFD 22kW Severe Duty IP55 Enclosure', 'VFD / AC Drives', 'Trivector / ABB', 'IP55 water-resistant variable frequency drive for pump and fan automation', 68000, 52000, 18, 30, 8],
      ['DRV-VFD-007', 'Trivector VFD 7.5kW General Purpose IP20', 'VFD / AC Drives', 'Trivector / Schneider', 'Compact AC variable speed drive with built-in EMC filter and PID control', 28500, 21000, 18, 80, 15],
      ['DRV-VFD-037', 'Trivector VFD 37kW Extruder Duty Drive', 'VFD / AC Drives', 'Trivector / Yaskawa', 'High starting torque AC drive designed for plastic extruders & heavy mills', 98000, 76000, 18, 20, 5],
      ['DRV-VFD-055', 'Trivector VFD 55kW Industrial Heavy Duty Drive', 'VFD / AC Drives', 'Trivector / Danfoss', 'Severe industrial performance with Safe Torque Off (STO SIL3)', 145000, 115000, 18, 14, 4],
      ['DRV-VFD-075', 'Trivector VFD 75kW Crane & Hoist Vector Drive', 'VFD / AC Drives', 'Trivector / Siemens', 'Closed-loop flux vector drive with mechanical brake control logic', 198000, 158000, 18, 10, 3],
      ['PLC-CPU-032', 'Trivector PLC CPU 32 I/O Ethernet Modbus TCP', 'PLC Controllers', 'Trivector / Delta', 'Compact industrial PLC CPU with 16 DI, 16 DO transistor, Dual Ethernet', 28000, 21000, 18, 65, 12],
      ['PLC-CPU-064', 'Trivector Modular PLC CPU 64 I/O Profinet', 'PLC Controllers', 'Trivector / Siemens', 'High-speed CPU with built-in Webserver, OPC-UA, SD card datalogging', 54000, 42000, 18, 40, 10],
      ['PLC-EXP-16DI', 'PLC Expansion Module 16 Digital Inputs 24VDC', 'PLC Controllers', 'Trivector / Delta', 'Optically isolated 16-channel digital input slice module', 8500, 6200, 18, 120, 25],
      ['PLC-EXP-16DO', 'PLC Expansion Module 16 Transistor Outputs 0.5A', 'PLC Controllers', 'Trivector / Delta', 'Short-circuit protected 16-channel transistor sink/source output module', 9800, 7200, 18, 95, 20],
      ['PLC-EXP-08AI', 'PLC Analog Input Module 8 Channels 4-20mA / 0-10V', 'PLC Controllers', 'Trivector / Siemens', '16-bit high-resolution differential analog input card', 18500, 14000, 18, 55, 12],
      ['PLC-EXP-04AO', 'PLC Analog Output Module 4 Channels 4-20mA', 'PLC Controllers', 'Trivector / Siemens', 'Isolated 16-bit precision voltage/current analog output module', 16500, 12500, 18, 48, 10],
      ['SRV-MTR-075', 'AC Servo Motor 750W 2.39Nm 3000RPM Absolute', 'Servo Motors', 'Trivector / Panasonic', 'Low inertia AC servo motor with 23-bit multi-turn absolute optical encoder', 22500, 17000, 18, 50, 10],
      ['SRV-MTR-150', 'AC Servo Motor 1.5kW 4.77Nm 3000RPM Keyed Shaft', 'Servo Motors', 'Trivector / Panasonic', 'Medium inertia servo motor with holding brake option IP67', 34000, 26000, 18, 38, 8],
      ['SRV-MTR-300', 'AC Servo Motor 3.0kW 9.55Nm 3000RPM Heavy Duty', 'Servo Motors', 'Trivector / Yaskawa', 'High torque industrial servo motor for robotic arms and linear stages', 56000, 43000, 18, 22, 5],
      ['SRV-MTR-500', 'AC Servo Motor 5.0kW 15.9Nm 3000RPM IP67', 'Servo Motors', 'Trivector / Yaskawa', 'Severe industrial servo motor with military-grade IP67 circular connectors', 88000, 69000, 18, 15, 4],
      ['SRV-MTR-040', 'Compact AC Servo Motor 400W 1.27Nm 3000RPM', 'Servo Motors', 'Trivector / Delta', 'Ultra-compact flange servo motor for indexing tables and pick-and-place', 16500, 12500, 18, 60, 12],
      ['SRV-MTR-750', 'High-Torque Servo Motor 7.5kW 23.8Nm 3000RPM', 'Servo Motors', 'Trivector / Mitsubishi', 'High-inertia heavy machine tool feed servo motor with oil seal', 125000, 98000, 18, 8, 2],
      ['SRV-DRV-075', 'Digital AC Servo Drive 750W EtherCAT Motion Bus', 'Servo Drives', 'Trivector / Panasonic', 'EtherCAT CiA402 profile digital servo amplifier with auto-tuning', 24500, 18500, 18, 48, 10],
      ['SRV-DRV-150', 'Digital AC Servo Drive 1.5kW EtherCAT & Pulse/Dir', 'Servo Drives', 'Trivector / Panasonic', 'Universal dual-axis capable digital servo drive with vibration suppression', 36000, 27500, 18, 35, 8],
      ['SRV-DRV-300', 'Industrial AC Servo Drive 3.0kW STO Functional Safety', 'Servo Drives', 'Trivector / Yaskawa', 'Fast 125us control loop servo drive with multi-encoder interface', 58000, 45000, 18, 20, 5],
      ['SRV-DRV-500', 'High Power AC Servo Drive 5.0kW Regenerative Resistor', 'Servo Drives', 'Trivector / Yaskawa', 'Dynamic braking servo amplifier with built-in power line EMC choke', 92000, 72000, 18, 14, 4],
      ['SRV-DRV-040', 'Micro AC Servo Drive 400W Single Phase 230V', 'Servo Drives', 'Trivector / Delta', 'Compact desktop/panel mount digital servo amplifier with notch filters', 18000, 13500, 18, 55, 12],
      ['SRV-DRV-750', 'Heavy Servo Drive 7.5kW Dual Feedback Full Closed Loop', 'Servo Drives', 'Trivector / Mitsubishi', 'Linear glass scale input supported heavy-duty servo amplifier', 132000, 104000, 18, 6, 2],
      ['HMI-TCH-007', 'Industrial HMI 7-Inch TFT Touchscreen 800x480 IP65', 'HMI Panels', 'Trivector / Weintek', '65K colors wide-viewing angle display with dual COM ports & VNC viewer', 18500, 13800, 18, 70, 15],
      ['HMI-TCH-010', 'Industrial HMI 10.1-Inch High-Res Dual Ethernet MQTT', 'HMI Panels', 'Trivector / Weintek', 'Full HD industrial operator panel with IIoT MQTT gateway & OPC UA server', 32000, 24500, 18, 42, 10],
      ['HMI-TCH-015', 'Rugged Industrial HMI 15-Inch Cast Aluminum Bezel', 'HMI Panels', 'Trivector / Siemens', 'Heavy industrial plant floor panel with shatterproof capacitive glass', 68000, 53000, 18, 18, 4],
      ['HMI-TCH-004', 'Compact HMI 4.3-Inch Monochrome/Color Keypad Combo', 'HMI Panels', 'Trivector / Delta', 'Cost-effective OEM machine interface with tactile function keys', 9500, 7200, 18, 90, 20],
      ['HMI-IPC-019', 'Industrial Panel PC 19-Inch Intel Core i5 Windows 11 IoT', 'HMI Panels', 'Trivector / Advantech', 'Fanless stainless-steel IP66 front IPC with 16GB RAM and 512GB SSD', 145000, 115000, 18, 12, 3],
      ['HMI-WEB-012', 'Web HMI Panel 12-Inch HTML5 Node-RED Ready', 'HMI Panels', 'Trivector / Exor', 'Native web-rendered visualization terminal with Chromium kiosk browser', 48000, 37000, 18, 25, 6],
      ['MOT-CTRL-08X', 'Multi-Axis Motion Controller 8-Axis Coordinated EtherCAT', 'Motion Controllers', 'Trivector / Trio', 'High-speed standalone motion controller with G-code and electronic camming', 85000, 66000, 18, 16, 4],
      ['MOT-CTRL-16X', 'Advanced Motion Controller 16-Axis Interpolation STO', 'Motion Controllers', 'Trivector / Trio', '3D circular and helical interpolation controller for CNC machining', 145000, 115000, 18, 10, 3],
      ['MOT-CTRL-04X', 'Compact 4-Axis Pulse/Analog Motion Coordinator', 'Motion Controllers', 'Trivector / Delta', 'Economical packaging machine controller with registration mark inputs', 38000, 29000, 18, 30, 8],
      ['MOT-SYNC-02X', 'Dual Axis Electronic Gear & Flying Shear Controller', 'Motion Controllers', 'Trivector / Trio', 'Dedicated rotary knife and flying shear synchronization controller', 52000, 41000, 18, 20, 5],
      ['MOT-ROBO-06X', 'Delta Robot & SCARA Kinematic Motion Controller', 'Motion Controllers', 'Trivector / Yaskawa', 'Integrated robotic inverse kinematics trajectory planner with conveyor tracking', 115000, 91000, 18, 12, 3],
      ['MOT-PCIE-08A', 'PCIe 8-Axis Industrial PC Motion Card RTEX Bus', 'Motion Controllers', 'Trivector / Panasonic', 'Direct PC-bus integrated motion engine for high-speed inspection machines', 76000, 59000, 18, 15, 4],
      ['SEN-IND-PROX', 'Inductive Proximity Sensor M12 PNP NO Flush 4mm', 'Industrial Sensors', 'Trivector / Omron', 'Stainless steel body IP67 inductive proximity sensor with LED indicator', 1250, 850, 18, 350, 50],
      ['SEN-OPT-FIB', 'Fiber Optic Amplifier Digital Display Dual Threshold', 'Industrial Sensors', 'Trivector / Keyence', 'Ultra-fast 30us response time fiber amplifier with auto-tuning', 6800, 4900, 18, 140, 30],
      ['SEN-LSR-DIST', 'Laser Distance Measurement Sensor 0.1-5m IO-Link', 'Industrial Sensors', 'Trivector / Sick', 'Precision CMOS laser triangulation sensor with analog and digital switching', 24000, 18500, 18, 45, 10],
      ['SEN-PRSS-010', 'Industrial Pressure Transmitter 0-10 Bar 4-20mA 1/4" NPT', 'Industrial Sensors', 'Trivector / Wika', 'Ceramic diaphragm industrial liquid and gas pressure transmitter IP65', 4800, 3500, 18, 85, 20],
      ['SEN-TEMP-PT100', 'RTD Temperature Sensor PT100 3-Wire Stainless Sheath', 'Industrial Sensors', 'Trivector / Radix', 'Class A mineral-insulated PT100 temperature probe with 3m Teflon lead', 2200, 1550, 18, 160, 40],
      ['SEN-ENC-INC', 'Optical Incremental Rotary Encoder 1024 PPR 5-24V Push-Pull', 'Industrial Sensors', 'Trivector / Autonics', 'Solid shaft 50mm diameter optical encoder for speed measurement', 4500, 3200, 18, 90, 20],
      ['ROB-6AX-010', '6-Axis Articulated Industrial Robot 10kg Payload 1440mm', 'Industrial Robots', 'Trivector / Fanuc', 'Floor/wall mount articulated robotic arm with R-30iB controller & teach pendant', 1250000, 980000, 18, 4, 1],
      ['ROB-6AX-025', '6-Axis Heavy Duty Industrial Robot 25kg Payload 1800mm', 'Industrial Robots', 'Trivector / Kuka', 'Foundry-grade IP67 robot for machine tending, palletizing & welding', 1850000, 1480000, 18, 3, 1],
      ['ROB-SCA-005', 'High-Speed SCARA Robot 5kg Payload 600mm Reach', 'Industrial Robots', 'Trivector / Epson', 'Ultra-fast cycle time pick-and-place SCARA robot for electronics assembly', 680000, 540000, 18, 6, 2],
      ['ROB-DLT-003', 'Delta Spider Robot 3kg Payload 1100mm Working Range', 'Industrial Robots', 'Trivector / Omron', 'Parallel link carbon fiber delta robot for high-speed food and pharma sorting', 850000, 680000, 18, 5, 1],
      ['ROB-COB-005', 'Collaborative Robot (Cobot) 5kg Payload ISO 10218-1 Safe', 'Industrial Robots', 'Trivector / Universal Robots', 'Human-collaborative robotic arm with hand-guiding lead-through teaching', 980000, 780000, 18, 6, 2],
      ['ROB-COB-012', 'Heavy Duty Collaborative Robot 12.5kg Payload 1300mm', 'Industrial Robots', 'Trivector / Doosan', 'Direct torque sensor in all 6 joints with collision detection & safety radar', 1450000, 1160000, 18, 4, 1],
      ['PNL-MCC-004', 'Motor Control Center (MCC) Panel 4-Compartment Form 3b', 'Control Panels', 'Trivector Panels', 'Fully wired MCC panel with Schneider ACB, MPCB and intelligent meters', 285000, 215000, 18, 8, 2],
      ['PNL-PLC-VFD', 'Integrated PLC + Dual VFD Automation Control Panel', 'Control Panels', 'Trivector Panels', 'Rittal enclosure IP55 with 10" HMI, air-conditioned cooling & emergency relay', 195000, 148000, 18, 12, 3],
      ['PNL-SRV-004', '4-Axis Servo Motion Control Cabinet with EtherCAT Hub', 'Control Panels', 'Trivector Panels', 'Complete motion rack with regenerative braking module and 24V 40A PSU', 240000, 185000, 18, 9, 2],
      ['PNL-PDB-008', 'Power Distribution Board (PDB) 800A Busbar 415V 50kA', 'Control Panels', 'Trivector Panels', 'Type-tested busbar chamber with Siemens MCCBs and digital multi-function meters', 320000, 248000, 18, 6, 1],
      ['PNL-SOL-001', 'Solar Pumping Variable Frequency Drive Panel IP65 Outdoor', 'Control Panels', 'Trivector Panels', 'Outdoor weatherproof solar VFD panel with dual DC/AC source changover', 88000, 68000, 18, 18, 5],
      ['PNL-MAR-002', 'Marine Grade Stainless Steel SS316 Automation Panel', 'Control Panels', 'Trivector Panels', 'Corrosion-resistant automation cabinet for chemical and coastal plants', 210000, 162000, 18, 7, 2],
      ['ELE-PSU-2410', 'Industrial DIN-Rail Power Supply 24VDC 10A 240W Metal', 'Electrical Components', 'Trivector / Mean Well', 'High efficiency 94% DIN rail power supply with active PFC & overload alarm', 4200, 3100, 18, 220, 50],
      ['ELE-PSU-2420', 'Industrial DIN-Rail Power Supply 24VDC 20A 480W 3-Phase', 'Electrical Components', 'Trivector / Mean Well', 'Heavy industrial power supply with 150% peak load capability', 7800, 5800, 18, 140, 30],
      ['ELE-REL-08CH', 'DIN Rail Relay Interface Board 8-Channel 24VDC Form C', 'Electrical Components', 'Trivector / Phoenix', 'Plug-in industrial relays with varistor transient suppression and socket LEDs', 2400, 1750, 18, 280, 60],
      ['ELE-SWT-ETH', 'Industrial Unmanaged Gigabit Ethernet Switch 8-Port DIN', 'Electrical Components', 'Trivector / Moxa', 'Redundant 12-48VDC power input industrial switch -40 to 75 deg C rated', 9500, 7200, 18, 85, 20],
      ['ELE-MCB-016', 'Miniature Circuit Breaker (MCB) 16A 3-Pole C-Curve 10kA', 'Electrical Components', 'Trivector / Schneider', 'Type-tested DIN-rail MCB for motor and branch circuit protection', 1150, 820, 18, 450, 100],
      ['ELE-EMG-STP', 'Emergency Stop Pushbutton 40mm Mushroom Twist-Release', 'Electrical Components', 'Trivector / Eaton', 'IP66 industrial e-stop with dual positive break NC contacts and yellow shroud', 1650, 1180, 18, 300, 60]
    ];

    const productIds = [];
    for (const [sku, name, cat, brand, desc, sPrice, pPrice, gst, stock, reorder] of productsData) {
      const res = await client.query(
        `INSERT INTO products (sku, name, category, brand, description, unit, selling_price, purchase_price, gst_rate, stock_qty, reorder_level, active)
         VALUES ($1, $2, $3, $4, $5, 'Nos', $6, $7, $8, $9, $10, true)
         ON CONFLICT (sku) DO UPDATE SET stock_qty = EXCLUDED.stock_qty, selling_price = EXCLUDED.selling_price
         RETURNING id`,
        [sku, name, cat, brand, desc, sPrice, pPrice, gst, stock, reorder]
      );
      productIds.push(res.rows[0].id);
    }

    // 4. Seed Warehouses
    console.log('  → Seeding Warehouses & Stock Movements...');
    const whData = [
      ['WH-BLR-01', 'Central Depot Bangalore', 'Peenya Industrial Area Stage 2, Bangalore, Karnataka'],
      ['WH-PUN-01', 'Western Regional Warehouse Pune', 'Chakan MIDC Phase 1, Pune, Maharashtra'],
      ['WH-AHM-01', 'North-West Depot Ahmedabad', 'Vatva GIDC, Ahmedabad, Gujarat']
    ];
    const warehouseIds = [];
    for (const [code, name, addr] of whData) {
      const wRes = await client.query(
        `INSERT INTO warehouses (code, name, address, is_active)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [code, name, addr]
      );
      warehouseIds.push(wRes.rows[0].id);
    }

    // Seed Stock Movements
    for (let i = 0; i < 20; i++) {
      const pid = productIds[i % productIds.length];
      const wid = warehouseIds[i % warehouseIds.length];
      const mvNo = `MV-2026-${String(i + 1).padStart(5, '0')}`;
      await client.query(
        `INSERT INTO stock_movements (movement_no, product_id, warehouse_id, movement_type, quantity, unit_cost, balance_after, reference_type, notes)
         VALUES ($1, $2, $3, 'PURCHASE_RECEIPT', $4, 15000, $4, 'INITIAL_SEED', 'Seeded initial warehouse opening stock balance')
         ON CONFLICT (movement_no) DO NOTHING`,
        [mvNo, pid, wid, (i + 1) * 15]
      );
    }

    // 5. Seed 40 Realistic CRM Leads
    console.log('  → Seeding 40 CRM Leads across all lifecycle stages...');
    const leadStages = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
    const leadPriorities = ['Critical', 'High', 'Medium', 'Low'];
    const leadSources = ['Direct Referral', 'Website Enquiry', 'Industrial Trade Expo', 'Cold Outreach', 'OEM Partnership', 'Automation Seminar'];
    const industries = ['Automotive Assembly', 'Pharmaceutical Packaging', 'Food & Beverage Bottling', 'Heavy Engineering', 'Textile Machineries', 'Solar & Renewable Energy'];

    for (let i = 1; i <= 40; i++) {
      const leadNo = `LD-2026-${String(i).padStart(4, '0')}`;
      const company = customerNames[i % customerNames.length][0] + (i > 30 ? ` Unit ${i - 28}` : '');
      const contact = customerNames[i % customerNames.length][1];
      const email = `lead.${i}@industry-${i}.demo`;
      const phone = `+91 98${String(10000000 + i * 23145).slice(0, 8)}`;
      const stage = leadStages[i % leadStages.length];
      const priority = leadPriorities[i % leadPriorities.length];
      const source = leadSources[i % leadSources.length];
      const ind = industries[i % industries.length];
      const value = (150000 + (i * 85000)) % 1500000;
      const req = `${(i % 5) + 1}x Multi-Axis PLC Panel with VFD Drives and SCADA integration`;

      await client.query(
        `INSERT INTO leads (lead_no, company_name, contact_name, email, phone, source, industry, requirement, estimated_value, stage, priority, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (lead_no) DO UPDATE SET stage = EXCLUDED.stage, estimated_value = EXCLUDED.estimated_value`,
        [leadNo, company, contact, email, phone, source, ind, req, value, stage, priority, adminId]
      );
    }

    // 6. Seed 35 Quotations & Line Items
    console.log('  → Seeding 35 Commercial Quotations & Detailed Line Items...');
    const quoteStatuses = ['Draft', 'Sent', 'Viewed', 'Approved', 'Accepted', 'Rejected', 'Expired'];
    const quoteIds = [];

    for (let i = 1; i <= 35; i++) {
      const qNo = `QT-2026-${String(i).padStart(4, '0')}`;
      const cId = customerIds[i % customerIds.length];
      const status = quoteStatuses[i % quoteStatuses.length];
      const subtotal = 125000 + (i * 35000);
      const tax = Math.round(subtotal * 0.18);
      const grand = subtotal + tax;

      const qRes = await client.query(
        `INSERT INTO quotations (quote_no, customer_id, status, subtotal, tax_total, grand_total, terms, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, '30 Days Net, Delivery 2 weeks ex-works Bangalore, Warranty 12 Months', $7)
         ON CONFLICT (quote_no) DO UPDATE SET status = EXCLUDED.status, grand_total = EXCLUDED.grand_total
         RETURNING id`,
        [qNo, cId, status, subtotal, tax, grand, adminId]
      );
      const quoteId = qRes.rows[0].id;
      quoteIds.push({ id: quoteId, customerId: cId, total: grand, subtotal, tax });

      const p1 = productIds[(i * 2) % productIds.length];
      const p2 = productIds[(i * 3) % productIds.length];
      await client.query(
        `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, gst_rate, line_total)
         VALUES ($1, $2, 'Heavy-duty automation component package item A', 2, $3, 18, $4)`,
        [quoteId, p1, Math.round(subtotal * 0.6 / 2), Math.round(subtotal * 0.6)]
      );
      await client.query(
        `INSERT INTO quotation_items (quotation_id, product_id, description, quantity, unit_price, gst_rate, line_total)
         VALUES ($1, $2, 'Precision industrial control module item B', 1, $3, 18, $4)`,
        [quoteId, p2, Math.round(subtotal * 0.4), Math.round(subtotal * 0.4)]
      );
    }

    // 7. Seed 25 Sales Orders from Approved/Accepted Quotations
    console.log('  → Seeding 25 Sales Orders connected to customer accounts...');
    const orderStatuses = ['Order Received', 'Engineering', 'In Progress', 'Quality Check', 'Ready to Dispatch', 'Delivered'];
    const orderIds = [];

    for (let i = 1; i <= 25; i++) {
      const oNo = `SO-2026-${String(i).padStart(4, '0')}`;
      const q = quoteIds[i % quoteIds.length];
      const status = orderStatuses[i % orderStatuses.length];
      const payStatus = (status === 'Delivered' || i % 3 === 0) ? 'Paid' : (i % 2 === 0 ? 'Partially Paid' : 'Pending');

      const oRes = await client.query(
        `INSERT INTO orders (order_no, quotation_id, customer_id, status, payment_status, promised_date, subtotal, tax_total, grand_total, delivery_address, assigned_to)
         VALUES ($1, $2, $3, $4, $5, CURRENT_DATE + INTERVAL '${(i * 3)} days', $6, $7, $8, 'Customer Plant Site Dock #1', $9)
         ON CONFLICT (order_no) DO UPDATE SET status = EXCLUDED.status, payment_status = EXCLUDED.payment_status
         RETURNING id`,
        [oNo, q.id, q.customerId, status, payStatus, q.subtotal, q.tax, q.total, adminId]
      );
      const orderId = oRes.rows[0].id;
      orderIds.push({ id: orderId, customerId: q.customerId, total: q.total, subtotal: q.subtotal, tax: q.tax, status });

      await client.query(
        `INSERT INTO order_items (order_id, product_id, description, quantity, unit_price, gst_rate, line_total)
         VALUES ($1, $2, 'Delivered Automation System Components', 2, $3, 18, $4)`,
        [orderId, productIds[i % productIds.length], Math.round(q.subtotal / 2), q.subtotal]
      );
    }

    // 8. Seed 15 Suppliers & Purchase Orders
    console.log('  → Seeding 15 Suppliers & 15 Purchase Orders...');
    const supplierNames = [
      ['SUP-001', 'Danfoss Drives India Pvt Ltd', 'sales@danfoss.demo', '27AABCD1122E1Z1', 'VFD / AC Drives'],
      ['SUP-002', 'Siemens Automation Logistics', 'orders@siemens.demo', '27AABCS2233F1Z2', 'PLCs & HMIs'],
      ['SUP-003', 'Schneider Electric Components', 'contact@schneider.demo', '29AABCS3344G1Z3', 'Switchgears & Breakers'],
      ['SUP-004', 'Yaskawa Robotics & Motion', 'sales@yaskawa.demo', '29AABCY4455H1Z4', 'Servo Motors & Cobots'],
      ['SUP-005', 'Panasonic Motion Systems India', 'india.motion@panasonic.demo', '07AABCP5566I1Z5', 'Precision Servos'],
      ['SUP-006', 'Omron Automation Center', 'omron@omron.demo', '29AABCO6677J1Z6', 'Sensors & Safety Systems'],
      ['SUP-007', 'Delta Electronics Automation', 'delta@delta.demo', '33AABCD7788K1Z7', 'OEM Drives & PLCs'],
      ['SUP-008', 'Weintek HMI Distributorship', 'weintek@weintek.demo', '27AABCW8899L1Z8', 'Operator Displays'],
      ['SUP-009', 'Moxa Industrial Networking', 'moxa@moxa.demo', '29AABCM9900M1Z9', 'Industrial Ethernet Switches'],
      ['SUP-010', 'Phoenix Contact Interface', 'phoenix@phoenix.demo', '07AABCP0011N1Z0', 'Terminal Blocks & Relays'],
      ['SUP-011', 'Wika Instruments & Gauges', 'wika@wika.demo', '27AABCW1122O1Z1', 'Pressure & Temperature Transmitters'],
      ['SUP-012', 'Autonics Automation Sensors', 'autonics@autonics.demo', '29AABCA2233P1Z2', 'Rotary Optical Encoders'],
      ['SUP-013', 'Mean Well Industrial Power', 'meanwell@meanwell.demo', '24AABCM3344Q1Z3', 'DIN-Rail Power Supplies'],
      ['SUP-014', 'Eaton Crouse-Hinds Automation', 'eaton@eaton.demo', '33AABCE4455R1Z4', 'Emergency Stop Hardware'],
      ['SUP-015', 'Rittal Enclosure Systems', 'rittal@rittal.demo', '29AABCR5566S1Z5', 'IP55 Automation Cabinets']
    ];

    const supplierIds = [];
    for (const [sCode, sName, sEmail, sGstin, sCat] of supplierNames) {
      const sRes = await client.query(
        `INSERT INTO suppliers (supplier_code, name, contact_name, email, gstin, address)
         VALUES ($1, $2, $5, $3, $4, 'Industrial Supplier Park Phase 1')
         ON CONFLICT (supplier_code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [sCode, sName, sEmail, sGstin, sCat]
      );
      supplierIds.push(sRes.rows[0].id);
    }

    for (let i = 1; i <= 15; i++) {
      const poNo = `PO-2026-${String(i).padStart(4, '0')}`;
      const sId = supplierIds[i % supplierIds.length];
      const val = 85000 + (i * 24000);
      await client.query(
        `INSERT INTO purchase_orders (po_no, supplier_id, status, subtotal, tax_total, grand_total, expected_date)
         VALUES ($1, $2, 'Approved', $3, $4, $5, CURRENT_DATE + INTERVAL '${(i * 2)} days')
         ON CONFLICT (po_no) DO UPDATE SET grand_total = EXCLUDED.grand_total`,
        [poNo, sId, val, Math.round(val * 0.18), Math.round(val * 1.18)]
      );
    }

    // 9. Seed 15 Engineering Projects with Multi-Level BOMs
    console.log('  → Seeding 15 Engineering Projects & Multi-Level BOMs...');
    const projectTitles = [
      ['PRJ-2026-0001', 'Tata Auto Line 3 Robotic Welding Upgrade', 'Robotics & Automation', 75, 'In Progress'],
      ['PRJ-2026-0002', 'Apex Multi-Axis Servo Conveyor System', 'Motion Control', 90, 'In Progress'],
      ['PRJ-2026-0003', 'Mahindra Engine Block Test Bench SCADA', 'Industrial Automation', 100, 'Commissioned'],
      ['PRJ-2026-0004', 'Kirloskar 45kW High-Pressure Pump VFD Panel', 'MCC & Drives', 100, 'Commissioned'],
      ['PRJ-2026-0005', 'Godrej AS/RS Automated Crane Gantry', 'Warehousing AS/RS', 45, 'In Progress'],
      ['PRJ-2026-0006', 'Bajaj Two-Wheeler Frame Pick-and-Place Cobot', 'Robotic Assembly', 60, 'In Progress'],
      ['PRJ-2026-0007', 'Bharat Forge 1000T Forging Press PLC Retrofit', 'PLC Modernization', 85, 'In Progress'],
      ['PRJ-2026-0008', 'Thermax Clean Energy Boiler SCADA Station', 'Energy Automation', 30, 'Planning'],
      ['PRJ-2026-0009', 'Vertex High-Speed Pharmaceutical Bottle Labeler', 'Special Purpose Machine', 95, 'In Progress'],
      ['PRJ-2026-0010', 'NextWave 5-Axis CNC Tool Changer Servo Rack', 'Precision Machine Tool', 50, 'In Progress'],
      ['PRJ-2026-0011', 'Orion 11kV Substation RTU Automation', 'Substation Automation', 20, 'Planning'],
      ['PRJ-2026-0012', 'Indo-German Dual Spider Robot Feeder', 'Delta Robotics', 80, 'In Progress'],
      ['PRJ-2026-0013', 'BlueCore Precision Battery Cell Winding Machine', 'EV Manufacturing', 40, 'Planning'],
      ['PRJ-2026-0014', 'Cummins Automated Exhaust Gas Test Loop', 'Automotive Testing', 70, 'In Progress'],
      ['PRJ-2026-0015', 'Suzlon Wind Turbine Yaw Drive Monitoring System', 'Turbine Controls', 100, 'Commissioned']
    ];

    for (let i = 0; i < projectTitles.length; i++) {
      const [pCode, pName, pType, pProg, pStatus] = projectTitles[i];
      const cId = customerIds[i % customerIds.length];

      const pRes = await client.query(
        `INSERT INTO projects (project_no, name, description, customer_id, project_type, progress_pct, status, manager_id, target_date)
         VALUES ($1, $2, 'Comprehensive turn-key industrial automation execution with multi-level bill of materials', $3, $4, $5, $6, $7, CURRENT_DATE + INTERVAL '${(i * 12)} days')
         ON CONFLICT (project_no) DO UPDATE SET progress_pct = EXCLUDED.progress_pct, status = EXCLUDED.status
         RETURNING id`,
        [pCode, pName, cId, pType, pProg, pStatus, adminId]
      );
      const prjId = pRes.rows[0].id;

      // Seed Project Milestones
      await client.query(
        `INSERT INTO project_milestones (project_id, title, target_date, status)
         VALUES ($1, 'BOM & Schematic Approval', CURRENT_DATE - INTERVAL '15 days', 'Completed'),
                ($1, 'Panel Wiring & Internal Testing', CURRENT_DATE + INTERVAL '10 days', 'In Progress')`,
        [prjId]
      );

      // Seed Multi-Level BOM
      const bomRes = await client.query(
        `INSERT INTO project_boms (project_id, bom_no, title, revision, status)
         VALUES ($1, 'BOM-${pCode}', 'Master Manufacturing BOM for ${pName}', 'REV-B', 'Approved')
         ON CONFLICT (bom_no) DO UPDATE SET revision = EXCLUDED.revision
         RETURNING id`,
        [prjId]
      );
      const bomId = bomRes.rows[0].id;

      await client.query(
        `INSERT INTO bom_items (bom_id, item_code, description, quantity, unit, estimated_rate, line_total)
         VALUES ($1, 'DRV-VFD-015', 'Trivector VFD 15kW Drive Module', 2, 'Nos', 48500, 97000),
                ($1, 'PLC-CPU-064', 'Trivector Modular PLC 64 I/O Profinet', 1, 'Nos', 54000, 54000),
                ($1, 'HMI-TCH-010', 'Industrial HMI 10.1-Inch Display', 1, 'Nos', 32000, 32000),
                ($1, 'PNL-MCC-004', 'IP55 Control Panel Enclosure Structure', 1, 'Nos', 65000, 65000)`,
        [bomId]
      );
    }

    // 10. Seed 20 Fulfilment Delivery Challans
    console.log('  → Seeding 20 Delivery Challans & POD Signatures...');
    for (let i = 1; i <= 20; i++) {
      const dcNo = `DC-2026-${String(i).padStart(4, '0')}`;
      const ord = orderIds[i % orderIds.length];
      const wId = warehouseIds[i % warehouseIds.length];
      const isDelivered = i % 2 === 0;

      const dcRes = await client.query(
        `INSERT INTO delivery_challans (challan_no, order_id, customer_id, warehouse_id, status, transporter_name, vehicle_no, tracking_no, notes)
         VALUES ($1, $2, $3, $4, $5, 'VRL Logistics Industrial Fleet', 'KA-01-AB-${1000 + i}', 'TRK-${900000 + i}', 'Delivered in intact condition and tested at site.')
         ON CONFLICT (challan_no) DO UPDATE SET status = EXCLUDED.status
         RETURNING id`,
        [dcNo, ord.id, ord.customerId, wId, isDelivered ? 'Delivered' : 'Dispatched']
      );
      const dcId = dcRes.rows[0].id;

      if (isDelivered) {
        await client.query(
          `INSERT INTO delivery_proofs (challan_id, received_by_name, notes)
           VALUES ($1, 'Stores Superintendent Incharge', 'Acknowledged receipt with physical seal.')`,
          [dcId]
        );
      }
    }

    // 11. Seed 30 GST Tax Invoices & Payment Entries
    console.log('  → Seeding 30 Invoices and Payment Entries...');
    for (let i = 1; i <= 30; i++) {
      const invNo = `INV-2026-${String(i).padStart(4, '0')}`;
      const ord = orderIds[i % orderIds.length];
      const isPaid = i % 3 === 0;
      const isPartial = !isPaid && i % 2 === 0;
      const paidAmt = isPaid ? ord.total : (isPartial ? Math.round(ord.total * 0.5) : 0);
      const status = isPaid ? 'Paid' : (isPartial ? 'Partially Paid' : 'Unpaid');

      const invRes = await client.query(
        `INSERT INTO invoices (invoice_no, order_id, customer_id, invoice_date, subtotal, tax_total, grand_total, amount_paid, status)
         VALUES ($1, $2, $3, CURRENT_DATE - INTERVAL '${(i * 2)} days', $4, $5, $6, $7, $8)
         ON CONFLICT (invoice_no) DO UPDATE SET amount_paid = EXCLUDED.amount_paid, status = EXCLUDED.status
         RETURNING id`,
        [invNo, ord.id, ord.customerId, ord.subtotal, ord.tax, ord.total, paidAmt, status]
      );
      const invId = invRes.rows[0].id;

      // Seed Payment Record if any payment made
      if (paidAmt > 0) {
        const payNo = `PAY-2026-${String(i).padStart(4, '0')}`;
        await client.query(
          `INSERT INTO payment_entries (payment_no, invoice_id, customer_id, amount, payment_mode, reference_no, notes)
           VALUES ($1, $2, $3, $4, 'NEFT/RTGS', 'UTR-${Math.floor(100000000 + Math.random() * 900000000)}', 'Bank transfer cleared via HDFC Corporate')
           ON CONFLICT (payment_no) DO NOTHING`,
          [payNo, invId, ord.customerId, paidAmt]
        );
      }
    }

    // 12. Seed 20 Employees, Attendance & Shifts
    console.log('  → Seeding 20 Fictional Enterprise Employees...');
    const employeesData = [
      ['EMP-001', 'Anil Biradar', 'admin@trivector.com', 'Operations & Leadership', 'Chief Executive Officer', 220000],
      ['EMP-002', 'Siddharth Joshi', 'siddharth.j@trivector.demo', 'Industrial Automation & Engineering', 'Principal Automation Architect', 150000],
      ['EMP-003', 'Kavitha Ranganathan', 'kavitha.r@trivector.demo', 'Industrial Automation & Engineering', 'Senior Robotics Engineer', 125000],
      ['EMP-004', 'Amit Deshpande', 'amit.d@trivector.demo', 'Sales & Business Development', 'VP Sales & Accounts', 160000],
      ['EMP-005', 'Priya Nambiar', 'priya.n@trivector.demo', 'Sales & Business Development', 'Senior Account Executive', 95000],
      ['EMP-006', 'Rohan Gokhale', 'rohan.g@trivector.demo', 'Procurement & Supply Chain', 'Procurement Manager', 110000],
      ['EMP-007', 'Farhan Akhtar', 'farhan.a@trivector.demo', 'Procurement & Supply Chain', 'Buyer & Stores Executive', 65000],
      ['EMP-008', 'Venkat Ramanathan', 'venkat.r@trivector.demo', 'Fulfilment & Logistics', 'Logistics & Dispatch Manager', 85000],
      ['EMP-009', 'Sunita Nair', 'sunita.n@trivector.demo', 'Finance & Corporate Accounts', 'Finance Controller', 140000],
      ['EMP-010', 'Nikhil Shinde', 'nikhil.s@trivector.demo', 'Finance & Corporate Accounts', 'Senior Tax & GST Accountant', 80000],
      ['EMP-011', 'Meenakshi Sundaram', 'meenakshi.s@trivector.demo', 'Human Resources', 'HR Manager', 95000],
      ['EMP-012', 'Deepak Chauhan', 'deepak.c@trivector.demo', 'After-Sales & Field Service', 'Field Service Manager', 120000],
      ['EMP-013', 'Arun Patel', 'arun.p@trivector.demo', 'After-Sales & Field Service', 'Commissioning Engineer', 75000],
      ['EMP-014', 'Prashant More', 'prashant.m@trivector.demo', 'Industrial Automation & Engineering', 'PLC Programmer', 70000],
      ['EMP-015', 'Ananya Roy', 'ananya.r@trivector.demo', 'Sales & Business Development', 'Business Development Rep', 60000],
      ['EMP-016', 'Girish Kulkarni', 'girish.k@trivector.demo', 'Industrial Automation & Engineering', 'Electrical CAD Designer', 68000],
      ['EMP-017', 'Harish Gowda', 'harish.g@trivector.demo', 'Fulfilment & Logistics', 'Warehouse Supervisor', 55000],
      ['EMP-018', 'Shruti Sharma', 'shruti.s@trivector.demo', 'After-Sales & Field Service', 'Technical Support Specialist', 62000],
      ['EMP-019', 'Naveen Kumar', 'naveen.k@trivector.demo', 'Industrial Automation & Engineering', 'Panel Assembly Technician', 48000],
      ['EMP-020', 'Rashmi Hegde', 'rashmi.h@trivector.demo', 'Human Resources', 'HR Operations Executive', 52000]
    ];

    for (const [code, name, email, dept, desig, sal] of employeesData) {
      let uId = adminId;
      if (email !== 'admin@trivector.com') {
        const uRes = await client.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [email]);
        if (uRes.rows.length) {
          uId = uRes.rows[0].id;
        } else {
          const insU = await client.query(
            `INSERT INTO users (name, email, password_hash, role_id, department, active)
             VALUES ($1, $2, $3, $4, $5, true)
             RETURNING id`,
            [name, email.toLowerCase(), demoPasswordHash, engRoleId, dept]
          );
          uId = insU.rows[0].id;
        }
      }

      const empRes = await client.query(
        `INSERT INTO employees (user_id, employee_code, designation, salary, employment_status)
         VALUES ($1, $2, $3, $4, 'Active')
         ON CONFLICT (employee_code) DO UPDATE SET designation = EXCLUDED.designation
         RETURNING id`,
        [uId, code, desig, sal]
      );
      const empId = empRes.rows[0].id;

      // Seed today's digital attendance
      await client.query(
        `INSERT INTO attendance (employee_id, work_date, check_in, check_out, status)
         VALUES ($1, CURRENT_DATE, CURRENT_DATE + TIME '09:05:00', CURRENT_DATE + TIME '18:15:00', 'Present')
         ON CONFLICT (employee_id, work_date) DO NOTHING`,
        [empId]
      );
    }

    // 13. Seed 15 Service Tickets & 5 AMC Contracts
    console.log('  → Seeding 15 Service Tickets & 5 AMC Contracts...');
    const serviceIssues = [
      ['TCK-2026-0001', 'Tata Auto Line 3', 'VFD Overcurrent Fault E-04 during high acceleration', 'Critical', 'Assigned', 'Tata Auto robot weld feeder VFD tripping under heavy duty cycle'],
      ['TCK-2026-0002', 'Apex Multi-Axis Conveyor', 'Servo Motor AL-01 axis tracking error', 'High', 'In Progress', 'Yaskawa servo axis 3 experiencing vibration and pulse overshoot'],
      ['TCK-2026-0003', 'Mahindra Engine Test Bench', 'Periodic preventative sensor calibration required', 'Low', 'Resolved', 'Annual ISO 9001 calibration for 8x pressure and temperature transmitters completed'],
      ['TCK-2026-0004', 'Kirloskar Pump Station', 'VFD Cooling fan noise and heat sink warning', 'Medium', 'Open', 'Cleaned air filters and dispatched spare dual 24VDC fan assembly'],
      ['TCK-2026-0005', 'Godrej AS/RS Crane', 'Profinet communication packet drop on crane boom', 'High', 'In Progress', 'Inspected optical fiber patch cable and verified switch port statistics'],
      ['TCK-2026-0006', 'Bajaj Robot Cell', 'Emergency Stop safety circuit trip latching issue', 'Critical', 'Resolved', 'Replaced faulty safety relay contact block in main panel'],
      ['TCK-2026-0007', 'Bharat Forge Press 2', 'PLC Analog input card channel 4 zero drift', 'Medium', 'Resolved', 'Re-calibrated 4-20mA sensor loop with precision current calibrator'],
      ['TCK-2026-0008', 'Vertex SPM Packaging', 'HMI touchscreen unresponsive in corner quadrant', 'Low', 'Assigned', 'Calibrated 5-wire resistive touch controller in Windows IoT'],
      ['TCK-2026-0009', 'BlueCore Battery Winder', 'Servo tension control hunting during reel acceleration', 'High', 'Open', 'Adjusted derivative gain and notch filter frequency in drive parameters'],
      ['TCK-2026-0010', 'Cummins Test Loop', 'Coolant flow meter 4-20mA signal fluctuating', 'Medium', 'Resolved', 'Tightened cable shield grounding at control cabinet entry gland'],
      ['TCK-2026-0011', 'Suzlon Turbine Yaw Control', 'Modbus communication timeout to SCADA central', 'High', 'In Progress', 'Checking RS-485 termination resistors and baud rate parity'],
      ['TCK-2026-0012', 'Thermax Energy Station', 'Boiler thermocouple junction temperature offset', 'Medium', 'Open', 'Dispatched field service engineer for cold-junction verification'],
      ['TCK-2026-0013', 'NextWave 5-Axis Machine', 'Spindle drive overload during high speed cutting', 'Critical', 'Assigned', 'Assessing motor thermal sensor curve and coolant flow'],
      ['TCK-2026-0014', 'Orion Substation Switch', 'RTU battery charger fault relay energized', 'Low', 'Resolved', 'Replaced auxiliary backup battery pack and tested charging float voltage'],
      ['TCK-2026-0015', 'Indo-German Robotic Feeder', 'Delta robot vacuum gripper cylinder sluggish', 'Medium', 'Resolved', 'Cleaned vacuum generator venturi nozzle and pneumatic line']
    ];

    for (let i = 0; i < serviceIssues.length; i++) {
      const [tNo, eq, issue, prio, st, desc] = serviceIssues[i];
      const cId = customerIds[i % customerIds.length];

      await client.query(
        `INSERT INTO service_tickets (ticket_no, customer_id, equipment_name, issue_description, priority, status, assigned_engineer_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (ticket_no) DO UPDATE SET status = EXCLUDED.status`,
        [tNo, cId, eq, `${issue} - ${desc}`, prio, st, adminId]
      );
    }

    // Seed 5 Annual Maintenance Contracts (AMC)
    const amcData = [
      ['AMC-2026-001', 'Comprehensive Annual Maintenance for Robotic Welding Lines', 350000, 'Active'],
      ['AMC-2026-002', 'Non-Comprehensive Drive & PLC Maintenance Support', 180000, 'Active'],
      ['AMC-2026-003', 'Critical 24/7 Breakdown Response AMC for Engine Assembly', 450000, 'Active'],
      ['AMC-2026-004', 'SCADA & Motion Controller Annual Calibration Contract', 220000, 'Active'],
      ['AMC-2026-005', 'High-Speed Automated Warehouse System Preventive AMC', 380000, 'Active']
    ];

    for (let i = 0; i < amcData.length; i++) {
      const [cNo, title, val, st] = amcData[i];
      const cId = customerIds[i % customerIds.length];
      await client.query(
        `INSERT INTO amc_contracts (contract_no, customer_id, title, start_date, end_date, contract_value, status, terms)
         VALUES ($1, $2, $3, CURRENT_DATE - INTERVAL '60 days', CURRENT_DATE + INTERVAL '305 days', $4, $5, 'Includes 4 quarterly visits & 24hr emergency breakdown support.')
         ON CONFLICT (contract_no) DO UPDATE SET status = EXCLUDED.status`,
        [cNo, cId, title, val, st]
      );
    }

    await client.query('COMMIT');
    console.log('✅ All Trivector 360 Industrial Demo Data successfully seeded!');
    console.log('   - 30 Industrial Customers with GSTIN');
    console.log('   - 60 Industrial Automation Products across 10 categories');
    console.log('   - 40 CRM Leads with pipeline stages');
    console.log('   - 35 Commercial Quotations & line items');
    console.log('   - 25 Sales Orders & item details');
    console.log('   - 3 Warehouses & 20 Stock Movements');
    console.log('   - 15 Suppliers & 15 Purchase Orders');
    console.log('   - 15 Engineering Projects with Multi-Level BOMs');
    console.log('   - 20 Delivery Challans with POD signatures');
    console.log('   - 30 GST Tax Invoices with payment ledger entries');
    console.log('   - 20 Employees with shift attendance');
    console.log('   - 15 Service Tickets & 5 AMC Contracts');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error seeding demo data:', err);
    throw err;
  } finally {
    client.release();
  }
}

// Allow direct CLI execution: node src/seedDemo.js
if (process.argv[1]?.includes('seedDemo.js')) {
  runDemoSeed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(err => {
      console.error('Fatal seeding error:', err);
      process.exit(1);
    });
}
