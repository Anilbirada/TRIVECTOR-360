import { Router } from 'express';
import { 
  listInvoices, getInvoiceById, createInvoiceFromOrder, 
  recordPaymentEntry, getCustomerLedger, getInvoicePdfBuffer 
} from './finance.service.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Restrict finance modules to authorized commercial, finance and customer roles
router.use(authorize('Super Admin', 'Admin', 'Finance Manager', 'Sales Manager', 'Sales Executive', 'Customer'));

router.get('/', wrap(async (req, res) => {
  const invoices = await listInvoices(req.query);
  res.json(invoices);
}));

router.get('/invoices', wrap(async (req, res) => {
  const invoices = await listInvoices(req.query);
  res.json(invoices);
}));

router.get('/invoices/:id', wrap(async (req, res) => {
  const inv = await getInvoiceById(req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice not found' });
  res.json(inv);
}));

router.get('/invoices/:id/pdf', wrap(async (req, res) => {
  const buffer = await getInvoicePdfBuffer(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="Invoice-${req.params.id}.pdf"`);
  res.send(buffer);
}));

router.post('/invoices/from-order/:orderId', wrap(async (req, res) => {
  const invoice = await createInvoiceFromOrder(req.params.orderId, req.body, req.user.id);
  res.status(201).json(invoice);
}));

router.post('/payments', wrap(async (req, res) => {
  if (!req.body.invoice_id || !req.body.amount || !req.body.payment_mode) {
    return res.status(400).json({ error: 'invoice_id, amount, and payment_mode are required' });
  }
  const result = await recordPaymentEntry(req.body, req.user.id);
  res.status(201).json(result);
}));

router.get('/ledger/:customerId', wrap(async (req, res) => {
  const ledger = await getCustomerLedger(req.params.customerId);
  res.json(ledger);
}));

export default router;
