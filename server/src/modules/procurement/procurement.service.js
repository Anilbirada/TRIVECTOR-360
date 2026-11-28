import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';
import { recordStockMovement } from '../inventory/inventory.service.js';
import { generatePurchaseOrderPdf } from '../../utils/pdf.js';

export async function listSuppliers({ search }) {
  let sql = `SELECT * FROM suppliers WHERE 1=1`;
  const params = [];
  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (name ILIKE $1 OR supplier_code ILIKE $1 OR contact_name ILIKE $1 OR email ILIKE $1)`;
  }
  sql += ` ORDER BY name ASC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function createSupplier(data) {
  const code = 'SUP-' + String(Math.floor(100 + Math.random() * 900));
  const res = await query(
    `INSERT INTO suppliers (supplier_code, name, contact_name, email, phone, gstin, state_code, address, payment_terms_days)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.supplier_code || code, data.name, data.contact_name, data.email,
      data.phone, data.gstin, data.state_code || '29', data.address, data.payment_terms_days || 30
    ]
  );
  return res.rows[0];
}

export async function listPurchaseRequisitions() {
  const res = await query(`
    SELECT pr.*, u.name as requested_by_name, app.name as approved_by_name,
           count(pri.id)::int as item_count,
           coalesce(sum(pri.estimated_cost), 0)::numeric as total_estimated_cost
    FROM purchase_requisitions pr
    LEFT JOIN users u ON u.id = pr.requested_by
    LEFT JOIN users app ON app.id = pr.approved_by
    LEFT JOIN purchase_requisition_items pri ON pri.requisition_id = pr.id
    GROUP BY pr.id, u.name, app.name
    ORDER BY pr.created_at DESC
  `);
  return res.rows;
}

export async function createPurchaseRequisition(data, userId) {
  return await withTransaction(async (client) => {
    const reqNo = 'PR-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    const prRes = await client.query(
      `INSERT INTO purchase_requisitions (req_no, requested_by, department, priority, status, required_date, notes)
       VALUES ($1, $2, $3, $4, 'Draft', $5, $6)
       RETURNING *`,
      [reqNo, userId, data.department || 'Engineering', data.priority || 'Medium', data.required_date || null, data.notes]
    );
    const pr = prRes.rows[0];

    for (const item of (data.items || [])) {
      await client.query(
        `INSERT INTO purchase_requisition_items (requisition_id, product_id, description, quantity, estimated_cost)
         VALUES ($1, $2, $3, $4, $5)`,
        [pr.id, item.product_id || null, item.description, item.quantity, item.estimated_cost || 0]
      );
    }
    return pr;
  });
}

export async function listPurchaseOrders({ supplierId, status }) {
  let sql = `
    SELECT po.*, s.name as supplier_name, s.contact_name, s.email, s.phone,
           u.name as created_by_name, app.name as approved_by_name
    FROM purchase_orders po
    LEFT JOIN suppliers s ON s.id = po.supplier_id
    LEFT JOIN users u ON u.id = po.created_by
    LEFT JOIN users app ON app.id = po.approved_by
    WHERE 1=1
  `;
  const params = [];

  if (supplierId) {
    params.push(supplierId);
    sql += ` AND po.supplier_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND po.status = $${params.length}`;
  }

  sql += ` ORDER BY po.created_at DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function getPurchaseOrderById(id) {
  const poRes = await query(
    `SELECT po.*, s.name as supplier_name, s.contact_name, s.email, s.phone, s.gstin, s.address, s.state_code,
            u.name as created_by_name, app.name as approved_by_name
     FROM purchase_orders po
     LEFT JOIN suppliers s ON s.id = po.supplier_id
     LEFT JOIN users u ON u.id = po.created_by
     LEFT JOIN users app ON app.id = po.approved_by
     WHERE po.id = $1`,
    [id]
  );
  if (!poRes.rows.length) return null;

  const [items, grns] = await Promise.all([
    query(
      `SELECT poi.*, p.name as product_name, p.sku
       FROM purchase_order_items poi
       LEFT JOIN products p ON p.id = poi.product_id
       WHERE poi.po_id = $1`,
      [id]
    ),
    query(`SELECT * FROM goods_receipt_notes WHERE po_id = $1 ORDER BY received_date DESC`, [id])
  ]);

  return { ...poRes.rows[0], items: items.rows, grns: grns.rows };
}

export async function createPurchaseOrder(data, userId) {
  return await withTransaction(async (client) => {
    const poNo = 'PO-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    let subtotal = 0;
    let taxTotal = 0;

    for (const item of (data.items || [])) {
      const line = Number(item.quantity) * Number(item.unit_price);
      const tax = line * (Number(item.gst_rate || 18) / 100);
      subtotal += line;
      taxTotal += tax;
    }

    const grandTotal = subtotal + taxTotal;

    const poRes = await client.query(
      `INSERT INTO purchase_orders (
        po_no, supplier_id, requisition_id, status, expected_date,
        subtotal, tax_total, grand_total, payment_terms, terms_conditions, created_by
      ) VALUES ($1, $2, $3, 'Draft', $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        poNo, data.supplier_id, data.requisition_id || null, data.expected_date || null,
        subtotal, taxTotal, grandTotal, data.payment_terms || '30 days net',
        data.terms_conditions || 'Material subject to inspection and quality approval at our warehouse.', userId
      ]
    );
    const po = poRes.rows[0];

    for (const item of (data.items || [])) {
      const line = Number(item.quantity) * Number(item.unit_price);
      await client.query(
        `INSERT INTO purchase_order_items (
          po_id, product_id, description, quantity, unit_price, gst_rate, line_total
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [po.id, item.product_id || null, item.description, item.quantity, item.unit_price, item.gst_rate || 18, line]
      );
    }

    return po;
  });
}

/**
 * Creates Goods Receipt Note and automatically updates stock ledger for accepted items!
 */
export async function createGoodsReceiptNote(data, userId) {
  return await withTransaction(async (client) => {
    const grnNo = 'GRN-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    
    const grnRes = await client.query(
      `INSERT INTO goods_receipt_notes (
        grn_no, po_id, supplier_id, warehouse_id, received_date, 
        supplier_challan_no, inspection_status, notes, received_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        grnNo, data.po_id, data.supplier_id, data.warehouse_id, data.received_date || new Date(),
        data.supplier_challan_no, data.inspection_status || 'Passed', data.notes, userId
      ]
    );
    const grn = grnRes.rows[0];

    for (const item of (data.items || [])) {
      await client.query(
        `INSERT INTO grn_items (
          grn_id, po_item_id, product_id, quantity_received, quantity_accepted, quantity_rejected, rejection_reason
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          grn.id, item.po_item_id || null, item.product_id, item.quantity_received,
          item.quantity_accepted, item.quantity_rejected || 0, item.rejection_reason || null
        ]
      );

      // If accepted quantity > 0 and linked to a product, post to stock ledger!
      if (item.product_id && Number(item.quantity_accepted) > 0) {
        await recordStockMovement({
          productId: item.product_id,
          warehouseId: data.warehouse_id,
          movementType: 'IN_PURCHASE',
          quantity: Number(item.quantity_accepted),
          referenceType: 'GRN',
          referenceId: grn.id,
          notes: `Goods received against GRN ${grn.grn_no} (PO #${data.po_id})`,
          userId,
          dbClient: client
        });

        // Update received quantity on PO item if linked
        if (item.po_item_id) {
          await client.query(
            `UPDATE purchase_order_items 
             SET received_qty = received_qty + $1 
             WHERE id = $2`,
            [item.quantity_accepted, item.po_item_id]
          );
        }
      }
    }

    // Check if PO is fully received
    if (data.po_id) {
      const remaining = await client.query(
        `SELECT sum(quantity - received_qty)::numeric as rem FROM purchase_order_items WHERE po_id = $1`,
        [data.po_id]
      );
      const isComplete = Number(remaining.rows[0]?.rem || 0) <= 0;
      await client.query(
        `UPDATE purchase_orders SET status = $1 WHERE id = $2`,
        [isComplete ? 'Completed' : 'Partial Received', data.po_id]
      );
    }

    return grn;
  });
}

export async function getPurchaseOrderPdfBuffer(id) {
  const po = await getPurchaseOrderById(id);
  if (!po) throw new Error('Purchase Order not found');
  return await generatePurchaseOrderPdf(po, po.items, po);
}
