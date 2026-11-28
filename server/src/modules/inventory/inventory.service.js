import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';

export async function listProducts({ search, category, brand, lowStock, page = 1, limit = 100 }) {
  let sql = `
    SELECT p.*, 
           coalesce(sum(ws.stock_qty), p.stock_qty) as total_warehouse_stock,
           coalesce(sum(ws.reserved_qty), 0) as total_reserved_stock
    FROM products p
    LEFT JOIN warehouse_stock ws ON ws.product_id = p.id
    WHERE 1=1
  `;
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length} OR p.brand ILIKE $${params.length} OR p.category ILIKE $${params.length})`;
  }
  if (category) {
    params.push(category);
    sql += ` AND p.category = $${params.length}`;
  }
  if (brand) {
    params.push(brand);
    sql += ` AND p.brand = $${params.length}`;
  }
  if (lowStock === 'true' || lowStock === true) {
    sql += ` AND p.stock_qty <= p.reorder_level`;
  }

  sql += ` GROUP BY p.id ORDER BY p.name ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, (page - 1) * limit);

  const res = await query(sql, params);
  const countRes = await query('SELECT count(*)::int as total FROM products');
  return { products: res.rows, total: countRes.rows[0].total };
}

export async function getProductById(id) {
  const pRes = await query(`SELECT * FROM products WHERE id = $1`, [id]);
  if (!pRes.rows.length) return null;

  const [warehouseStock, recentMovements] = await Promise.all([
    query(
      `SELECT ws.*, w.name as warehouse_name, w.code as warehouse_code 
       FROM warehouse_stock ws 
       JOIN warehouses w ON w.id = ws.warehouse_id 
       WHERE ws.product_id = $1`,
      [id]
    ),
    query(
      `SELECT sm.*, w.name as warehouse_name, u.name as created_by_name
       FROM stock_movements sm
       LEFT JOIN warehouses w ON w.id = sm.warehouse_id
       LEFT JOIN users u ON u.id = sm.created_by
       WHERE sm.product_id = $1
       ORDER BY sm.created_at DESC LIMIT 25`,
      [id]
    )
  ]);

  return {
    ...pRes.rows[0],
    warehouse_breakdown: warehouseStock.rows,
    recent_movements: recentMovements.rows
  };
}

export async function createProduct(data) {
  const res = await query(
    `INSERT INTO products (
      sku, name, category, brand, description, unit,
      selling_price, purchase_price, gst_rate, stock_qty, reorder_level, hsn_sac, specifications
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0, $10, $11, $12)
    RETURNING *`,
    [
      data.sku, data.name, data.category || 'General', data.brand || 'Trivector',
      data.description, data.unit || 'Nos', data.selling_price || 0,
      data.purchase_price || 0, data.gst_rate || 18, data.reorder_level || 5,
      data.hsn_sac || '8504', JSON.stringify(data.specifications || {})
    ]
  );
  return res.rows[0];
}

export async function updateProduct(id, data) {
  const fields = ['name', 'category', 'brand', 'description', 'unit', 'selling_price', 'purchase_price', 'gst_rate', 'reorder_level', 'hsn_sac', 'active'];
  const updates = [];
  const vals = [];

  for (const f of fields) {
    if (data[f] !== undefined) {
      vals.push(data[f]);
      updates.push(`"${f}" = $${vals.length}`);
    }
  }

  if (data.specifications) {
    vals.push(JSON.stringify(data.specifications));
    updates.push(`"specifications" = $${vals.length}`);
  }

  if (!updates.length) return (await query('SELECT * FROM products WHERE id = $1', [id])).rows[0];
  vals.push(id);

  const res = await query(
    `UPDATE products SET ${updates.join(', ')} WHERE id = $${vals.length} RETURNING *`,
    vals
  );
  return res.rows[0];
}

export async function listWarehouses() {
  const res = await query(`
    SELECT w.*, 
           count(DISTINCT ws.product_id)::int as distinct_skus,
           coalesce(sum(ws.stock_qty), 0)::numeric as total_units
    FROM warehouses w
    LEFT JOIN warehouse_stock ws ON ws.warehouse_id = w.id
    GROUP BY w.id
    ORDER BY w.code ASC
  `);
  return res.rows;
}

/**
 * Core Stock Ledger Transaction Engine
 * Prevents negative stock, uses SELECT FOR UPDATE row locking, creates permanent ledger entry.
 */
