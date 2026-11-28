import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard, Users, Target, ShoppingCart, FileText, Package, Truck,
  Factory, Headset, Wallet, CalendarCheck, UserCog, Megaphone, BrainCircuit,
  Settings, Bell, Search, Plus, ChevronDown, ArrowUpRight, ArrowDownRight,
  Clock3, CheckCircle2, CircleAlert, Menu, X, Send, LogOut, RefreshCw,
  Filter, Download, MoreHorizontal, ClipboardList, ChartNoAxesCombined,
  Building2, Boxes, MessageSquare, ShieldCheck, Check, AlertCircle, FileCheck, Eye
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  BarChart, Bar, CartesianGrid, Legend
} from 'recharts';
import './style.css';

const API = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' ? `${window.location.origin}/api` : 'http://localhost:5000/api');

const nav = [
  ['OVERVIEW', [['Dashboard', LayoutDashboard]]],
  ['GROWTH & SALES', [
    ['Leads & CRM', Target],
    ['Customers', Users],
    ['Quotations', FileText],
    ['Sales Orders', ShoppingCart]
  ]],
  ['OPERATIONS', [
    ['Procurement', ClipboardList],
    ['Inventory', Package],
    ['Fulfilment & Dispatch', Truck],
    ['Engineering Projects', Factory],
    ['Service Desk', Headset]
  ]],
  ['FINANCE & PEOPLE', [
    ['Invoices & Payments', Wallet],
    ['Employees', UserCog],
    ['Attendance', CalendarCheck],
    ['Leave Management', Clock3]
  ]],
  ['INTELLIGENCE', [
    ['AI Copilot', BrainCircuit],
    ['Reports & Analytics', ChartNoAxesCombined],
    ['User & Roles', ShieldCheck]
  ]]
];

const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

