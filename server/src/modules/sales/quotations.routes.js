import { Router } from 'express';
import { 
  listQuotations, getQuotationById, createQuotation, 
  updateQuotationStatus, convertQuotationToOrder, getQuotationPdfBuffer 
} from './quotations.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/', wrap(async (req, res) => {
  const data = await listQuotations(req.query);
  res.json(data);
}));

router.get('/:id', wrap(async (req, res) => {
  const quote = await getQuotationById(req.params.id);
  if (!quote) return res.status(404).json({ error: 'Quotation not found' });
  res.json(quote);
}));

router.get('/:id/pdf', wrap(async (req, res) => {
  const buffer = await getQuotationPdfBuffer(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="Quotation-${req.params.id}.pdf"`);
  res.send(buffer);
}));

router.post('/', wrap(async (req, res) => {
  if (!req.body.customer_id || !req.body.items?.length) {
    return res.status(400).json({ error: 'Customer and at least one line item required' });
  }
  const quote = await createQuotation(req.body, req.user.id);
  res.status(201).json(quote);
}));

router.patch('/:id/status', wrap(async (req, res) => {
  const { status, rejection_reason } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });
  const updated = await updateQuotationStatus(req.params.id, { status, rejection_reason }, req.user.id);
  res.json(updated);
}));

router.post('/:id/convert-to-order', wrap(async (req, res) => {
  const order = await convertQuotationToOrder(req.params.id, req.user.id);
  res.status(201).json({ message: 'Quotation successfully converted to order', order });
}));

export default router;
