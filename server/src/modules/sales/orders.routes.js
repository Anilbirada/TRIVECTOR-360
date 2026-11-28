import { Router } from 'express';
import { 
  listOrders, getOrderById, createDirectOrder, 
  updateOrderStatus, addOrderComment 
} from './orders.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/', wrap(async (req, res) => {
  const data = await listOrders(req.query);
  res.json(data);
}));

router.get('/:id', wrap(async (req, res) => {
  const order = await getOrderById(req.params.id, req.user?.role);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
}));

router.post('/', wrap(async (req, res) => {
  if (!req.body.customer_id || !req.body.items?.length) {
    return res.status(400).json({ error: 'Customer and items required' });
  }
  const order = await createDirectOrder(req.body, req.user.id);
  res.status(201).json(order);
}));

router.patch('/:id/status', wrap(async (req, res) => {
  const { status, note, visible_to_customer } = req.body;
  if (!status) return res.status(400).json({ error: 'Status is required' });
  const updated = await updateOrderStatus(req.params.id, { status, note, visible_to_customer }, req.user.id);
  res.json(updated);
}));

router.post('/:id/comments', wrap(async (req, res) => {
  if (!req.body.message) return res.status(400).json({ error: 'Comment message is required' });
  const comment = await addOrderComment(req.params.id, req.body, req.user.id);
  res.status(201).json(comment);
}));

export default router;
