import { Router } from 'express';
import { 
  listEmployees, getAttendanceRecord, checkIn, checkOut, 
  listAttendance, listLeaveRequests, submitLeaveRequest, 
  updateLeaveStatus, listDepartments 
} from './hr.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/employees', wrap(async (req, res) => {
  const employees = await listEmployees(req.query);
  res.json(employees);
}));

router.get('/attendance/my', wrap(async (req, res) => {
  const record = await getAttendanceRecord(req.user.id, req.query.date);
  res.json(record || { status: 'Not Checked In' });
}));

router.post('/attendance/check-in', wrap(async (req, res) => {
  const record = await checkIn(req.user.id);
  res.status(200).json(record);
}));

router.post('/attendance/check-out', wrap(async (req, res) => {
  const record = await checkOut(req.user.id);
  res.status(200).json(record);
}));

router.get('/attendance', wrap(async (req, res) => {
  const records = await listAttendance(req.query);
  res.json(records);
}));

router.get('/leaves', wrap(async (req, res) => {
  // If non-admin/HR, show own leaves only
  const isHR = ['Super Admin', 'Admin', 'HR Manager'].includes(req.user.role);
  const userId = isHR ? (req.query.userId || null) : req.user.id;
  const leaves = await listLeaveRequests({ userId, status: req.query.status });
  res.json(leaves);
}));

router.post('/leaves', wrap(async (req, res) => {
  if (!req.body.start_date || !req.body.end_date || !req.body.reason) {
    return res.status(400).json({ error: 'Start date, end date, and reason required' });
  }
  const leave = await submitLeaveRequest(req.body, req.user.id);
  res.status(201).json(leave);
}));

router.patch('/leaves/:id', wrap(async (req, res) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });
  const updated = await updateLeaveStatus(req.params.id, status, req.user.id);
  res.json(updated);
}));

router.get('/departments', wrap(async (_req, res) => {
  const depts = await listDepartments();
  res.json(depts);
}));

export default router;
