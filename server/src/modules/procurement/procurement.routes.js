import { Router } from 'express';
import { 
  listSuppliers, createSupplier, listPurchaseRequisitions, 
  createPurchaseRequisition, listPurchaseOrders, getPurchaseOrderById, 
  createPurchaseOrder, createGoodsReceiptNote, getPurchaseOrderPdfBuffer 
} from './procurement.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/suppliers', wrap(async (req, res) => {
  const suppliers = await listSuppliers(req.query);
  res.json(suppliers);
}));

router.post('/suppliers', wrap(async (req, res) => {
  if (!req.body.name) return res.status(400).json({ error: 'Supplier name is required' });
  const supplier = await createSupplier(req.body);
  res.status(201).json(supplier);
}));

router.get('/requisitions', wrap(async (_req, res) => {
  const reqs = await listPurchaseRequisitions();
  res.json(reqs);
}));

router.post('/requisitions', wrap(async (req, res) => {
  if (!req.body.items?.length) return res.status(400).json({ error: 'Requisition items required' });
  const reqItem = await createPurchaseRequisition(req.body, req.user.id);
  res.status(201).json(reqItem);
}));

router.get('/orders', wrap(async (req, res) => {
  const orders = await listPurchaseOrders(req.query);
  res.json(orders);
}));

router.get('/orders/:id', wrap(async (req, res) => {
  const po = await getPurchaseOrderById(req.params.id);
  if (!po) return res.status(404).json({ error: 'Purchase Order not found' });
  res.json(po);
}));

router.get('/orders/:id/pdf', wrap(async (req, res) => {
  const buffer = await getPurchaseOrderPdfBuffer(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="PO-${req.params.id}.pdf"`);
  res.send(buffer);
}));

router.post('/orders', wrap(async (req, res) => {
  if (!req.body.supplier_id || !req.body.items?.length) {
    return res.status(400).json({ error: 'Supplier and at least one item required' });
  }
  const po = await createPurchaseOrder(req.body, req.user.id);
  res.status(201).json(po);
}));

router.post('/grn', wrap(async (req, res) => {
  if (!req.body.warehouse_id || !req.body.items?.length) {
    return res.status(400).json({ error: 'Warehouse and items required' });
  }
  const grn = await createGoodsReceiptNote(req.body, req.user.id);
  res.status(201).json({ message: 'GRN created and stock ledger updated', grn });
}));

export default router;
