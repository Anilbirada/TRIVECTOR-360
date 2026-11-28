import { query } from '../../db.js';

export async function getDashboardKpis() {
  const [leads, orders, quotes, invoices, attendance, stock, projects, service] = await Promise.all([
    query(`
      SELECT count(*)::int as total,
             count(*) FILTER(WHERE stage NOT IN ('Won','Lost'))::int as open,
             count(*) FILTER(WHERE stage='Won')::int as won,
             coalesce(sum(estimated_value), 0)::numeric as pipeline
      FROM leads
    `),
    query(`
      SELECT count(*)::int as total,
             count(*) FILTER(WHERE status NOT IN ('Delivered','Cancelled'))::int as active,
             coalesce(sum(grand_total), 0)::numeric as total_value
      FROM orders
    `),
    query(`
      SELECT count(*)::int as total,
             count(*) FILTER(WHERE status IN ('Draft', 'Sent', 'Approved'))::int as pending_value,
             count(*) FILTER(WHERE status='Accepted')::int as accepted_count
      FROM quotations
    `),
    query(`
      SELECT count(*)::int as total,
             coalesce(sum(grand_total), 0)::numeric as billed,
             coalesce(sum(amount_paid), 0)::numeric as collected,
             coalesce(sum(grand_total - amount_paid) FILTER(WHERE status != 'Paid'), 0)::numeric as outstanding
      FROM invoices
    `),
    query(`
      SELECT count(*)::int as present_today
      FROM attendance
      WHERE work_date = CURRENT_DATE AND status = 'Present'
    `),
    query(`
      SELECT count(*)::int as low_stock,
             coalesce(sum(stock_qty * purchase_price), 0)::numeric as valuation
      FROM products
      WHERE stock_qty <= reorder_level AND active = true
    `),
    query(`
      SELECT count(*)::int as active_projects,
             coalesce(avg(progress_pct), 0)::int as avg_progress
      FROM projects
      WHERE status NOT IN ('Completed', 'Cancelled')
    `),
    query(`
      SELECT count(*)::int as open_tickets,
             count(*) FILTER(WHERE priority = 'Critical' OR priority = 'High')::int as critical_tickets
      FROM service_tickets
      WHERE status NOT IN ('Resolved', 'Closed')
    `)
  ]);

  return {
    leads: leads.rows[0],
    orders: orders.rows[0],
    quotations: quotes.rows[0],
    finance: invoices.rows[0],
    attendance: attendance.rows[0],
    inventory: stock.rows[0],
    projects: projects.rows[0],
    service: service.rows[0]
  };
}

export async function getMonthlyRevenueChart() {
  const res = await query(`
    SELECT to_char(invoice_date, 'Mon YYYY') as month,
           to_char(invoice_date, 'YYYY-MM') as sort_key,
           coalesce(sum(grand_total), 0)::numeric as billed,
           coalesce(sum(amount_paid), 0)::numeric as collected
    FROM invoices
    WHERE invoice_date >= CURRENT_DATE - interval '6 months'
    GROUP BY to_char(invoice_date, 'Mon YYYY'), to_char(invoice_date, 'YYYY-MM')
    ORDER BY sort_key ASC
  `);
  return res.rows;
}

export async function getTopSellingProducts() {
  const res = await query(`
    SELECT p.name, p.sku, p.brand,
           sum(oi.quantity)::numeric as units_sold,
           sum(oi.line_total)::numeric as total_revenue
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    GROUP BY p.id, p.name, p.sku, p.brand
    ORDER BY total_revenue DESC
    LIMIT 6
  `);
  return res.rows;
}
