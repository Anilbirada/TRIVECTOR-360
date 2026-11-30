import { Router } from 'express';
import { getInvitationByToken, acceptEmployeeInvitation } from './staff.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Public verification endpoint for invitations
const handleVerify = wrap(async (req, res) => {
  const inv = await getInvitationByToken(req.params.token);
  res.json({
    valid: true,
    email: inv.email,
    name: `${inv.first_name || ''} ${inv.last_name || ''}`.trim() || 'Employee',
    employee_code: inv.employee_code,
    department: inv.department_name,
    designation: inv.designation_name,
    work_location: inv.work_location,
    role: inv.role_name,
    expires_at: inv.expires_at
  });
});

router.get('/verify/:token', handleVerify);
router.get('/:token', handleVerify);

// Public onboarding acceptance & password setup
router.post('/:token/accept', wrap(async (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Password is required' });
  }
  const result = await acceptEmployeeInvitation(req.params.token, password);
  res.json(result);
}));

export default router;