export async function recordStockMovement({
  productId,
  warehouseId,
  movementType,
  quantity,
  unitCost = 0,
  referenceType = null,
  referenceId = null,
  notes = '',
  userId = null,
  dbClient = null
}) {
  const runner = async (client) => {
    // 1. Lock product row to prevent race conditions
    const pRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId]);
    if (!pRes.rows.length) throw new Error('Product not found in catalogue');
    const product = pRes.rows[0];

    // 2. Lock or insert warehouse stock record
    const wsRes = await client.query(
      'SELECT * FROM warehouse_stock WHERE warehouse_id = $1 AND product_id = $2 FOR UPDATE',
      [warehouseId, productId]
    );

    let currentWhStock = 0;
    if (wsRes.rows.length) {
      currentWhStock = Number(wsRes.rows[0].stock_qty);
    } else {
      await client.query(
        'INSERT INTO warehouse_stock (warehouse_id, product_id, stock_qty, reserved_qty) VALUES ($1, $2, 0, 0)',
        [warehouseId, productId]
      );
    }

    const qtyChange = Number(quantity);
    const newWhStock = currentWhStock + qtyChange;
    const newTotalStock = Number(product.stock_qty) + qtyChange;

    // Check negative stock prevention (unless adjustment/allowance)
    if (newWhStock < 0) {
      throw new Error(`Insufficient stock in warehouse: available ${currentWhStock}, requested deduction ${Math.abs(qtyChange)}`);
    }

    // 3. Update warehouse stock
    await client.query(
      'UPDATE warehouse_stock SET stock_qty = $1 WHERE warehouse_id = $2 AND product_id = $3',
      [newWhStock, warehouseId, productId]
    );

    // 4. Update overall master product stock
    await client.query(
      'UPDATE products SET stock_qty = $1 WHERE id = $2',
      [newTotalStock, productId]
    );

    // 5. Generate unique ledger movement ID
    const movNo = 'STK-' + Date.now().toString(36).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);

    // 6. Insert permanent stock movement ledger record
    const movRes = await client.query(
      `INSERT INTO stock_movements (
        movement_no, product_id, warehouse_id, movement_type, quantity, 
        unit_cost, balance_after, reference_type, reference_id, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        movNo, productId, warehouseId, movementType, qtyChange, 
        unitCost || product.purchase_price, newWhStock, referenceType, referenceId, notes, userId
      ]
    );

    return {
      movement: movRes.rows[0],
      newWarehouseStock: newWhStock,
      newTotalStock
    };
  };

  if (dbClient) {
    return await runner(dbClient);
  }
  return await withTransaction(runner);
}

export async function transferStock({ productId, fromWarehouseId, toWarehouseId, quantity, notes, userId }) {
  return await withTransaction(async (client) => {
    const qty = Math.abs(Number(quantity));
    // Step 1: Out from source
    await recordStockMovement({
      productId,
      warehouseId: fromWarehouseId,
      movementType: 'TRANSFER_OUT',
      quantity: -qty,
      notes: `Transferred to warehouse ${toWarehouseId}. ${notes || ''}`,
      userId
    });

    // Step 2: In to destination
    await recordStockMovement({
      productId,
      warehouseId: toWarehouseId,
      movementType: 'TRANSFER_IN',
      quantity: qty,
      notes: `Transferred from warehouse ${fromWarehouseId}. ${notes || ''}`,
      userId
    });

    return { success: true, transferredQty: qty };
  });
}

export async function getInventoryValuation() {
  const res = await query(`
    SELECT 
      count(id)::int as total_products,
      coalesce(sum(stock_qty), 0)::numeric as total_units_in_stock,
      coalesce(sum(stock_qty * purchase_price), 0)::numeric as total_cost_valuation,
      coalesce(sum(stock_qty * selling_price), 0)::numeric as total_retail_valuation,
      count(id) FILTER (WHERE stock_qty <= reorder_level)::int as low_stock_count
    FROM products
    WHERE active = true
  `);
  return res.rows[0];
}

export async function listStockLedger({ productId, warehouseId, movementType, limit = 100 }) {
  let sql = `
    SELECT sm.*, p.name as product_name, p.sku, w.name as warehouse_name, u.name as created_by_name
    FROM stock_movements sm
    JOIN products p ON p.id = sm.product_id
    JOIN warehouses w ON w.id = sm.warehouse_id
    LEFT JOIN users u ON u.id = sm.created_by
    WHERE 1=1
  `;
  const params = [];

  if (productId) {
    params.push(productId);
    sql += ` AND sm.product_id = $${params.length}`;
  }
  if (warehouseId) {
    params.push(warehouseId);
    sql += ` AND sm.warehouse_id = $${params.length}`;
  }
  if (movementType) {
    params.push(movementType);
    sql += ` AND sm.movement_type = $${params.length}`;
  }

  sql += ` ORDER BY sm.created_at DESC LIMIT $${params.length + 1}`;
  params.push(limit);

  const res = await query(sql, params);
  return res.rows;
}
