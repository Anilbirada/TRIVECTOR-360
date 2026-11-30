import { Router } from 'express';
import { 
  listLeads, getLeadById, createLead, updateLead, 
  addLeadActivity, convertLeadToCustomer, getPipelineAnalytics 
} from './crm.service.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Restrict CRM Leads to commercial and executive roles
router.use(authorize('Super Admin', 'Admin', 'Sales Manager', 'Sales Executive', 'Marketing Manager'));

router.get('/', wrap(async (req, res) => {
  const data = await listLeads(req.query);
  res.json(data);
}));

router.get('/pipeline', wrap(async (_req, res) => {
  const data = await getPipelineAnalytics();
  res.json(data);
}));

router.get('/:id', wrap(async (req, res) => {
  const lead = await getLeadById(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Lead not found' });
  res.json(lead);
}));

router.post('/', wrap(async (req, res) => {
  if (!req.body.company_name) {
    return res.status(400).json({ error: 'Company name is required' });
  }
  const lead = await createLead(req.body, req.user.id);
  res.status(201).json(lead);
}));

router.patch('/:id', wrap(async (req, res) => {
  const updated = await updateLead(req.params.id, req.body, req.user.id);
  res.json(updated);
}));

router.post('/:id/activities', wrap(async (req, res) => {
  if (!req.body.activity_type || !req.body.notes) {
    return res.status(400).json({ error: 'Activity type and notes required' });
  }
  const activity = await addLeadActivity(req.params.id, req.body, req.user.id);
  res.status(201).json(activity);
}));

router.post('/:id/convert', wrap(async (req, res) => {
  const customer = await convertLeadToCustomer(req.params.id, req.user.id);
  res.status(200).json({ message: 'Lead converted successfully', customer });
}));

export default router;
