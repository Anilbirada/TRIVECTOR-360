import { Router } from 'express';
import { 
  listProducts, getProductById, createProduct, updateProduct, 
  listWarehouses, recordStockMovement, transferStock, 
  getInventoryValuation, listStockLedger 
} from './inventory.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/products', wrap(async (req, res) => {
  const data = await listProducts(req.query);
  res.json(data);
}));

router.get('/products/:id', wrap(async (req, res) => {
  const prod = await getProductById(req.params.id);
  if (!prod) return res.status(404).json({ error: 'Product not found' });
  res.json(prod);
}));

router.post('/products', wrap(async (req, res) => {
  if (!req.body.sku || !req.body.name) {
    return res.status(400).json({ error: 'SKU and product name are required' });
  }
  const prod = await createProduct(req.body);
  res.status(201).json(prod);
}));

router.patch('/products/:id', wrap(async (req, res) => {
  const updated = await updateProduct(req.params.id, req.body);
  res.json(updated);
}));

router.get('/warehouses', wrap(async (_req, res) => {
  const warehouses = await listWarehouses();
  res.json(warehouses);
}));

router.get('/valuation', wrap(async (_req, res) => {
  const valuation = await getInventoryValuation();
  res.json(valuation);
}));

router.get('/ledger', wrap(async (req, res) => {
  const ledger = await listStockLedger(req.query);
  res.json(ledger);
}));

router.post('/movements', wrap(async (req, res) => {
  const { productId, warehouseId, movementType, quantity, unitCost, notes } = req.body;
  if (!productId || !warehouseId || !movementType || quantity === undefined) {
    return res.status(400).json({ error: 'productId, warehouseId, movementType, and quantity are required' });
  }
  const result = await recordStockMovement({
    productId,
    warehouseId,
    movementType,
    quantity,
    unitCost,
    notes,
    userId: req.user.id
  });
  res.status(201).json(result);
}));

router.post('/transfer', wrap(async (req, res) => {
  const { productId, fromWarehouseId, toWarehouseId, quantity, notes } = req.body;
  if (!productId || !fromWarehouseId || !toWarehouseId || !quantity) {
    return res.status(400).json({ error: 'productId, fromWarehouseId, toWarehouseId, and quantity required' });
  }
  const result = await transferStock({
    productId,
    fromWarehouseId,
    toWarehouseId,
    quantity,
    notes,
    userId: req.user.id
  });
  res.status(200).json(result);
}));

export default router;
