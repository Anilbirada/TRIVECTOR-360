import { query } from '../../db.js';

/**
 * RAG Knowledge Base Retrieval:
 * Searches `ai_documents` and `ai_document_chunks` using PostgreSQL full-text / trigram matching
 * and returns grounded text chunks with citations.
 */
export async function retrieveRelevantKnowledge(searchQuery, limit = 4) {
  const words = searchQuery.split(/\s+/).filter(w => w.length > 2);
  if (!words.length) return [];

  // Match against document title, category, and chunk content
  const res = await query(
    `SELECT d.title, d.category, d.filename, c.chunk_text, c.chunk_index
     FROM ai_document_chunks c
     JOIN ai_documents d ON d.id = c.document_id
     WHERE c.chunk_text ILIKE ANY($1) OR d.title ILIKE ANY($1)
     LIMIT $2`,
    [words.map(w => `%${w}%`), limit]
  );

  return res.rows.map(r => ({
    title: r.title,
    category: r.category,
    source: `${r.title} (${r.filename}, Section ${r.chunk_index + 1})`,
    content: r.chunk_text
  }));
}

/**
 * Business Intelligence Query Execution
 * Retrieves real business data from actual database tables.
 */
export async function executeBiQuery(intent) {
  const lower = intent.toLowerCase();

  if (lower.includes('revenue') || lower.includes('sales')) {
    const res = await query(`
      SELECT coalesce(sum(grand_total), 0)::numeric as total_revenue,
             coalesce(sum(amount_paid), 0)::numeric as total_collected,
             count(id)::int as invoice_count
      FROM invoices
    `);
    const topProds = await query(`
      SELECT p.name, sum(oi.quantity)::numeric as units_sold, sum(oi.line_total)::numeric as revenue
      FROM order_items oi
      JOIN products p ON p.id = oi.product_id
      GROUP BY p.name ORDER BY revenue DESC LIMIT 3
    `);
    return {
      type: 'revenue_kpi',
      data: res.rows[0],
      topProducts: topProds.rows
    };
  }

  if (lower.includes('delayed') || lower.includes('pending') || lower.includes('orders')) {
    const res = await query(`
      SELECT o.order_no, c.company_name, o.status, o.promised_date, o.grand_total
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      WHERE o.status NOT IN ('Delivered', 'Cancelled')
      ORDER BY o.promised_date ASC NULLS LAST LIMIT 5
    `);
    return { type: 'orders_status', activeOrders: res.rows };
  }

  if (lower.includes('low stock') || lower.includes('reorder') || lower.includes('inventory')) {
    const res = await query(`
      SELECT sku, name, brand, stock_qty, reorder_level
      FROM products
      WHERE stock_qty <= reorder_level AND active = true
      ORDER BY stock_qty ASC LIMIT 5
    `);
    return { type: 'low_stock_alert', items: res.rows };
  }

  if (lower.includes('outstanding') || lower.includes('payment') || lower.includes('due')) {
    const res = await query(`
      SELECT c.company_name, i.invoice_no, i.due_date, (i.grand_total - i.amount_paid)::numeric as balance_due
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      WHERE i.status != 'Paid'
      ORDER BY balance_due DESC LIMIT 5
    `);
    return { type: 'outstanding_receivables', receivables: res.rows };
  }

  if (lower.includes('lead') || lower.includes('conversion') || lower.includes('crm')) {
    const res = await query(`
      SELECT stage, count(*)::int as count, sum(estimated_value)::numeric as pipeline_value
      FROM leads
      GROUP BY stage
    `);
    return { type: 'crm_pipeline', stages: res.rows };
  }

  return null;
}

/**
 * Master AI Assistant Pipeline
 */
