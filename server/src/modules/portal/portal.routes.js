import { Router } from 'express';
import { 
  getCustomerProfile, getCustomerQuotations, respondToQuotation, 
  getCustomerOrders, getCustomerInvoices, getCustomerWarrantiesAndAmc, 
  getCustomerServiceTickets, customerRaiseTicket 
} from './portal.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Customer-isolation enforcement middleware
router.use((req, res, next) => {
  if (req.user.role !== 'Customer') {
    // Staff/admins can pass ?customerId=... for preview
    req.portalCustomerId = req.query.customerId || req.user.customerId;
    if (!req.portalCustomerId) {
      return res.status(400).json({ error: 'customerId parameter required for staff customer portal view' });
    }
  } else {
    // Real customer account: strictly bound to authenticated user's linked customer record
    if (!req.user.customerId) {
      return res.status(403).json({ error: 'Customer user account is not linked to a customer profile. Contact support.' });
    }
    req.portalCustomerId = req.user.customerId;
  }
  next();
});

router.get('/profile', wrap(async (req, res) => {
  const profile = await getCustomerProfile(req.portalCustomerId);
  res.json(profile);
}));

router.get('/quotations', wrap(async (req, res) => {
  const quotes = await getCustomerQuotations(req.portalCustomerId);
  res.json(quotes);
}));

router.post('/quotations/:id/respond', wrap(async (req, res) => {
  const { action, reason } = req.body;
  if (!['accept', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'action must be "accept" or "reject"' });
  }
  const result = await respondToQuotation(req.portalCustomerId, req.params.id, { action, reason });
  res.json({ message: `Quotation ${action}ed successfully`, quotation: result });
}));

router.get('/orders', wrap(async (req, res) => {
  const orders = await getCustomerOrders(req.portalCustomerId);
  res.json(orders);
}));

router.get('/invoices', wrap(async (req, res) => {
  const invoices = await getCustomerInvoices(req.portalCustomerId);
  res.json(invoices);
}));

router.get('/warranties-amc', wrap(async (req, res) => {
  const data = await getCustomerWarrantiesAndAmc(req.portalCustomerId);
  res.json(data);
}));

router.get('/tickets', wrap(async (req, res) => {
  const tickets = await getCustomerServiceTickets(req.portalCustomerId);
  res.json(tickets);
}));

router.post('/tickets', wrap(async (req, res) => {
  const { equipment_name, issue_description } = req.body;
  if (!equipment_name || !issue_description) {
    return res.status(400).json({ error: 'Equipment name and issue description required' });
  }
  const ticket = await customerRaiseTicket(req.portalCustomerId, req.body);
  res.status(201).json(ticket);
}));

export default router;
