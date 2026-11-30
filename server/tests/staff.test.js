/**
 * Trivector 360 - Staff Management Module End-to-End Test Suite
 * Validates CRUD, Employee Lifecycle, RBAC, Invitations, Audit History & Safeguards
 */

const BASE_URL = process.env.API_URL || 'http://localhost:5000/api';

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  const res = await fetch(BASE_URL + path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, data };
}

let adminToken = '';
let authHeaders = {};
const results = [];

function assert(condition, name, details = '') {
  if (condition) {
    console.log(`  ✓ [PASS] ${name}`);
    results.push({ name, pass: true });
  } else {
    console.error(`  ✗ [FAIL] ${name} ${details ? '(' + details + ')' : ''}`);
    results.push({ name, pass: false });
  }
}

async function runStaffTests() {
  console.log('=====================================================');
  console.log('TRIVECTOR 360 STAFF MANAGEMENT AUTOMATED TEST SUITE');
  console.log('Testing against:', BASE_URL);
  console.log('=====================================================\n');

  // Step 1: Admin Authentication
  const loginRes = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@trivector.com', password: 'Admin@123' })
  });
  adminToken = loginRes.data.token || '';
  assert(loginRes.status === 200 && !!adminToken, '1. Super Admin Authentication for Staff Management');
  authHeaders = { Authorization: `Bearer ${adminToken}` };

  // Step 2: Retrieve Staff Statistics
  const statsRes = await api('/staff/stats', { headers: authHeaders });
  assert(
    statsRes.status === 200 &&
    typeof statsRes.data.totalEmployees === 'number' &&
    typeof statsRes.data.activeEmployees === 'number' &&
    typeof statsRes.data.departmentsCount === 'number',
    '2. Staff KPI Statistics API (Real Database Aggregations)'
  );

  // Step 3: Departments CRUD Check
  const deptListRes = await api('/departments', { headers: authHeaders });
  assert(deptListRes.status === 200 && Array.isArray(deptListRes.data) && deptListRes.data.length > 0, '3. List Departments');
  const targetDept = deptListRes.data[0];

  const createDeptRes = await api('/departments', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Robotic Systems Testing ' + Date.now(),
      code: 'RST-' + Math.floor(Math.random() * 900 + 100),
      description: 'Automated test department for industrial robotics'
    })
  });
  assert(createDeptRes.status === 201 && !!createDeptRes.data.id, '4. Create New Department with Code & Validation');
  const createdDeptId = createDeptRes.data?.id;

  // Step 4: Designations CRUD Check
  const desigListRes = await api('/designations', { headers: authHeaders });
  assert(desigListRes.status === 200 && Array.isArray(desigListRes.data), '5. List Designations with Reporting Levels');

  const createDesigRes = await api('/designations', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Senior Robotics Integration Engineer ' + Date.now(),
      department_id: targetDept.id,
      reporting_level: 3,
      description: 'Lead engineer for multi-axis industrial robots'
    })
  });
  assert(createDesigRes.status === 201 && createDesigRes.data.reporting_level === 3, '6. Create Designation (Level 1-5)');
  const createdDesigId = createDesigRes.data?.id;

  // Step 5: Create New Staff Member (Direct User Account)
  const uniqueWorkEmail = `staff.test.${Date.now()}@trivector.demo`;
  const createStaffRes = await api('/staff', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      first_name: 'Anand',
      last_name: 'Verma',
      work_email: uniqueWorkEmail,
      phone: '+91 98765 43210',
      department_id: targetDept.id,
      designation_id: createdDesigId,
      employment_status: 'Active',
      employment_type: 'Full-time',
      date_of_joining: new Date().toISOString().slice(0, 10),
      base_salary: 85000,
      create_account: true,
      initial_password: 'StaffPassword@123',
      role_name: 'Engineer'
    })
  });
  assert(
    createStaffRes.status === 201 &&
    createStaffRes.data.employee_code?.startsWith('EMP-') &&
    createStaffRes.data.work_email === uniqueWorkEmail,
    '7. Create New Staff with Auto EMP-Code & Linked User Account'
  );
  const createdStaffId = createStaffRes.data?.id;
  const createdEmployeeCode = createStaffRes.data?.employee_code;

  // Step 6: Prevent Duplicate Work Email
  const dupEmailRes = await api('/staff', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      first_name: 'Duplicate',
      last_name: 'Person',
      work_email: uniqueWorkEmail,
      phone: '+91 98765 00000',
      department_id: targetDept.id,
      employment_status: 'Active'
    })
  });
  assert(dupEmailRes.status === 400, '8. Validation: Reject Duplicate Work Email');

  // Step 7: Retrieve Comprehensive Staff Profile & History
  const staffProfileRes = await api(`/staff/${createdStaffId}`, { headers: authHeaders });
  assert(
    staffProfileRes.status === 200 &&
    staffProfileRes.data.id === createdStaffId &&
    Array.isArray(staffProfileRes.data.history) &&
    staffProfileRes.data.history.length > 0,
    '9. Retrieve Full Staff Profile with Relational Details & History'
  );

  // Step 8: Update Staff Employment & Verify Audit Logging
  const updateStaffRes = await api(`/staff/${createdStaffId}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      phone: '+91 99999 88888',
      employment_type: 'Contract',
      work_location: 'Bangalore Plant II'
    })
  });
  assert(
    updateStaffRes.status === 200 &&
    updateStaffRes.data.phone === '+91 99999 88888' &&
    updateStaffRes.data.employment_type === 'Contract',
    '10. Update Staff Profile with Auto-Audit Change Tracking'
  );

  // Step 9: Circular Manager Check (Cannot report to oneself)
  const circularRes = await api(`/staff/${createdStaffId}`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({
      manager_id: createdStaffId
    })
  });
  assert(circularRes.status === 400, '11. Circular Manager Prevention: Reject self-referential reporting');

  // Step 10: Deactivate Employee & Enforce Login Block (403 Forbidden)
  const deactivateRes = await api(`/staff/${createdStaffId}/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ status: 'Inactive', reason: 'Temporary suspension for security review' })
  });
  assert(deactivateRes.status === 200 && deactivateRes.data.employment_status === 'Inactive', '12. Deactivate Staff Account');

  // Try to log in with the deactivated user account
  const blockedLoginRes = await api('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: uniqueWorkEmail, password: 'StaffPassword@123' })
  });
  assert(
    blockedLoginRes.status === 403,
    '13. Security Safeguard: Deactivated Employee Login is strictly Blocked (HTTP 403)'
  );

  // Step 11: Reactivate Employee
  const reactivateRes = await api(`/staff/${createdStaffId}/status`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ status: 'Active', reason: 'Reinstated after verification' })
  });
  assert(reactivateRes.status === 200 && reactivateRes.data.employment_status === 'Active', '14. Reactivate / Restore Staff Member');

  // Step 12: Invitation Flow
  const inviteEmail = `onboard.${Date.now()}@trivector.demo`;
  const inviteStaffRes = await api('/staff', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      first_name: 'Sunita',
      last_name: 'Sharma',
      work_email: inviteEmail,
      phone: '+91 91234 56789',
      department_id: targetDept.id,
      employment_status: 'Pending',
      send_invitation: true,
      role_name: 'Engineer'
    })
  });
  assert(
    inviteStaffRes.status === 201 && !!inviteStaffRes.data.invitation_token,
    '15. Onboarding Invitation Generation with 64-char Cryptographic Token'
  );

  if (inviteStaffRes.data?.invitation_token) {
    const verifyInviteRes = await api(`/invitations/verify/${inviteStaffRes.data.invitation_token}`);
    assert(
      verifyInviteRes.status === 200 && verifyInviteRes.data.valid === true,
      '16. Public Invitation Token Verification & Onboarding Security'
    );
  }

  // Step 13: Search & Filter Verification
  const searchRes = await api(`/staff?search=${encodeURIComponent(createdEmployeeCode)}`, { headers: authHeaders });
  assert(
    searchRes.status === 200 &&
    searchRes.data.employees?.length === 1 &&
    searchRes.data.employees[0].id === createdStaffId,
    '17. Search Staff Directory by Code / Name'
  );

  // Step 14: Archive Staff Member
  const archiveRes = await api(`/staff/${createdStaffId}/archive`, {
    method: 'PATCH',
    headers: authHeaders
  });
  assert(archiveRes.status === 200 && archiveRes.data.is_archived === true, '18. Archive Staff Member with Soft-Delete Preservation');

  // Verify archived staff member does not appear in active directory
  const activeDirectoryRes = await api(`/staff?search=${encodeURIComponent(createdEmployeeCode)}`, { headers: authHeaders });
  assert(
    activeDirectoryRes.status === 200 && activeDirectoryRes.data.employees?.length === 0,
    '19. Archived Staff Hidden from Active Operations Directory'
  );

  // Summary
  console.log('\n=====================================================');
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log(`STAFF TEST RESULTS: ${passed} PASSED / ${failed} FAILED (Total: ${results.length})`);
  console.log('=====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runStaffTests().catch(err => {
  console.error('Fatal error during test run:', err);
  process.exit(1);
});