export async function processAiRequest({ mode = 'Technical', message, context = '' }, userId) {
  let sources = [];
  let answer = '';
  let configured = false;

  // 1. RAG retrieval for Technical Q&A and Document Search
  if (['Technical', 'DocSearch', 'Sales'].includes(mode)) {
    sources = await retrieveRelevantKnowledge(message);
  }

  // 2. Real BI data execution if BI mode or question asks for business metrics
  let biResult = null;
  if (mode === 'BI' || /revenue|orders|stock|leads|outstanding/i.test(message)) {
    biResult = await executeBiQuery(message);
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (apiKey) {
    try {
      configured = true;
      let systemPrompt = `You are Trivector 360 Industrial AI Assistant for Trivector Solutions (industrial automation, AC drives, PLCs, HMIs, robotics, control panels).
Always provide accurate, grounded technical and business answers.
Never invent specifications, pinouts or fake pricing. Cite sources where available.`;

      let userContent = `Mode: ${mode}\nUser Request: ${message}\n`;
      if (sources.length) {
        userContent += `\nGrounding Knowledge Base:\n` + sources.map((s, i) => `[Citation ${i + 1}: ${s.source}]\n${s.content}`).join('\n\n');
      }
      if (biResult) {
        userContent += `\nReal Database Business Data:\n${JSON.stringify(biResult, null, 2)}`;
      }

      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
          ],
          temperature: 0.2
        })
      });

      const data = await resp.json();
      if (resp.ok && data.choices?.[0]?.message?.content) {
        answer = data.choices[0].message.content;
      } else {
        throw new Error(data.error?.message || 'OpenAI API request failed');
      }
    } catch (err) {
      console.warn('OpenAI call failed, falling back to local deterministic engine:', err.message);
    }
  }

  // Grounded Deterministic Fallback if API key is not supplied or network offline
  if (!answer) {
    if (sources.length) {
      answer = `Based on Trivector Solutions technical documentation:\n\n${sources.map(s => `📌 **${s.source}**:\n${s.content}`).join('\n\n')}`;
    } else if (biResult) {
      if (biResult.type === 'revenue_kpi') {
        answer = `📊 **Revenue Performance Summary**:\n- Total Invoiced Revenue: ₹${Number(biResult.data.total_revenue).toLocaleString('en-IN')}\n- Total Collected: ₹${Number(biResult.data.total_collected).toLocaleString('en-IN')}\n\nTop Products:\n` +
          biResult.topProducts.map(p => `- ${p.name}: ₹${Number(p.revenue).toLocaleString('en-IN')} (${p.units_sold} units)`).join('\n');
      } else if (biResult.type === 'orders_status') {
        answer = `📦 **Active Production & Delivery Orders**:\n` +
          biResult.activeOrders.map(o => `- Order ${o.order_no} (${o.company_name}): Status **${o.status}**, Value ₹${Number(o.grand_total).toLocaleString('en-IN')}, Promised: ${o.promised_date ? new Date(o.promised_date).toLocaleDateString('en-IN') : 'TBD'}`).join('\n');
      } else if (biResult.type === 'low_stock_alert') {
        answer = `⚠️ **Critical Low Stock Inventory Alert**:\n` +
          biResult.items.map(i => `- ${i.sku} (${i.name}): Current Stock ${i.stock_qty} (Reorder threshold: ${i.reorder_level})`).join('\n');
      } else if (biResult.type === 'outstanding_receivables') {
        answer = `💰 **Outstanding Receivables**:\n` +
          biResult.receivables.map(r => `- ${r.company_name} (Invoice ${r.invoice_no}): Due ₹${Number(r.balance_due).toLocaleString('en-IN')}`).join('\n');
      } else if (biResult.type === 'crm_pipeline') {
        answer = `🎯 **CRM Pipeline Distribution**:\n` +
          biResult.stages.map(s => `- Stage ${s.stage}: ${s.count} leads (Est. Value ₹${Number(s.pipeline_value || 0).toLocaleString('en-IN')})`).join('\n');
      }
    } else {
      answer = `I am your Trivector 360 Industrial AI Copilot. You can ask me technical questions regarding VFDs, PLCs, Servos, Control Panel testing SOPs, or request real-time business metrics on revenue, delayed orders, and stock levels.`;
    }
  }

  // 3. Log query to audit log
  await query(
    `INSERT INTO ai_query_logs (user_id, capability, query, response, sources)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, mode, message, answer, JSON.stringify(sources)]
  );

  return {
    answer,
    sources,
    biData: biResult,
    configured
  };
}

export async function listAiDocuments() {
  const res = await query(`
    SELECT d.*, u.name as uploaded_by_name,
           count(c.id)::int as chunk_count
    FROM ai_documents d
    LEFT JOIN users u ON u.id = d.uploaded_by
    LEFT JOIN ai_document_chunks c ON c.document_id = d.id
    GROUP BY d.id, u.name
    ORDER BY d.created_at DESC
  `);
  return res.rows;
}

export async function addAiDocument({ title, category, filename, content_text }, userId) {
  const docRes = await query(
    `INSERT INTO ai_documents (title, category, filename, content_text, uploaded_by)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [title, category || 'Technical Manual', filename || `${title}.pdf`, content_text, userId]
  );
  const doc = docRes.rows[0];

  // Split text into ~500 character chunks
  const chunkSize = 500;
  let idx = 0;
  for (let i = 0; i < content_text.length; i += chunkSize) {
    const chunk = content_text.substring(i, i + chunkSize);
    await query(
      `INSERT INTO ai_document_chunks (document_id, chunk_index, chunk_text)
       VALUES ($1, $2, $3)`,
      [doc.id, idx++, chunk]
    );
  }

  return doc;
}
