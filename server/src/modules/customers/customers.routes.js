import { Router } from 'express';
import { 
  listCustomers, getCustomer360, createCustomer, 
  updateCustomer, addCustomerContact 
} from './customers.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/', wrap(async (req, res) => {
  const data = await listCustomers(req.query);
  res.json(data);
}));

router.get('/:id', wrap(async (req, res) => {
  const customer = await getCustomer360(req.params.id);
  if (!customer) return res.status(404).json({ error: 'Customer not found' });
  res.json(customer);
}));

router.post('/', wrap(async (req, res) => {
  if (!req.body.company_name) {
    return res.status(400).json({ error: 'Company name is required' });
  }
  const customer = await createCustomer(req.body);
  res.status(201).json(customer);
}));

router.patch('/:id', wrap(async (req, res) => {
  const updated = await updateCustomer(req.params.id, req.body);
  res.json(updated);
}));

router.post('/:id/contacts', wrap(async (req, res) => {
  if (!req.body.name) return res.status(400).json({ error: 'Contact name is required' });
  const contact = await addCustomerContact(req.params.id, req.body);
  res.status(201).json(contact);
}));

export default router;
