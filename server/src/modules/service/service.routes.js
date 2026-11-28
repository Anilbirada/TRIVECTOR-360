import { Router } from 'express';
import { 
  listServiceTickets, getServiceTicketById, createServiceTicket, 
  updateServiceTicket, recordServiceVisit, listAmcContracts, createAmcContract 
} from './service.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/tickets', wrap(async (req, res) => {
  const tickets = await listServiceTickets(req.query);
  res.json(tickets);
}));

router.get('/tickets/:id', wrap(async (req, res) => {
  const ticket = await getServiceTicketById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Service ticket not found' });
  res.json(ticket);
}));

router.post('/tickets', wrap(async (req, res) => {
  if (!req.body.customer_id || !req.body.equipment_name || !req.body.issue_description) {
    return res.status(400).json({ error: 'Customer, equipment name, and issue description required' });
  }
  const ticket = await createServiceTicket(req.body, req.user.id);
  res.status(201).json(ticket);
}));

router.patch('/tickets/:id', wrap(async (req, res) => {
  const updated = await updateServiceTicket(req.params.id, req.body);
  res.json(updated);
}));

router.post('/tickets/:id/visits', wrap(async (req, res) => {
  if (!req.body.work_summary) {
    return res.status(400).json({ error: 'Work summary required for service visit' });
  }
  const visit = await recordServiceVisit(req.params.id, req.body, req.user.id);
  res.status(201).json(visit);
}));

router.get('/amc', wrap(async (req, res) => {
  const contracts = await listAmcContracts(req.query);
  res.json(contracts);
}));

router.post('/amc', wrap(async (req, res) => {
  if (!req.body.customer_id || !req.body.title || !req.body.start_date || !req.body.end_date) {
    return res.status(400).json({ error: 'Customer, title, start date, and end date required' });
  }
  const contract = await createAmcContract(req.body);
  res.status(201).json(contract);
}));

export default router;
