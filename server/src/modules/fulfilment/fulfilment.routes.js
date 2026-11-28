import { Router } from 'express';
import { 
  listDeliveryChallans, getDeliveryChallanById, createDeliveryChallan, 
  recordProofOfDelivery, getDeliveryChallanPdfBuffer 
} from './fulfilment.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/challans', wrap(async (req, res) => {
  const challans = await listDeliveryChallans(req.query);
  res.json(challans);
}));

router.get('/challans/:id', wrap(async (req, res) => {
  const challan = await getDeliveryChallanById(req.params.id);
  if (!challan) return res.status(404).json({ error: 'Delivery challan not found' });
  res.json(challan);
}));

router.get('/challans/:id/pdf', wrap(async (req, res) => {
  const buffer = await getDeliveryChallanPdfBuffer(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="Challan-${req.params.id}.pdf"`);
  res.send(buffer);
}));

router.post('/challans', wrap(async (req, res) => {
  if (!req.body.customer_id || !req.body.warehouse_id || !req.body.items?.length) {
    return res.status(400).json({ error: 'Customer, warehouse, and items required' });
  }
  const challan = await createDeliveryChallan(req.body, req.user.id);
  res.status(201).json(challan);
}));

router.post('/challans/:id/pod', wrap(async (req, res) => {
  if (!req.body.received_by_name) {
    return res.status(400).json({ error: 'Receiver name required for Proof of Delivery' });
  }
  const pod = await recordProofOfDelivery(req.params.id, req.body, req.user.id);
  res.status(201).json({ message: 'Proof of Delivery recorded', pod });
}));

export default router;
