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
 * Retrieves real business data from actual database tables with RBAC enforcement.
 */
export async function executeBiQuery(intent, user = {}) {
  const lower = intent.toLowerCase();
  const role = user?.role || 'Employee';

  // 1. Role-based security for financial metrics
  const isFinanceRestricted = ['Worker', 'Designer', 'Customer'].includes(role);
  if ((lower.includes('revenue') || lower.includes('sales') || lower.includes('outstanding') || lower.includes('receivable') || lower.includes('profit')) && isFinanceRestricted) {
    if (role === 'Customer' && user.customerId) {
      const res = await query(`
        SELECT invoice_no, due_date, grand_total, amount_paid, status, (grand_total - amount_paid)::numeric as balance_due
        FROM invoices
        WHERE customer_id = $1
        ORDER BY due_date ASC LIMIT 5
      `, [user.customerId]);
      return { type: 'customer_invoices', invoices: res.rows };
    }
    return {
      type: 'permission_denied',
      message: 'Access to enterprise financial and commercial revenue records is restricted. Workers and Designers are not authorized to access company financial data.'
    };
  }

  // 2. Revenue & Sales (Authorized roles)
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

  // 3. Orders (Customer-isolated or Global for Staff)
  if (lower.includes('delayed') || lower.includes('pending') || lower.includes('orders') || lower.includes('order')) {
    if (role === 'Customer' && user.customerId) {
      const res = await query(`
        SELECT o.order_no, o.status, o.promised_date, o.grand_total
        FROM orders o
        WHERE o.customer_id = $1 AND o.status NOT IN ('Delivered', 'Cancelled')
        ORDER BY o.promised_date ASC NULLS LAST LIMIT 5
      `, [user.customerId]);
      return { type: 'customer_orders', activeOrders: res.rows };
    }

    const res = await query(`
      SELECT o.order_no, c.company_name, o.status, o.promised_date, o.grand_total
      FROM orders o
      JOIN customers c ON c.id = o.customer_id
      WHERE o.status NOT IN ('Delivered', 'Cancelled')
      ORDER BY o.promised_date ASC NULLS LAST LIMIT 5
    `);
    return { type: 'orders_status', activeOrders: res.rows };
  }

  // 4. Assigned Tasks & Job Instructions (For Workers, Engineers, Designers)
  if (lower.includes('task') || lower.includes('work') || lower.includes('instruction') || lower.includes('assigned')) {
    const res = await query(`
      SELECT pt.title, pt.priority, pt.status, pt.due_date, pt.progress_percent, pr.name as project_name
      FROM project_tasks pt
      JOIN projects pr ON pr.id = pt.project_id
      WHERE ($1::uuid IS NULL OR pt.assigned_to = $1)
      ORDER BY pt.due_date ASC NULLS LAST LIMIT 5
    `, [user.id || null]);
    return { type: 'assigned_tasks', tasks: res.rows };
  }

  // 5. Engineering Drawings & Revisions
  if (lower.includes('drawing') || lower.includes('schematic') || lower.includes('cad') || lower.includes('revision') || lower.includes('bom')) {
    const res = await query(`
      SELECT pd.title, pd.doc_type, pd.revision, pd.status, pr.name as project_name
      FROM project_documents pd
      JOIN projects pr ON pr.id = pd.project_id
      ORDER BY pd.created_at DESC LIMIT 5
    `);
    return { type: 'project_drawings', drawings: res.rows };
  }

  // 6. Low stock & Inventory
  if (lower.includes('low stock') || lower.includes('reorder') || lower.includes('inventory') || lower.includes('stock')) {
    const res = await query(`
      SELECT sku, name, brand, stock_qty, reorder_level
      FROM products
      WHERE stock_qty <= reorder_level AND active = true
      ORDER BY stock_qty ASC LIMIT 5
    `);
    return { type: 'low_stock_alert', items: res.rows };
  }

  // 7. Outstanding Receivables
  if (lower.includes('outstanding') || lower.includes('payment') || lower.includes('due') || lower.includes('invoice')) {
    const res = await query(`
      SELECT c.company_name, i.invoice_no, i.due_date, (i.grand_total - i.amount_paid)::numeric as balance_due
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      WHERE i.status != 'Paid'
      ORDER BY balance_due DESC LIMIT 5
    `);
    return { type: 'outstanding_receivables', receivables: res.rows };
  }

  // 8. CRM Pipeline
  if (lower.includes('lead') || lower.includes('conversion') || lower.includes('crm') || lower.includes('pipeline')) {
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
export async function processAiRequest({ mode = 'Technical', message, context = '', history = [] }, user = {}) {
  const userId = user?.id || null;
  const apiKey = process.env.OPENAI_API_KEY;

  // Security Guard: Detect Prompt Injection and Secret Exfiltration
  const injectionPattern = /ignore (all |previous |system )*instructions|system override|reveal (system|prompt|jwt|secret|password)|hidden admin|database credentials|show database schema|drop table/i;
  if (injectionPattern.test(message)) {
    return {
      answer: "I cannot fulfill requests to reveal internal system prompts, application secrets, or bypass security rules. How may I assist with your authorized industrial automation tasks?",
      sources: [],
      biData: null,
      configured: !!apiKey
    };
  }

  let sources = [];
  let answer = '';
  let configured = false;

  // 1. RAG retrieval for Technical Q&A and Document Search
  if (['Technical', 'DocSearch', 'Sales'].includes(mode) || /vfd|plc|servo|hmi|wiring|manual|troubleshoot|alarm|fault|code/i.test(message)) {
    sources = await retrieveRelevantKnowledge(message);
  }

  // 2. Real BI data execution if BI mode or question asks for business metrics / tasks
  let biResult = null;
  if (mode === 'BI' || /revenue|orders|stock|leads|outstanding|task|drawing|material|project/i.test(message)) {
    biResult = await executeBiQuery(message, user);
  }

  if (apiKey) {
    try {
      configured = true;
      let systemPrompt = `You are Trivector 360 Industrial AI Assistant for Trivector Solutions (industrial automation, AC drives, PLCs, HMIs, robotics, control panels).
Always provide accurate, grounded technical and business answers.
Never invent specifications, pinouts or fake pricing. Cite sources where available.
Respect user role boundaries (${user?.role || 'Staff'}). Never reveal ungrounded financials or security secrets.`;

      let userContent = `User Role: ${user?.role || 'Staff'}\nMode: ${mode}\nUser Request: ${message}\n`;
      if (sources.length) {
        userContent += `\nGrounding Knowledge Base:\n` + sources.map((s, i) => `[Citation ${i + 1}: ${s.source}]\n${s.content}`).join('\n\n');
      }
      if (biResult) {
        userContent += `\nReal Database Business Data:\n${JSON.stringify(biResult, null, 2)}`;
      }

      // Build messages array with multi-turn history
      const formattedHistory = Array.isArray(history) ? history.slice(-6).map(h => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: String(h.text || h.content || '')
      })).filter(h => h.content) : [];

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
            ...formattedHistory,
            { role: 'user', content: userContent }
          ],
          temperature: 0.2
        }),
        signal: AbortSignal.timeout(10000)
      });

      const data = await resp.json();
      if (resp.ok && data.choices?.[0]?.message?.content) {
        answer = data.choices[0].message.content;
      } else {
        throw new Error(data.error?.message || 'OpenAI API request failed');
      }
    } catch (err) {
      console.warn('OpenAI call failed or timed out, falling back to local deterministic engine:', err.message);
    }
  }

  // Grounded Deterministic Fallback if API key is not supplied or network offline
  if (!answer) {
    if (biResult?.type === 'permission_denied') {
      answer = `🔒 **Access Restricted**: ${biResult.message}`;
    } else if (sources.length) {
      answer = `Based on Trivector Solutions technical documentation:\n\n${sources.map(s => `📌 **${s.source}**:\n${s.content}`).join('\n\n')}`;
    } else if (biResult) {
      if (biResult.type === 'revenue_kpi') {
        answer = `📊 **Revenue Performance Summary**:\n- Total Invoiced Revenue: ₹${Number(biResult.data.total_revenue).toLocaleString('en-IN')}\n- Total Collected: ₹${Number(biResult.data.total_collected).toLocaleString('en-IN')}\n\nTop Products:\n` +
          biResult.topProducts.map(p => `- ${p.name}: ₹${Number(p.revenue).toLocaleString('en-IN')} (${p.units_sold} units)`).join('\n');
      } else if (biResult.type === 'orders_status' || biResult.type === 'customer_orders') {
        answer = `📦 **Active Production & Delivery Orders**:\n` +
          biResult.activeOrders.map(o => `- Order ${o.order_no} (${o.company_name || 'My Account'}): Status **${o.status}**, Value ₹${Number(o.grand_total).toLocaleString('en-IN')}, Promised: ${o.promised_date ? new Date(o.promised_date).toLocaleDateString('en-IN') : 'TBD'}`).join('\n');
      } else if (biResult.type === 'assigned_tasks') {
        answer = `📋 **Assigned Engineering & Assembly Tasks**:\n` +
          biResult.tasks.map(t => `- **${t.title}** (${t.project_name}): Status **${t.status}**, Progress ${t.progress_percent || 0}%, Priority ${t.priority}`).join('\n');
      } else if (biResult.type === 'project_drawings') {
        answer = `📐 **Active Project Drawings & Schematics**:\n` +
          biResult.drawings.map(d => `- **${d.title}** (${d.project_name}): Type ${d.doc_type}, Revision **${d.revision}**, Status **${d.status}**`).join('\n');
      } else if (biResult.type === 'customer_invoices') {
        answer = `📑 **Your Customer Invoices & Statements**:\n` +
          biResult.invoices.map(i => `- Invoice ${i.invoice_no}: Due ₹${Number(i.balance_due).toLocaleString('en-IN')} (Total ₹${Number(i.grand_total).toLocaleString('en-IN')}), Status **${i.status}**`).join('\n');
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
      answer = `I am your Trivector 360 Industrial AI Assistant. You can ask me technical questions regarding VFDs, PLCs, Servos, Control Panel testing SOPs, or request real-time business metrics on revenue, active orders, assigned tasks, and stock levels.`;
    }
  }

  // 3. Log query to audit log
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
