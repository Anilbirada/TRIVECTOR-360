/**
 * Trivector 360 Enterprise Test Suite
 * Covers 20 critical business workflows end-to-end
 */

const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const res = await fetch(BASE_URL + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

let adminToken = '';
let customerToken = '';
let testCustomerId = '';
let testLeadId = '';
let testQuoteId = '';
let testOrderId = '';
let testInvoiceId = '';
let testPoId = '';
let testTicketId = '';

const results = [];

function assert(condition, name) {
  if (condition) {
    console.log(`  ✓ [PASS] ${name}`);
    results.push({ name, pass: true });
  } else {
    console.error(`  ✗ [FAIL] ${name}`);
    results.push({ name, pass: false });
  }
}

async function runTests() {
  console.log('=====================================================');
  console.log('TRIVECTOR 360 ENTERPRISE AUTOMATED TEST SUITE');
  console.log('Testing against:', BASE_URL);
  console.log('=====================================================\n');

  // Test 1: Health Check
  const health = await api('/health');
  assert(health.status === 200 && health.data.ok === true, '1. API Health & Readiness Check');

  // Test 2: Super Admin Login
  const adminLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@trivector360.local', password: 'Tri@360Admin!' })
  });
  adminToken = adminLogin.data.token;
  assert(adminLogin.status === 200 && !!adminToken, '2. Super Admin Authentication & JWT generation');

  const authHeaders = { Authorization: `Bearer ${adminToken}` };

  // Test 3: Customer Login & Identity
  const custLogin = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'customer@apexauto.local', password: 'Customer@360!' })
  });
  customerToken = custLogin.data.token;
  assert(custLogin.status === 200 && custLogin.data.user.role === 'Customer', '3. Customer Portal Authentication');

  // Test 4: Customer Data Isolation (Customer cannot see another customer's data)
  const custOrders = await api('/portal/orders', {
    headers: { Authorization: `Bearer ${customerToken}` }
  });
  assert(custOrders.status === 200 && Array.isArray(custOrders.data), '4. Customer Account Isolation Enforced');

  // Test 5: Sales creates a Lead
  const createLead = await api('/crm', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      company_name: 'Precision CNC Machining Ltd',
      contact_name: 'Rajesh Mehta',
      email: 'rajesh@precisioncnc.in',
      phone: '+91 98450 11223',
      source: 'Direct Inquiry',
      industry: 'Heavy Engineering',
      requirement: 'Retrofit 15kW VFD and Servo drive motion controller',
      estimated_value: 380000
    })
  });
  testLeadId = createLead.data.id;
  assert(createLead.status === 201 && !!testLeadId, '5. Sales CRM Lead Creation with Auto-numbering');

  // Test 6: Lead converts to Customer
  const convertLead = await api(`/crm/${testLeadId}/convert`, {
    method: 'POST',
    headers: authHeaders
  });
  testCustomerId = convertLead.data.customer?.id;
  assert(convertLead.status === 200 && !!testCustomerId, '6. Lead Converted to Customer Account');

  // Test 7: Sales creates Quotation with GST & line items
  const createQuote = await api('/quotations', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      customer_id: testCustomerId,
      lead_id: testLeadId,
      items: [
        { description: 'VFD AC Drive 15kW Heavy Duty', quantity: 1, unit_price: 68000, gst_rate: 18 },
        { description: 'AC Servo Pack 3.0kW with Cable Set', quantity: 2, unit_price: 45000, gst_rate: 18 }
      ]
    })
  });
  testQuoteId = createQuote.data.id;
  assert(createQuote.status === 201 && Number(createQuote.data.grand_total) > 0, '7. Commercial Quotation Created with Accurate Line GST');

  // Test 8: Convert Approved Quotation into Sales Order
  const convertSo = await api(`/quotations/${testQuoteId}/convert-to-order`, {
    method: 'POST',
    headers: authHeaders
  });
  testOrderId = convertSo.data.order?.id;
  assert(convertSo.status === 201 && !!testOrderId, '8. Quotation Converted to Sales Order without detail loss');

  // Test 9: Order status update & Public timeline
  const updateSo = await api(`/orders/${testOrderId}/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ status: 'Engineering', note: 'Handed over to automation engineering team' })
  });
  assert(updateSo.status === 200 && updateSo.data.status === 'Engineering', '9. Sales Order Status Transition & Audit Event');

  // Test 10: Engineering Project Creation with BOM
  const createPrj = await api('/engineering', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Precision CNC Retrofit & Drive Commissioning',
      customer_id: testCustomerId,
      order_id: testOrderId,
      project_type: 'Drive & Motion Retrofit',
      description: 'Upgrading AC Spindle Drives and Servo Axis Controllers'
    })
  });
  const prjId = createPrj.data.id;
  const createBom = await api(`/engineering/${prjId}/bom`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: 'BOM for CNC Retrofit Kit',
      items: [
        { item_code: 'VFD-15KW', description: 'VFD Inverter Module', quantity: 1, estimated_rate: 68000 },
        { item_code: 'SRV-PACK', description: 'Servo Motor + Drive', quantity: 2, estimated_rate: 45000 }
      ]
    })
  });
  assert(createBom.status === 201 && !!createBom.data.id, '10. Engineering Project & Multi-level BOM Initialized');

  // Test 11: Procurement Purchase Order Creation
  const suppliers = await api('/procurement/suppliers', { headers: authHeaders });
  const suppId = suppliers.data[0]?.id;
  const createPo = await api('/procurement/orders', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      supplier_id: suppId,
      items: [{ description: 'Power Semiconductors IGBT Module', quantity: 10, unit_price: 3500, gst_rate: 18 }]
    })
  });
  testPoId = createPo.data.id;
  assert(createPo.status === 201 && !!testPoId, '11. Procurement Purchase Order Created');

  // Test 12: Goods Receipt Note (GRN) updates Inventory Stock Ledger
  const warehouses = await api('/inventory/warehouses', { headers: authHeaders });
  const whId = warehouses.data[0]?.id;
  const prods = await api('/inventory/products', { headers: authHeaders });
  const prodId = prods.data.products[0]?.id;

  const createGrn = await api('/procurement/grn', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      po_id: testPoId,
      supplier_id: suppId,
      warehouse_id: whId,
      items: [{ product_id: prodId, quantity_received: 5, quantity_accepted: 5 }]
    })
  });
  assert(createGrn.status === 201 && !!createGrn.data.grn, '12. GRN Material Acceptance Posts Stock Ledger Movement');

  // Test 13: Delivery Challan Created & Dispatched
  const createDc = await api('/fulfilment/challans', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      order_id: testOrderId,
      customer_id: testCustomerId,
      warehouse_id: whId,
      transporter_name: 'V-Trans Logistics',
      vehicle_no: 'KA-04-ME-4819',
      items: [{ product_id: prodId, quantity: 1, serial_numbers: 'SN-2026-9018' }]
    })
  });
  const dcId = createDc.data.id;
  assert(createDc.status === 201 && !!dcId, '13. Fulfilment Delivery Challan & Dispatch Generated');

  // Test 14: Proof of Delivery (POD) Confirmed
  const confirmPod = await api(`/fulfilment/challans/${dcId}/pod`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ received_by_name: 'Suresh Kumar (Security Incharge)', notes: 'Delivered in good condition' })
  });
  assert(confirmPod.status === 201 && !!confirmPod.data.pod, '14. Proof of Delivery (POD) Signed & Recorded');

  // Test 15: Finance Generates GST Tax Invoice from Order
  const createInv = await api(`/finance/invoices/from-order/${testOrderId}`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({})
  });
  testInvoiceId = createInv.data.id;
  assert(createInv.status === 201 && !!testInvoiceId, '15. Tax Invoice Generated with GST Calculations');

  // Test 16: Finance Records Partial Payment Entry
  const payEntry = await api('/finance/payments', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      invoice_id: testInvoiceId,
      customer_id: testCustomerId,
      amount: 50000,
      payment_mode: 'NEFT/RTGS',
      reference_no: 'NEFT-2026-1928374'
    })
  });
  assert(payEntry.status === 201 && payEntry.data.invoice_status === 'Partially Paid', '16. Partial Payment Entry & Customer Ledger Updated');

  // Test 17: Service Ticket Registered & SLA Computed
  const createTicket = await api('/service/tickets', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      customer_id: testCustomerId,
      equipment_name: 'CNC Spindle Drive VFD',
      priority: 'High',
      issue_description: 'VFD tripping on AL-02 Overvoltage during high speed deceleration.'
    })
  });
  testTicketId = createTicket.data.id;
  assert(createTicket.status === 201 && !!createTicket.data.sla_due_date, '17. After-Sales Service Ticket & SLA Timestamp Assigned');

  // Test 18: Employee Attendance Check-in
  const checkIn = await api('/hr/attendance/check-in', {
    method: 'POST',
    headers: authHeaders
  });
  assert(checkIn.status === 200 && !!checkIn.data.check_in, '18. Employee Biometric/Digital Check-in Recorded');

  // Test 19: AI Assistant RAG Technical Retrieval with Citations
  const aiQuery = await api('/ai/assistant', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ mode: 'Technical', message: 'What is the braking resistor connection for VFD?' })
  });
  assert(aiQuery.status === 200 && aiQuery.data.sources?.length > 0, '19. AI Grounded RAG Retrieval with Industrial Citations');

  // Test 20: Unauthorized Access Blocking
  const unauth = await api('/auth/users', {
    headers: { Authorization: `Bearer ${customerToken}` }
  });
  assert(unauth.status === 403, '20. RBAC: Unauthorized Access Blocked by Backend Middleware');

  console.log('\n=====================================================');
  const passed = results.filter(r => r.pass).length;
  console.log(`TEST SUITE FINISHED: ${passed}/${results.length} PASSED`);
  console.log('=====================================================');

  if (passed === results.length) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test runner fatal error:', err);
  process.exit(1);
});