function App() {
  const [token, setToken] = useState(localStorage.getItem('tvtoken') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('tvuser') || 'null'));
  const [page, setPage] = useState('Dashboard');
  const [subTab, setSubTab] = useState('all');
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [toast, setToast] = useState('');
  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState('');
  const [activeItem, setActiveItem] = useState(null);
  const [form, setForm] = useState({});
  const [lineItems, setLineItems] = useState([
    { description: 'VFD AC Drive 7.5 kW with Vector Control', quantity: 2, unit_price: 24500, gst_rate: 18 }
  ]);
  const [login, setLogin] = useState({ email: 'admin@trivector360.local', password: 'Tri@360Admin!' });

  // AI State
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState('Technical');
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your Trivector 360 Industrial AI Copilot. Ask me about VFD commissioning parameters, PLC Modbus addressing, troubleshooting alarms, or request live business intelligence metrics.'
    }
  ]);

  const headers = () => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  });

  const notify = t => {
    setToast(t);
    setTimeout(() => setToast(''), 3500);
  };

  const request = async (path, opts = {}) => {
    const r = await fetch(API + path, { ...opts, headers: { ...headers(), ...(opts.headers || {}) } });
    if (r.headers.get('Content-Type')?.includes('application/pdf')) {
      return await r.blob();
    }
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Request failed');
    return d;
  };

  useEffect(() => {
    if (token) loadPage(page);
  }, [token, page]);

  async function loadPage(p) {
    setLoading(true);
    setActiveItem(null);
    try {
      let d;
      if (user?.role === 'Customer') {
        const cMap = {
          'Dashboard': '/portal/profile',
          'Quotations': '/portal/quotations',
          'Sales Orders': '/portal/orders',
          'Invoices & Payments': '/portal/invoices',
          'Service Desk': '/portal/tickets'
        };
        d = await request(cMap[p] || '/portal/profile');
      } else if (p === 'Dashboard') {
        const [kpi, trend] = await Promise.all([
          request('/reports/kpis'),
          request('/reports/revenue-trend')
        ]);
        d = { kpi, trend };
      } else {
        const map = {
          'Leads & CRM': '/crm',
          'Customers': '/customers',
          'Quotations': '/quotations',
          'Sales Orders': '/orders',
          'Inventory': '/inventory/products',
          'Procurement': '/procurement/orders',
          'Fulfilment & Dispatch': '/fulfilment/challans',
          'Engineering Projects': '/engineering',
          'Service Desk': '/service/tickets',
          'Invoices & Payments': '/finance/invoices',
          'Employees': '/hr/employees',
          'Attendance': '/hr/attendance',
          'Leave Management': '/hr/leaves',
          'User & Roles': '/auth/users',
          'Reports & Analytics': '/reports/kpis'
        };
        d = await request(map[p] || '/crm');
      }
      setRecords(v => ({ ...v, [p]: d }));
    } catch (e) {
      setRecords(v => ({ ...v, [p]: null }));
      notify(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function doLogin(e) {
    e.preventDefault();
    try {
      const d = await request('/auth/login', { method: 'POST', body: JSON.stringify(login) });
      localStorage.setItem('tvtoken', d.token);
      localStorage.setItem('tvuser', JSON.stringify(d.user));
      setToken(d.token);
      setUser(d.user);
      notify(`Welcome back, ${d.user.name}`);
    } catch (e) {
      notify(e.message);
    }
  }

  function logout() {
    localStorage.removeItem('tvtoken');
    localStorage.removeItem('tvuser');
    setToken('');
    setUser(null);
  }

  async function downloadPdf(url, filename) {
    try {
      notify('Generating enterprise PDF document...');
      const blob = await request(url);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      notify('PDF downloaded successfully');
    } catch (err) {
      notify(err.message);
    }
  }

  async function sendAI(e) {
    e.preventDefault();
    if (!aiInput.trim()) return;
    const msg = aiInput;
    setAiMessages(v => [...v, { role: 'user', text: msg }]);
    setAiInput('');
    try {
      const d = await request('/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({ mode: aiMode, message: msg })
      });
      setAiMessages(v => [
        ...v,
        {
          role: 'assistant',
          text: d.answer,
          sources: d.sources
        }
      ]);
    } catch (err) {
      setAiMessages(v => [...v, { role: 'assistant', text: 'Error: ' + err.message }]);
    }
  }

  if (!token) {
    return (
      <div className="login-page">
        <div className="login-art">
          <div className="brand-mark">T<span>360</span></div>
          <div className="login-copy">
            <span className="eyebrow">INTELLIGENT BUSINESS OPERATIONS</span>
            <h1>Industrial CRM + ERP.<br /><em>One Platform.</em></h1>
            <p>Integrated sales, engineering, BOM, multi-warehouse stock ledger, GST invoicing, and RAG AI assistant for industrial automation.</p>
            <div className="login-stats">
              <div><b>360°</b><small>Operational visibility</small></div>
              <div><b>AI+</b><small>RAG technical Q&A</small></div>
              <div><b>GST</b><small>India-ready accounting</small></div>
            </div>
          </div>
          <div className="art-orbit orbit1" />
          <div className="art-orbit orbit2" />
          <div className="login-footer">TRIVECTOR SOLUTIONS · BANGALORE</div>
        </div>
        <div className="login-form-wrap">
          <form className="login-form" onSubmit={doLogin}>
            <div className="brand-mark dark">T<span>360</span></div>
            <span className="eyebrow">WELCOME BACK</span>
            <h2>Sign in to Trivector 360</h2>
            <p>Access your industrial operations command centre.</p>
            <label>
              Work Email
              <input type="email" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })} required />
            </label>
            <label>
              Password
              <input type="password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} required />
            </label>
            <button className="primary full">Sign in <ArrowUpRight size={17} /></button>
            <div style={{ marginTop: 12, fontSize: 11, color: '#64748b' }}>
              <b>Demo Staff:</b> admin@trivector360.local (Tri@360Admin!)<br />
              <b>Demo Customer:</b> customer@apexauto.local (Customer@360!)
            </div>
          </form>
        </div>
      </div>
    );
  }

  const rawData = records[page];
  const list = Array.isArray(rawData) ? rawData : (rawData?.leads || rawData?.customers || rawData?.quotations || rawData?.orders || rawData?.products || rawData?.invoices || []);
  const filtered = list.filter(r => JSON.stringify(r).toLowerCase().includes(queryText.toLowerCase()));

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className={`sidebar ${collapsed ? 'small' : ''} ${mobile ? 'show' : ''}`}>
        <div className="side-brand">
          <div className="brand-mark">T<span>360</span></div>
          {!collapsed && (
            <div>
              <b>TRIVECTOR 360</b>
              <small>ENTERPRISE ERP</small>
            </div>
          )}
          <button className="mobile-close" onClick={() => setMobile(false)}><X /></button>
        </div>
        <div className="side-scroll">
          {user?.role === 'Customer' ? (
            <div className="nav-group">
              <div className="nav-label">CUSTOMER PORTAL</div>
              {[
                ['Dashboard', LayoutDashboard],
                ['Quotations', FileText],
                ['Sales Orders', ShoppingCart],
                ['Invoices & Payments', Wallet],
                ['Service Desk', Headset]
              ].map(([name, Icon]) => (
                <button
                  key={name}
                  className={`nav-item ${page === name ? 'active' : ''}`}
                  onClick={() => { setPage(name); setMobile(false); }}
                >
                  <Icon size={18} />
                  {!collapsed && <span>{name}</span>}
                </button>
              ))}
            </div>
          ) : (
            nav.map(([group, items]) => (
              <div className="nav-group" key={group}>
                {!collapsed && <div className="nav-label">{group}</div>}
                {items.map(([name, Icon]) => (
                  <button
                    key={name}
                    className={`nav-item ${page === name ? 'active' : ''}`}
                    onClick={() => { setPage(name); setMobile(false); }}
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{name}</span>}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setAiOpen(true)}>
            <BrainCircuit size={18} />
            {!collapsed && <span>Ask AI Copilot</span>}
          </button>
          <div className="profile-mini">
            <div className="avatar">{user?.name?.[0] || 'A'}</div>
            {!collapsed && (
              <div>
                <b>{user?.name || 'Administrator'}</b>
                <small>{user?.role || 'Super Admin'}</small>
              </div>
            )}
            <button onClick={logout} title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <main className="main">
        <header className="topbar">
          <div className="top-left">
            <button className="icon-btn menu-btn" onClick={() => setMobile(true)}><Menu /></button>
            <div className="breadcrumb">
              Trivector 360 <span>/</span> <b>{page}</b>
            </div>
          </div>
          <div className="top-actions">
            <div className="global-search">
              <Search size={16} />
              <input
                placeholder="Search across modules..."
                value={queryText}
                onChange={e => setQueryText(e.target.value)}
              />
            </div>
            <button className="icon-btn" onClick={() => notify('Central notifications active')}>
              <Bell size={18} />
            </button>
            <div className="top-user">
              <div className="avatar">{user?.name?.[0] || 'A'}</div>
              <span style={{ fontSize: 11, fontWeight: 700 }}>{user?.name}</span>
            </div>
          </div>
        </header>

        <div className="page-wrap">
          {user?.role === 'Customer' && (
            <div className="portal-banner">
              <div>
                <h2>Welcome to Your Customer Self-Service Portal</h2>
                <p>Track your automation orders, download GST invoices, review quotations and submit service requests.</p>
              </div>
              <button className="outline" style={{ background: '#fff' }} onClick={() => loadPage(page)}>
                <RefreshCw size={14} /> Refresh Records
              </button>
            </div>
          )}

          <div className="page-heading">
            <div>
              <div className="eyebrow">ENTERPRISE AUTOMATION OPERATIONS · 2026</div>
              <h1>{page}</h1>
              <p>Industrial Drives, PLCs, HMIs, Robotics, Engineering & After-Sales.</p>
            </div>
            <div className="heading-actions">
              <button className="outline" onClick={() => loadPage(page)}>
                <RefreshCw size={15} /> Refresh
              </button>
              {user?.role !== 'Customer' && (
                <button className="primary" onClick={() => { setForm({}); setModal(page); }}>
                  <Plus size={16} /> Add Record
                </button>
              )}
            </div>
          </div>

          {/* Page Routing */}
          {page === 'Dashboard' ? (
            <DashboardView
              data={rawData?.kpi}
              trend={rawData?.trend}
              go={setPage}
              openAi={() => setAiOpen(true)}
            />
          ) : page === 'Quotations' ? (
            <QuotationsModule
              rows={filtered}
              loading={loading}
              downloadPdf={downloadPdf}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
              user={user}
            />
          ) : page === 'Sales Orders' ? (
            <OrdersModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
              user={user}
            />
          ) : page === 'Engineering Projects' ? (
            <EngineeringModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
              user={user}
            />
          ) : page === 'Fulfilment & Dispatch' ? (
            <FulfilmentModule
              rows={filtered}
              loading={loading}
              downloadPdf={downloadPdf}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
            />
          ) : page === 'Invoices & Payments' ? (
            <FinanceModule
              rows={filtered}
              loading={loading}
              downloadPdf={downloadPdf}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
              user={user}
            />
          ) : page === 'Inventory' ? (
            <InventoryModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
            />
          ) : page === 'Service Desk' ? (
            <ServiceModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
              user={user}
            />
          ) : page === 'Leads & CRM' ? (
            <CrmModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
            />
          ) : page === 'Customers' ? (
            <CustomersModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
            />
          ) : (
            <GenericModuleView
              page={page}
              rows={filtered}
              loading={loading}
              refresh={() => loadPage(page)}
            />
          )}
        </div>
      </main>

      {/* AI Copilot Panel */}
      {aiOpen && (
        <div className="ai-panel">
          <div className="ai-head">
            <div className="ai-icon"><BrainCircuit /></div>
            <div>
              <b>Trivector 360 AI Copilot</b>
              <small>Industrial Automation Intelligence</small>
            </div>
            <button className="icon-btn" onClick={() => setAiOpen(false)}><X /></button>
          </div>
          <div className="ai-mode-tabs">
            {['Technical', 'BI', 'Sales', 'DocSearch'].map(m => (
              <button
                key={m}
                className={`ai-mode-btn ${aiMode === m ? 'active' : ''}`}
                onClick={() => setAiMode(m)}
              >
                {m === 'BI' ? 'Live BI Data' : m}
              </button>
            ))}
          </div>
          <div className="ai-chat">
            {aiMessages.map((m, i) => (
              <div className={`chat-msg ${m.role}`} key={i}>
                <div className="chat-avatar">
                  {m.role === 'assistant' ? <BrainCircuit size={16} /> : user?.name?.[0]}
                </div>
                <div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
                  {m.sources && m.sources.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <b style={{ fontSize: 9, color: '#3b82f6' }}>GROUNDED CITATIONS:</b>
                      {m.sources.map((s, idx) => (
                        <div key={idx} className="citation-box">
                          <b>{s.title}</b> ({s.category})
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div className="suggestions">
              <button onClick={() => setAiInput('How do I wire and configure Modbus on the VFD?')}>
                Modbus Wiring
              </button>
              <button onClick={() => setAiInput('What causes servo alarm AL-01 and how to troubleshoot?')}>
                Servo AL-01
              </button>
              <button onClick={() => setAiInput('What is our total revenue and top-selling products this month?')}>
                Revenue & Top Products
              </button>
              <button onClick={() => setAiInput('Which inventory items are below reorder level?')}>
                Reorder Alerts
              </button>
            </div>
          </div>
          <form className="ai-compose" onSubmit={sendAI}>
            <input
              value={aiInput}
              onChange={e => setAiInput(e.target.value)}
              placeholder={`Ask in ${aiMode} mode...`}
            />
            <button className="primary"><Send size={16} /></button>
          </form>
          <small className="ai-disclaimer">
            RAG grounded with Trivector engineering manuals and live PostgreSQL database records.
          </small>
        </div>
      )}

      {/* Universal Create Modal */}
      {modal && (
        <CreateModal
          page={modal}
          close={() => setModal('')}
          request={request}
          notify={notify}
          reload={() => loadPage(page)}
          lineItems={lineItems}
          setLineItems={setLineItems}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

// ----------------- SUB-MODULE COMPONENTS -----------------

function DashboardView({ data, trend = [], go, openAi }) {
  const d = data || {};
  const metrics = [
    ['Total Pipeline', money(d.leads?.pipeline), `${d.leads?.open || 0} active leads`, Target, 'blue'],
    ['Active Orders', d.orders?.active ?? 0, `Total value: ${money(d.orders?.total_value)}`, ShoppingCart, 'purple'],
    ['Invoiced Revenue', money(d.finance?.billed), `Collected: ${money(d.finance?.collected)}`, Wallet, 'green'],
    ['Receivables Due', money(d.finance?.outstanding), 'Pending collection', FileText, 'orange']
  ];

  return (
    <>
      <div className="metric-grid">
        {metrics.map(([label, value, sub, Icon, color]) => (
          <div className="metric-card" key={label}>
            <div className="metric-top">
              <span>{label}</span>
              <div className={`metric-icon ${color}`}><Icon size={19} /></div>
            </div>
            <b className="metric-value">{value}</b>
            <div className="metric-foot">
              <span className="positive"><ArrowUpRight size={14} /> Active</span>
              <span>{sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h3>Revenue vs Collections Trend</h3>
              <p>Actual 6-month financial performance</p>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trend} margin={{ top: 15, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf0f5" />
                <XAxis dataKey="month" tick={{ fill: '#8b94a7', fontSize: 11 }} />
                <YAxis tick={{ fill: '#8b94a7', fontSize: 11 }} />
                <Tooltip formatter={val => money(val)} />
                <Legend />
                <Bar dataKey="billed" name="Billed (INR)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="collected" name="Collected (INR)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel activity-panel">
          <div className="panel-head">
            <div>
              <h3>Operations & Fulfilment</h3>
              <p>Engineering & Service status</p>
            </div>
          </div>
          <div style={{ marginTop: 15 }}>
            <div className="progress-row">
              <div><span>Active Engineering Projects</span><b>{d.projects?.active_projects || 0}</b></div>
              <div className="progress-track"><i style={{ width: `${d.projects?.avg_progress || 50}%`, background: '#8b5cf6' }} /></div>
            </div>
            <div className="progress-row">
              <div><span>Open Service Tickets</span><b>{d.service?.open_tickets || 0}</b></div>
              <div className="progress-track"><i style={{ width: '40%', background: '#ef4444' }} /></div>
            </div>
            <div className="progress-row">
              <div><span>Inventory Low Stock Alerts</span><b>{d.inventory?.low_stock || 0}</b></div>
              <div className="progress-track"><i style={{ width: '30%', background: '#f59e0b' }} /></div>
            </div>
          </div>
          <button className="text-link" onClick={() => go('Engineering Projects')}>
            View Engineering Projects <ArrowUpRight size={15} />
          </button>
        </section>
      </div>
    </>
  );
}

function QuotationsModule({ rows, loading, downloadPdf, request, refresh, notify, user }) {
  async function convertToOrder(id) {
    if (!confirm('Convert this approved quotation into a Sales Order?')) return;
    try {
      notify('Creating sales order...');
      await request(`/quotations/${id}/convert-to-order`, { method: 'POST' });
      notify('Quotation converted to Sales Order successfully!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>QUOTE NO</th>
              <th>CUSTOMER</th>
              <th>VALID UNTIL</th>
              <th>SUBTOTAL</th>
              <th>TAX</th>
              <th>TOTAL</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(q => (
              <tr key={q.id}>
                <td><b>{q.quote_no}</b></td>
                <td>{q.company_name}</td>
                <td>{q.valid_until ? new Date(q.valid_until).toLocaleDateString('en-IN') : '30 Days'}</td>
                <td className="amount">{money(q.subtotal)}</td>
                <td className="amount">{money(q.tax_total)}</td>
                <td className="amount" style={{ color: '#2563eb' }}>{money(q.grand_total)}</td>
                <td><StatusBadge value={q.status} /></td>
                <td>
                  <div className="action-row">
                    <button
                      className="btn-sm"
                      title="Download PDF"
                      onClick={() => downloadPdf(`/quotations/${q.id}/pdf`, `${q.quote_no}.pdf`)}
                    >
                      <Download size={13} /> PDF
                    </button>
                    {user?.role !== 'Customer' && q.status !== 'Accepted' && (
                      <button
                        className="btn-sm primary"
                        onClick={() => convertToOrder(q.id)}
                      >
                        Convert to SO
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && !loading && (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 30 }}>No quotations found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function OrdersModule({ rows, loading, request, refresh, notify, user }) {
  async function generateInvoice(orderId) {
    if (!confirm('Generate GST Tax Invoice for this order?')) return;
    try {
      notify('Generating tax invoice...');
      await request(`/finance/invoices/from-order/${orderId}`, { method: 'POST', body: JSON.stringify({}) });
      notify('Invoice created successfully!');
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function updateStatus(orderId, status) {
    try {
      await request(`/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Status updated to ${status}`);
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>ORDER NO</th>
              <th>CUSTOMER</th>
              <th>PROMISED DATE</th>
              <th>ORDER VALUE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(o => (
              <tr key={o.id}>
                <td><b>{o.order_no}</b></td>
                <td>{o.customer_name}</td>
                <td>{o.promised_date ? new Date(o.promised_date).toLocaleDateString('en-IN') : 'TBD'}</td>
                <td className="amount" style={{ color: '#16a34a' }}>{money(o.grand_total)}</td>
                <td><StatusBadge value={o.status} /></td>
                <td>
                  <div className="action-row">
                    {user?.role !== 'Customer' && (
                      <>
                        <button className="btn-sm" onClick={() => generateInvoice(o.id)}>
                          Generate Invoice
                        </button>
                        <select
                          className="btn-sm"
                          value={o.status}
                          onChange={e => updateStatus(o.id, e.target.value)}
                        >
                          <option value="Order Received">Order Received</option>
                          <option value="Engineering">Engineering</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Quality Check">Quality Check</option>
                          <option value="Ready to Dispatch">Ready to Dispatch</option>
                          <option value="Delivered">Delivered</option>
                        </select>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && !loading && (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: 30 }}>No sales orders found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EngineeringModule({ rows, loading, request, refresh, notify }) {
  const [selectedPrj, setSelectedPrj] = useState(null);

  async function viewDetails(id) {
    try {
      const prj = await request(`/engineering/${id}`);
      setSelectedPrj(prj);
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div>
      <section className="panel data-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>PROJECT NO</th>
                <th>PROJECT NAME</th>
                <th>CUSTOMER</th>
                <th>TYPE</th>
                <th>PROGRESS</th>
                <th>STATUS</th>
                <th>DETAILS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id}>
                  <td><b>{p.project_no}</b></td>
                  <td>{p.name}</td>
                  <td>{p.customer_name}</td>
                  <td>{p.project_type}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div className="progress-track" style={{ width: 80, height: 6 }}>
                        <i style={{ width: `${p.progress_pct || 0}%`, background: '#2563eb' }} />
                      </div>
                      <span>{p.progress_pct || 0}%</span>
                    </div>
                  </td>
                  <td><StatusBadge value={p.status} /></td>
                  <td>
                    <button className="btn-sm primary" onClick={() => viewDetails(p.id)}>
                      <Eye size={12} /> View BOM & Tasks
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected Project Drawer */}
      {selectedPrj && (
        <div className="detail-drawer">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <div>
              <span className="eyebrow">{selectedPrj.project_no}</span>
              <h2 style={{ margin: '4px 0' }}>{selectedPrj.name}</h2>
              <p style={{ margin: 0, color: '#64748b' }}>{selectedPrj.description}</p>
            </div>
            <button className="btn-sm" onClick={() => setSelectedPrj(null)}><X size={14} /> Close</button>
          </div>

          <div className="detail-grid">
            <div className="detail-item"><span>Customer</span><b>{selectedPrj.customer_name}</b></div>
            <div className="detail-item"><span>Manager</span><b>{selectedPrj.manager_name}</b></div>
            <div className="detail-item"><span>Target Completion</span><b>{selectedPrj.target_date ? new Date(selectedPrj.target_date).toLocaleDateString('en-IN') : 'N/A'}</b></div>
          </div>

          {/* Active BOM */}
          <div style={{ marginTop: 20 }}>
            <h4 style={{ margin: '0 0 8px' }}>Approved Bill of Materials (BOM)</h4>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>ITEM CODE</th>
                    <th>DESCRIPTION</th>
                    <th>QTY</th>
                    <th>UNIT</th>
                    <th>EST. RATE</th>
                    <th>TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedPrj.active_bom_items || []).map(b => (
                    <tr key={b.id}>
                      <td><b>{b.item_code}</b></td>
                      <td>{b.description}</td>
                      <td>{b.quantity}</td>
                      <td>{b.unit}</td>
                      <td>{money(b.estimated_rate)}</td>
                      <td className="amount">{money(b.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Milestones */}
          <div style={{ marginTop: 20 }}>
            <h4 style={{ margin: '0 0 8px' }}>Project Milestones</h4>
            <ul className="timeline-feed">
              {(selectedPrj.milestones || []).map(m => (
                <li key={m.id} className="timeline-item">
                  <div className="timeline-marker" />
                  <div className="timeline-content">
                    <b>{m.title}</b> — <span>{m.status}</span> ({m.progress_pct}%)
                    <div style={{ color: '#64748b', fontSize: 10 }}>{m.description}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function FulfilmentModule({ rows, loading, downloadPdf, request, refresh, notify }) {
  async function confirmDelivery(id) {
    const name = prompt('Enter recipient signatory name:');
    if (!name) return;
    try {
      await request(`/fulfilment/challans/${id}/pod`, {
        method: 'POST',
        body: JSON.stringify({ received_by_name: name, notes: 'Goods received in intact condition' })
      });
      notify('Proof of Delivery (POD) confirmed!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>CHALLAN NO</th>
              <th>CUSTOMER</th>
              <th>DISPATCH DATE</th>
              <th>TRANSPORTER</th>
              <th>VEHICLE / TRACKING</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(c => (
              <tr key={c.id}>
                <td><b>{c.challan_no}</b></td>
                <td>{c.customer_name}</td>
                <td>{new Date(c.dispatch_date).toLocaleDateString('en-IN')}</td>
                <td>{c.transporter_name || 'Direct Delivery'}</td>
                <td>{c.vehicle_no || c.tracking_no || '—'}</td>
                <td><StatusBadge value={c.status} /></td>
                <td>
                  <div className="action-row">
                    <button
                      className="btn-sm"
                      onClick={() => downloadPdf(`/fulfilment/challans/${c.id}/pdf`, `${c.challan_no}.pdf`)}
                    >
                      <Download size={13} /> Challan PDF
                    </button>
                    {c.status !== 'Delivered' && (
                      <button className="btn-sm success" onClick={() => confirmDelivery(c.id)}>
                        <Check size={12} /> Confirm POD
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FinanceModule({ rows, loading, downloadPdf, request, refresh, notify, user }) {
  async function recordPayment(invoiceId) {
    const amt = prompt('Enter payment amount in INR:');
    if (!amt || isNaN(amt)) return;
    const mode = prompt('Payment mode (Bank Transfer / NEFT / Cheque / UPI):', 'Bank Transfer');
    const ref = prompt('Transaction / Reference No:', 'TXN-' + Math.floor(100000 + Math.random() * 900000));
    try {
      notify('Recording payment entry...');
      await request('/finance/payments', {
        method: 'POST',
        body: JSON.stringify({ invoice_id: invoiceId, amount: Number(amt), payment_mode: mode, reference_no: ref })
      });
      notify('Payment entry recorded successfully!');
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>INVOICE NO</th>
              <th>CUSTOMER</th>
              <th>DATE</th>
              <th>TAXABLE</th>
              <th>GST</th>
              <th>TOTAL</th>
              <th>BALANCE</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(i => (
              <tr key={i.id}>
                <td><b>{i.invoice_no}</b></td>
                <td>{i.customer_name}</td>
                <td>{new Date(i.invoice_date).toLocaleDateString('en-IN')}</td>
                <td>{money(i.subtotal)}</td>
                <td>{money(i.tax_total)}</td>
                <td className="amount" style={{ color: '#2563eb' }}>{money(i.grand_total)}</td>
                <td className="amount" style={{ color: Number(i.balance_due) > 0 ? '#ef4444' : '#16a34a' }}>
                  {money(i.balance_due)}
                </td>
                <td><StatusBadge value={i.status} /></td>
                <td>
                  <div className="action-row">
                    <button
                      className="btn-sm"
                      onClick={() => downloadPdf(`/finance/invoices/${i.id}/pdf`, `${i.invoice_no}.pdf`)}
                    >
                      <Download size={13} /> PDF
                    </button>
                    {user?.role !== 'Customer' && i.status !== 'Paid' && (
                      <button className="btn-sm primary" onClick={() => recordPayment(i.id)}>
                        Add Payment
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function InventoryModule({ rows, loading, request, refresh, notify }) {
  async function adjustStock(productId) {
    const whId = prompt('Warehouse ID (or press Enter for Central Depot):', 'WH-BLR-01');
    const qty = prompt('Stock movement quantity (+ to add, - to deduct):', '5');
    if (!qty || isNaN(qty)) return;
    try {
      const warehouses = await request('/inventory/warehouses');
      const targetWh = warehouses.find(w => w.code === whId) || warehouses[0];
      await request('/inventory/movements', {
        method: 'POST',
        body: JSON.stringify({
          productId,
          warehouseId: targetWh.id,
          movementType: Number(qty) > 0 ? 'STOCK_ADJUSTMENT' : 'STOCK_ISSUE',
          quantity: Number(qty),
          notes: 'Manual physical count adjustment'
        })
      });
      notify('Stock ledger transaction posted successfully');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>PRODUCT NAME</th>
              <th>CATEGORY</th>
              <th>BRAND</th>
              <th>HSN/SAC</th>
              <th>UNIT PRICE</th>
              <th>STOCK</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(p => (
              <tr key={p.id}>
                <td><b>{p.sku}</b></td>
                <td>{p.name}</td>
                <td>{p.category}</td>
                <td>{p.brand}</td>
                <td>{p.hsn_sac || '8504'}</td>
                <td className="amount">{money(p.selling_price)}</td>
                <td>
                  <span className={Number(p.stock_qty) <= Number(p.reorder_level) ? 'stock-low' : 'stock-ok'}>
                    {p.stock_qty} {p.unit || 'Nos'}
                  </span>
                </td>
                <td>
                  <button className="btn-sm" onClick={() => adjustStock(p.id)}>
                    Stock Movement
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ServiceModule({ rows, loading, request, refresh, notify, user }) {
  async function logVisit(ticketId) {
    const summary = prompt('Enter service engineer work summary:');
    if (!summary) return;
    try {
      await request(`/service/tickets/${ticketId}/visits`, {
        method: 'POST',
        body: JSON.stringify({ work_summary: summary })
      });
      notify('Service visit logged and ticket resolved!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>TICKET NO</th>
              <th>CUSTOMER</th>
              <th>EQUIPMENT</th>
              <th>PRIORITY</th>
              <th>ISSUE DESCRIPTION</th>
              <th>ENGINEER</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(t => (
              <tr key={t.id}>
                <td><b>{t.ticket_no}</b></td>
                <td>{t.customer_name}</td>
                <td>{t.equipment_name}</td>
                <td><PriorityBadge value={t.priority} /></td>
                <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.issue_description}</td>
                <td>{t.engineer_name || 'Unassigned'}</td>
                <td><StatusBadge value={t.status} /></td>
                <td>
                  {user?.role !== 'Customer' && t.status !== 'Resolved' && (
                    <button className="btn-sm primary" onClick={() => logVisit(t.id)}>
                      Log Visit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CrmModule({ rows, loading, request, refresh, notify }) {
  async function convertToCustomer(leadId) {
    if (!confirm('Convert this qualified lead into a permanent Customer account?')) return;
    try {
      notify('Converting lead to customer account...');
      await request(`/crm/${leadId}/convert`, { method: 'POST' });
      notify('Lead converted to Customer successfully!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>LEAD NO</th>
              <th>COMPANY</th>
              <th>CONTACT</th>
              <th>SOURCE</th>
              <th>STAGE</th>
              <th>DEAL VALUE</th>
              <th>NEXT FOLLOW-UP</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(l => (
              <tr key={l.id}>
                <td><b>{l.lead_no}</b></td>
                <td>{l.company_name}</td>
                <td>{l.contact_name}</td>
                <td>{l.source}</td>
                <td><StatusBadge value={l.stage} /></td>
                <td className="amount">{money(l.estimated_value)}</td>
                <td>{l.next_follow_up || '—'}</td>
                <td>
                  {l.stage !== 'Won' && (
                    <button className="btn-sm success" onClick={() => convertToCustomer(l.id)}>
                      Convert to Customer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CustomersModule({ rows, loading, request, refresh, notify }) {
  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>COMPANY NAME</th>
              <th>CONTACT PERSON</th>
              <th>EMAIL</th>
              <th>PHONE</th>
              <th>GSTIN</th>
              <th>OUTSTANDING</th>
              <th>ORDERS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(c => (
              <tr key={c.id}>
                <td><b>{c.company_name}</b></td>
                <td>{c.contact_name}</td>
                <td>{c.email}</td>
                <td>{c.phone}</td>
                <td>{c.gstin || '—'}</td>
                <td className="amount" style={{ color: Number(c.outstanding_balance) > 0 ? '#ef4444' : '#16a34a' }}>
                  {money(c.outstanding_balance)}
                </td>
                <td><b>{c.total_orders || 0}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function GenericModuleView({ page, rows, loading }) {
  return (
    <section className="panel data-panel">
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>TITLE / NAME</th>
              <th>DETAILS</th>
              <th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id || i}>
                <td>{i + 1}</td>
                <td><b>{r.name || r.title || r.po_no || r.employee_code}</b></td>
                <td>{r.description || r.email || r.department || r.designation || '—'}</td>
                <td><StatusBadge value={r.status || (r.active ? 'Active' : 'Pending')} /></td>
              </tr>
            ))}
            {rows.length === 0 && !loading && (
              <tr><td colSpan={4} style={{ textAlign: 'center', padding: 30 }}>No records found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StatusBadge({ value }) {
  const map = {
    New: 'gray',
    Qualified: 'blue',
    Proposal: 'purple',
    Negotiation: 'orange',
    Won: 'green',
    Lost: 'red',
    Draft: 'gray',
    Approved: 'green',
    Sent: 'blue',
    Accepted: 'green',
    Rejected: 'red',
    'Order Received': 'blue',
    Engineering: 'purple',
    'In Progress': 'blue',
    'Quality Check': 'orange',
    'Ready to Dispatch': 'teal',
    Dispatched: 'purple',
    Delivered: 'green',
    Unpaid: 'orange',
    'Partially Paid': 'purple',
    Paid: 'green',
    Completed: 'green',
    Open: 'orange',
    Active: 'green'
  };
  return <span className={`status ${map[value] || 'gray'}`}><i />{value || '—'}</span>;
}

function PriorityBadge({ value }) {
  const map = { Critical: 'red', High: 'orange', Medium: 'blue', Low: 'gray' };
  return <span className={`status ${map[value] || 'gray'}`}><i />{value}</span>;
}

// Universal Create Modal
function CreateModal({ page, close, request, notify, reload, lineItems, setLineItems }) {
  const [formData, setFormData] = useState({});

  async function handleSave() {
    try {
      if (page === 'Quotations') {
        const custs = await request('/customers');
        const custId = formData.customer_id || custs.customers?.[0]?.id || custs[0]?.id;
        await request('/quotations', {
          method: 'POST',
          body: JSON.stringify({
            customer_id: custId,
            items: lineItems
          })
        });
      } else if (page === 'Leads & CRM') {
        await request('/crm', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
      } else if (page === 'Customers') {
        await request('/customers', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
      } else if (page === 'Inventory') {
        await request('/inventory/products', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
      } else if (page === 'Service Desk') {
        const custs = await request('/customers');
        const custId = formData.customer_id || custs.customers?.[0]?.id || custs[0]?.id;
        await request('/service/tickets', {
          method: 'POST',
          body: JSON.stringify({ ...formData, customer_id: custId })
        });
      }
      notify(`${page} record created successfully`);
      close();
      reload();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <div className="modal-backdrop" onClick={close}>
      <div className={`modal ${page === 'Quotations' ? 'wide' : ''}`} onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">NEW RECORD ENTRY</span>
            <h2>Create {page}</h2>
          </div>
          <button className="icon-btn" onClick={close}><X /></button>
        </div>

        {page === 'Quotations' ? (
          <div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 11, fontWeight: 700 }}>Select Customer</label>
              <input
                placeholder="Apex Automotive Systems (Auto-mapped)"
                style={{ width: '100%', padding: '8px 10px', marginTop: 4 }}
                disabled
              />
            </div>
            <div className="line-items-builder">
              <h4 style={{ margin: '0 0 8px' }}>Quotation Line Items</h4>
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th style={{ width: 60 }}>Qty</th>
                    <th style={{ width: 100 }}>Rate (INR)</th>
                    <th style={{ width: 60 }}>GST %</th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          value={item.description}
                          onChange={e => {
                            const copy = [...lineItems];
                            copy[idx].description = e.target.value;
                            setLineItems(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={e => {
                            const copy = [...lineItems];
                            copy[idx].quantity = e.target.value;
                            setLineItems(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={item.unit_price}
                          onChange={e => {
                            const copy = [...lineItems];
                            copy[idx].unit_price = e.target.value;
                            setLineItems(copy);
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={item.gst_rate}
                          onChange={e => {
                            const copy = [...lineItems];
                            copy[idx].gst_rate = e.target.value;
                            setLineItems(copy);
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button
                className="btn-sm"
                style={{ marginTop: 8 }}
                onClick={() =>
                  setLineItems([
                    ...lineItems,
                    { description: 'PLC CPU Module 32 I/O Ethernet', quantity: 1, unit_price: 32000, gst_rate: 18 }
                  ])
                }
              >
                + Add Item Line
              </button>
            </div>
          </div>
        ) : page === 'Leads & CRM' ? (
          <div>
            <label className="field">Company Name<input onChange={e => setFormData({ ...formData, company_name: e.target.value })} /></label>
            <label className="field">Contact Person<input onChange={e => setFormData({ ...formData, contact_name: e.target.value })} /></label>
            <label className="field">Email<input onChange={e => setFormData({ ...formData, email: e.target.value })} /></label>
            <label className="field">Phone<input onChange={e => setFormData({ ...formData, phone: e.target.value })} /></label>
            <label className="field">Estimated Value<input type="number" onChange={e => setFormData({ ...formData, estimated_value: e.target.value })} /></label>
            <label className="field">Requirement<input onChange={e => setFormData({ ...formData, requirement: e.target.value })} /></label>
          </div>
        ) : (
          <div>
            <label className="field">Title / Name<input onChange={e => setFormData({ ...formData, name: e.target.value })} /></label>
            <label className="field">SKU / Code<input onChange={e => setFormData({ ...formData, sku: e.target.value })} /></label>
            <label className="field">Rate / Price<input type="number" onChange={e => setFormData({ ...formData, selling_price: e.target.value })} /></label>
            <label className="field">Category<input onChange={e => setFormData({ ...formData, category: e.target.value })} /></label>
          </div>
        )}

        <div className="modal-actions">
          <button className="outline" onClick={close}>Cancel</button>
          <button className="primary" onClick={handleSave}>Save Record <ArrowUpRight size={16} /></button>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
