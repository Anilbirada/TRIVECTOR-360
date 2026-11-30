import { Router } from 'express';
import { 
  getStaffStats, listStaff, getStaffById, createStaff, updateStaff,
  deactivateStaff, restoreStaff, archiveStaff, deleteStaff,
  createEmployeeInvitation
} from './staff.service.js';
import { query } from '../../db.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    const status = err.status || err.statusCode || (
      err.message && (
        err.message.includes('required') ||
        err.message.includes('already exists') ||
        err.message.includes('already assigned') ||
        err.message.includes('cannot') ||
        err.message.includes('Circular') ||
        err.message.includes('Security policy') ||
        err.message.includes('Invalid')
      ) ? 400 : 500
    );
    res.status(status).json({ error: err.message });
  }
};

// 1. Dashboard statistics
router.get('/stats', wrap(async (_req, res) => {
  const stats = await getStaffStats();
  res.json(stats);
}));

// 2. Export staff directory
router.get('/export', authorize('Super Admin', 'Admin', 'HR Manager', 'HR Executive'), wrap(async (req, res) => {
  const result = await listStaff({ ...req.query, limit: 1000, page: 1 });
  res.json(result.employees);
}));

// 3. List staff with search, filters, pagination
router.get('/', wrap(async (req, res) => {
  const data = await listStaff(req.query);
  const stats = await getStaffStats();
  res.json({ ...data, stats });
}));

// 4. Get single employee
router.get('/:id', wrap(async (req, res) => {
  const emp = await getStaffById(req.params.id);
  if (!emp) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  // Permission check: Employees can view own profile or managers can view reportees
  const isHR = ['Super Admin', 'Admin', 'HR Manager', 'HR Executive'].includes(req.user?.role);
  if (!isHR && req.user?.id !== emp.user_id && req.user?.id !== emp.manager_id) {
    // Return sanitized basic profile
    delete emp.salary;
    delete emp.personal_email;
    delete emp.personal_phone;
  }

  res.json(emp);
}));

// 5. Add new employee
router.post('/', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const newEmp = await createStaff(req.body, req.user?.id);
  res.status(201).json(newEmp);
}));

// 6. Edit employee
router.put('/:id', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const updated = await updateStaff(req.params.id, req.body, req.user?.id);
  res.json(updated);
}));

// 7. Patch status
router.patch('/:id/status', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { status, reason } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });

  if (status === 'Inactive') {
    const deactivated = await deactivateStaff(req.params.id, reason, req.user?.id);
    return res.json(deactivated);
  }
  if (status === 'Active') {
    const restored = await restoreStaff(req.params.id, req.user?.id);
    return res.json(restored);
  }
  if (status === 'Archived') {
    const archived = await archiveStaff(req.params.id, req.user?.id);
    return res.json(archived);
  }

  const updated = await updateStaff(req.params.id, { employment_status: status }, req.user?.id);
  res.json(updated);
}));

// 8. Explicit lifecycle endpoints
const handleDeactivate = wrap(async (req, res) => {
  const result = await deactivateStaff(req.params.id, req.body?.reason, req.user?.id);
  res.json(result);
});
router.post('/:id/deactivate', authorize('Super Admin', 'Admin', 'HR Manager'), handleDeactivate);
router.patch('/:id/deactivate', authorize('Super Admin', 'Admin', 'HR Manager'), handleDeactivate);

const handleRestore = wrap(async (req, res) => {
  const result = await restoreStaff(req.params.id, req.user?.id);
  res.json(result);
});
router.post('/:id/restore', authorize('Super Admin', 'Admin', 'HR Manager'), handleRestore);
router.patch('/:id/restore', authorize('Super Admin', 'Admin', 'HR Manager'), handleRestore);

const handleArchive = wrap(async (req, res) => {
  const result = await archiveStaff(req.params.id, req.user?.id);
  res.json(result);
});
router.post('/:id/archive', authorize('Super Admin', 'Admin', 'HR Manager'), handleArchive);
router.patch('/:id/archive', authorize('Super Admin', 'Admin', 'HR Manager'), handleArchive);

router.delete('/:id', authorize('Super Admin', 'Admin'), wrap(async (req, res) => {
  const result = await deleteStaff(req.params.id, req.user?.id);
  res.json(result);
}));

// 9. Employee History Trail
router.get('/:id/history', wrap(async (req, res) => {
  const history = await query(`
    SELECT h.*, u.name as changed_by_name
    FROM employee_history h
    LEFT JOIN users u ON u.id = h.changed_by
    WHERE h.employee_id = $1
    ORDER BY h.created_at DESC
  `, [req.params.id]);
  res.json(history.rows);
}));

// 10. Invitations & Onboarding
router.post('/:id/invite', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const inv = await createEmployeeInvitation(req.params.id, req.body?.role_id, req.user?.id);
  res.status(201).json(inv);
}));

router.post('/:id/resend-invitation', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const inv = await createEmployeeInvitation(req.params.id, req.body?.role_id, req.user?.id);
  res.json(inv);
}));

router.post('/:id/cancel-invitation', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  await query(`
    UPDATE employee_invitations 
    SET status = 'Cancelled' 
    WHERE employee_id = $1 AND status = 'Pending'
  `, [req.params.id]);
  res.json({ success: true, message: 'Pending invitations cancelled.' });
}));

// 11. Staff Documents
router.get('/:id/documents', wrap(async (req, res) => {
  const docs = await query(`
    SELECT doc.*, u.name as uploaded_by_name
    FROM employee_documents doc
    LEFT JOIN users u ON u.id = doc.uploaded_by
    WHERE doc.employee_id = $1
    ORDER BY doc.created_at DESC
  `, [req.params.id]);
  res.json(docs.rows);
}));

router.post('/:id/documents', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const { document_name, document_type, file_path, file_size, mime_type } = req.body;
  if (!document_name) {
    return res.status(400).json({ error: 'Document name is required' });
  }

  const insDoc = await query(`
    INSERT INTO employee_documents (employee_id, document_name, document_type, file_path, file_size, mime_type, uploaded_by)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING *
  `, [
    req.params.id,
    document_name.trim(),
    document_type || 'Other',
    file_path || '/documents/stored-doc.pdf',
    file_size || 0,
    mime_type || 'application/pdf',
    req.user?.id || null
  ]);

  res.status(201).json(insDoc.rows[0]);
}));

router.delete('/:id/documents/:docId', authorize('Super Admin', 'Admin', 'HR Manager'), wrap(async (req, res) => {
  const delRes = await query('DELETE FROM employee_documents WHERE id = $1 AND employee_id = $2 RETURNING id', [req.params.docId, req.params.id]);
  if (!delRes.rows.length) {
    return res.status(404).json({ error: 'Document not found' });
  }
  res.json({ success: true, message: 'Document removed' });
}));

export default router;
