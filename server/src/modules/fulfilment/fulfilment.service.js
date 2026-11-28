import { query } from '../../db.js';
import { withTransaction } from '../../db/transaction.js';
import { recordStockMovement } from '../inventory/inventory.service.js';
import { generateDeliveryChallanPdf } from '../../utils/pdf.js';

export async function listDeliveryChallans({ customerId, orderId, status }) {
  let sql = `
    SELECT dc.*, c.company_name as customer_name, c.contact_name, c.phone,
           w.name as warehouse_name, o.order_no, u.name as created_by_name,
           (SELECT count(*)::int FROM delivery_challan_items WHERE challan_id = dc.id) as item_count
    FROM delivery_challans dc
    LEFT JOIN customers c ON c.id = dc.customer_id
    LEFT JOIN warehouses w ON w.id = dc.warehouse_id
    LEFT JOIN orders o ON o.id = dc.order_id
    LEFT JOIN users u ON u.id = dc.created_by
    WHERE 1=1
  `;
  const params = [];

  if (customerId) {
    params.push(customerId);
    sql += ` AND dc.customer_id = $${params.length}`;
  }
  if (orderId) {
    params.push(orderId);
    sql += ` AND dc.order_id = $${params.length}`;
  }
  if (status) {
    params.push(status);
    sql += ` AND dc.status = $${params.length}`;
  }

  sql += ` ORDER BY dc.dispatch_date DESC`;
  const res = await query(sql, params);
  return res.rows;
}

export async function getDeliveryChallanById(id) {
  const dcRes = await query(
    `SELECT dc.*, c.company_name as customer_name, c.contact_name, c.email, c.phone, c.shipping_address, c.gstin,
            w.name as warehouse_name, o.order_no, u.name as created_by_name
     FROM delivery_challans dc
     LEFT JOIN customers c ON c.id = dc.customer_id
     LEFT JOIN warehouses w ON w.id = dc.warehouse_id
     LEFT JOIN orders o ON o.id = dc.order_id
     LEFT JOIN users u ON u.id = dc.created_by
     WHERE dc.id = $1`,
    [id]
  );
  if (!dcRes.rows.length) return null;

  const [items, proofs] = await Promise.all([
    query(
      `SELECT dci.*, p.name as product_name, p.sku
       FROM delivery_challan_items dci
       LEFT JOIN products p ON p.id = dci.product_id
       WHERE dci.challan_id = $1`,
      [id]
    ),
    query(`SELECT * FROM delivery_proofs WHERE challan_id = $1`, [id])
  ]);

  return { ...dcRes.rows[0], items: items.rows, proofs: proofs.rows };
}

export async function createDeliveryChallan(data, userId) {
  return await withTransaction(async (client) => {
    const challanNo = 'DC-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
    
    const dcRes = await client.query(
      `INSERT INTO delivery_challans (
        challan_no, order_id, customer_id, warehouse_id, transporter_name,
        vehicle_no, tracking_no, eway_bill_no, dispatch_date, estimated_delivery_date, status, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Dispatched', $11, $12)
      RETURNING *`,
      [
        challanNo, data.order_id, data.customer_id, data.warehouse_id, data.transporter_name,
        data.vehicle_no, data.tracking_no, data.eway_bill_no, data.dispatch_date || new Date(),
        data.estimated_delivery_date || null, data.notes, userId
      ]
    );
    const challan = dcRes.rows[0];

    for (const item of (data.items || [])) {
      await client.query(
        `INSERT INTO delivery_challan_items (challan_id, order_item_id, product_id, quantity, serial_numbers)
         VALUES ($1, $2, $3, $4, $5)`,
        [challan.id, item.order_item_id || null, item.product_id, item.quantity, item.serial_numbers || null]
      );

      // Deduct stock from warehouse through permanent stock ledger
      if (item.product_id && Number(item.quantity) > 0) {
        await recordStockMovement({
          productId: item.product_id,
          warehouseId: data.warehouse_id,
          movementType: 'OUT_DISPATCH',
          quantity: -Math.abs(Number(item.quantity)),
          referenceType: 'CHALLAN',
          referenceId: challan.id,
          notes: `Dispatched against Delivery Challan ${challan.challan_no} (Order #${data.order_id})`,
          userId,
          dbClient: client
        });
      }
    }

    // Update sales order status to Dispatched and add event
    if (data.order_id) {
      await client.query(
        `UPDATE orders SET status = 'Dispatched', updated_at = now() WHERE id = $1`,
        [data.order_id]
      );
      await client.query(
        `INSERT INTO order_events (order_id, status, note, created_by)
         VALUES ($1, 'Dispatched', $2, $3)`,
        [data.order_id, `Materials dispatched via ${data.transporter_name || 'courier'} (Challan: ${challan.challan_no})`, userId]
      );
    }

    return challan;
  });
}

export async function recordProofOfDelivery(challanId, { received_by_name, photo_url, notes }, userId) {
  return await withTransaction(async (client) => {
    const dcRes = await client.query('SELECT * FROM delivery_challans WHERE id = $1', [challanId]);
    if (!dcRes.rows.length) throw new Error('Challan not found');
    const challan = dcRes.rows[0];

    const podRes = await client.query(
      `INSERT INTO delivery_proofs (challan_id, received_by_name, received_at, photo_url, notes, confirmed_by)
       VALUES ($1, $2, now(), $3, $4, $5)
       RETURNING *`,
      [challanId, received_by_name, photo_url || null, notes || null, userId]
    );

    await client.query(`UPDATE delivery_challans SET status = 'Delivered' WHERE id = $1`, [challanId]);

    // Update order status if all challans are delivered
    if (challan.order_id) {
      await client.query(`UPDATE orders SET status = 'Delivered', updated_at = now() WHERE id = $1`, [challan.order_id]);
      await client.query(
        `INSERT INTO order_events (order_id, status, note, created_by)
         VALUES ($1, 'Delivered', $2, $3)`,
        [challan.order_id, `Consignment delivered to and acknowledged by ${received_by_name}`, userId]
      );
    }

    return podRes.rows[0];
  });
}

export async function getDeliveryChallanPdfBuffer(id) {
  const dc = await getDeliveryChallanById(id);
  if (!dc) throw new Error('Delivery challan not found');
  return await generateDeliveryChallanPdf(dc, dc.items, dc);
}
