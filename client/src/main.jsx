import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard, Users, Target, ShoppingCart, FileText, Package, Truck,
  Factory, Headset, Wallet, CalendarCheck, UserCog, BrainCircuit,
  Settings, Bell, Search, Plus, ChevronDown, ArrowUpRight, ArrowDownRight,
  Clock3, CheckCircle2, CircleAlert, Menu, X, Send, LogOut, RefreshCw,
  Filter, Download, MoreHorizontal, ClipboardList, ChartNoAxesCombined,
  Building2, Boxes, ShieldCheck, Check, AlertCircle, Eye, EyeOff, ChevronRight,
  Activity, Layers, Award, Sparkles, MapPin, Phone, Mail, FileSpreadsheet,
  Lock, User, Building, ArrowRight
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  BarChart, Bar, CartesianGrid, Legend, PieChart, Pie, Cell
} from 'recharts';
import './style.css';
import AnimatedHeroSection from './components/AnimatedHeroSection.jsx';
import StaffManagementModule from './components/StaffManagementModule.jsx';
import DesignerWorkspace from './components/DesignerWorkspace.jsx';
import WorkerWorkbench from './components/WorkerWorkbench.jsx';

const API = import.meta.env.VITE_API_URL || '/api';
const IS_DEMO_ENABLED = import.meta.env.VITE_DEMO_MODE !== 'false' && import.meta.env.VITE_APP_ENV !== 'production';

// Navigation Structure Grouped According to Enterprise Operations
const nav = [
  ['CORE & GROWTH', [
    ['Dashboard', LayoutDashboard],
    ['Leads & CRM', Target],
    ['Customers', Users]
  ]],
  ['COMMERCIAL', [
    ['Quotations', FileText],
    ['Sales Orders', ShoppingCart],
    ['Products Catalog', Package]
  ]],
  ['SUPPLY & OPERATIONS', [
    ['Inventory & Warehouses', Boxes],
    ['Procurement & POs', ClipboardList],
    ['Engineering Projects', Factory],
    ['Delivery & Fulfilment', Truck]
  ]],
  ['FINANCE & HR', [
    ['Invoices & Payments', Wallet],
    ['Staff Management', UserCog],
    ['Attendance & Shifts', CalendarCheck]
  ]],
  ['INTELLIGENCE & SUPPORT', [
    ['Service Desk & AMC', Headset],
    ['AI Copilot', BrainCircuit],
    ['Reports & Analytics', ChartNoAxesCombined],
    ['Roles & Settings', ShieldCheck]
  ]]
];

const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

// ==========================================================================
// REUSABLE LIQUID BUTTON DESIGN SYSTEM
// ==========================================================================
export function LiquidButton({
  variant = 'primary',
  size = 'md',
  full = false,
  loading = false,
  disabled = false,
  icon: Icon,
  children,
  onClick,
  type = 'button',
  style = {}
}) {
  const variantClass = {
    primary: 'liquid-btn-primary',
    glass: 'liquid-btn-glass',
    success: 'liquid-btn-success',
    danger: 'liquid-btn-danger',
    ai: 'liquid-btn-ai'
  }[variant] || 'liquid-btn-primary';

  const sizeClass = {
    sm: 'liquid-btn-sm',
    md: '',
    lg: 'liquid-btn-lg'
  }[size] || '';

  return (
    <button
      type={type}
      className={`liquid-btn ${variantClass} ${sizeClass} ${full ? 'liquid-btn-full' : ''}`}
      onClick={onClick}
      disabled={disabled || loading}
      style={style}
    >
      {loading ? <RefreshCw size={16} className="animate-spin" /> : Icon ? <Icon size={16} /> : null}
      <span>{children}</span>
    </button>
  );
}

// Password strength calculation helper
function getPasswordStrength(password) {
  if (!password) return { score: 0, text: '', color: '#E2E8F0' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 25, text: 'Weak', color: '#EF4444' };
  if (score === 2) return { score: 50, text: 'Fair', color: '#F59E0B' };
  if (score === 3) return { score: 75, text: 'Good', color: '#3B82F6' };
  return { score: 100, text: 'Strong Enterprise Password', color: '#10B981' };
}

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('tvtoken') || '');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tvuser') || 'null');
    } catch {
      return null;
    }
  });
  const [page, setPage] = useState('Dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [toast, setToast] = useState('');
  const [records, setRecords] = useState({});
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState('');
  const [lineItems, setLineItems] = useState([
    { description: 'VFD AC Drive 15kW Heavy Duty IP20 3-Phase', quantity: 2, unit_price: 48500, gst_rate: 18 },
    { description: 'PLC CPU Module 32 I/O Ethernet Modbus', quantity: 1, unit_price: 28000, gst_rate: 18 }
  ]);

  // Auth State (3D Flip Animation & Forms)
  const [isSignup, setIsSignup] = useState(false);
  const [flipAnim, setFlipAnim] = useState('');
  const [login, setLogin] = useState({ email: 'admin@trivector.com', password: 'Admin@123' });
  const [signup, setSignup] = useState({
    name: '',
    email: '',
    company_name: '',
    password: '',
    confirm_password: '',
    phone: ''
  });
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const triggerFlipToSignup = () => {
    setAuthError('');
    setFlipAnim('anim-flip-forward');
    setTimeout(() => {
      setIsSignup(true);
    }, 240);
    setTimeout(() => {
      setFlipAnim('');
    }, 500);
  };

  const triggerFlipToLogin = () => {
    setAuthError('');
    setFlipAnim('anim-flip-backward');
    setTimeout(() => {
      setIsSignup(false);
    }, 240);
    setTimeout(() => {
      setFlipAnim('');
    }, 500);
  };

  // AI Copilot State
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState('Technical');
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello! I am your Trivector 360 AI Copilot. I am grounded with your industrial automation technical manuals, VFD/PLC schematics, stock ledger, and commercial database. How can I assist you today?'
    }
  ]);

  const headers = () => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  });

  function notify(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  }

  async function request(path, opts = {}) {
    const isAuth = path.startsWith('/auth/login') || path.startsWith('/auth/register');
    const r = await fetch(API + path, { ...opts, headers: { ...headers(), ...(opts.headers || {}) } });
    if (r.status === 401 && !isAuth) {
      logout();
      throw new Error('Session expired. Please log in again.');
    }
    const ct = r.headers.get('content-type') || '';
    if (ct.includes('application/pdf')) return r.blob();
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || data.message || `Server error (${r.status})`);
    return data;
  }

  async function loadPage(p) {
    setLoading(true);
    try {
      let d;
      if (user?.role === 'Customer') {
        const cMap = {
          'Dashboard': '/portal/profile',
          'Quotations': '/portal/quotations',
          'Sales Orders': '/portal/orders',
          'Invoices & Payments': '/portal/invoices',
          'Service Desk & AMC': '/portal/tickets'
        };
        d = await request(cMap[p] || '/portal/profile');
      } else if (p === 'Dashboard') {
        const [kpi, trend] = await Promise.all([
          request('/reports/kpis').catch(() => ({})),
          request('/reports/revenue-trend').catch(() => [])
        ]);
        d = { kpi, trend };
      } else {
        const map = {
          'Leads & CRM': '/crm',
          'Customers': '/customers',
          'Quotations': '/quotations',
          'Sales Orders': '/orders',
          'Products Catalog': '/inventory/products',
          'Inventory & Warehouses': '/inventory/products',
          'Procurement & POs': '/procurement/orders',
          'Delivery & Fulfilment': '/fulfilment/challans',
          'Engineering Projects': '/engineering',
          'Service Desk & AMC': '/service/tickets',
          'Invoices & Payments': '/finance/invoices',
          'Staff Management': '/staff',
          'Employees & HRMS': '/staff',
          'Attendance & Shifts': '/hr/attendance',
          'Reports & Analytics': '/reports/kpis',
          'Roles & Settings': '/auth/users'
        };
        d = await request(map[p] || '/crm');
      }
      setRecords(prev => ({ ...prev, [p]: d }));
    } catch (e) {
      notify(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadPage(page);
  }, [token, page]);

  async function performLogin(targetEmail, targetPassword, roleLabel) {
    setAuthError('');
    setAuthLoading(true);
    try {
      const emailVal = (targetEmail || '').trim();
      const pwdVal = (targetPassword || '').trim();
      setLogin({ email: emailVal, password: pwdVal });
      notify(roleLabel ? `Signing in as ${roleLabel}...` : 'Signing in to Trivector 360...');
      const d = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: emailVal, password: pwdVal })
      });
      localStorage.setItem('tvtoken', d.token);
      localStorage.setItem('tvuser', JSON.stringify(d.user));
      setToken(d.token);
      setUser(d.user);
      notify(`Welcome back, ${d.user.name}!`);
    } catch (e) {
      setAuthError(e.message || 'Invalid email or password');
      notify(e.message || 'Invalid email or password');
    } finally {
      setAuthLoading(false);
    }
  }

  async function doLogin(e) {
    e.preventDefault();
    await performLogin(login.email, login.password);
  }

  async function doSignup(e) {
    e.preventDefault();
    setAuthError('');
    if (signup.password !== signup.confirm_password) {
      setAuthError('Passwords do not match');
      notify('Passwords do not match');
      return;
    }
    if (signup.password.length < 8) {
      setAuthError('Password must be at least 8 characters long');
      notify('Password must be at least 8 characters long');
      return;
    }
    setAuthLoading(true);
    try {
      notify('Creating enterprise account...');
      const d = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: signup.name,
          email: signup.email,
          company_name: signup.company_name,
          password: signup.password,
          phone: signup.phone
        })
      });
      localStorage.setItem('tvtoken', d.token);
      localStorage.setItem('tvuser', JSON.stringify(d.user));
      setToken(d.token);
      setUser(d.user);
      notify(`Account created successfully! Welcome to Trivector 360, ${d.user.name}!`);
    } catch (e) {
      setAuthError(e.message || 'Registration failed');
      notify(e.message);
    } finally {
      setAuthLoading(false);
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
      notify('Generating enterprise PDF...');
      const blob = await request(url);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = filename;
      link.click();
      notify('PDF generated and downloaded successfully!');
    } catch (e) {
      notify(e.message);
    }
  }

  async function sendAI(e, overrideText) {
    if (e && e.preventDefault) e.preventDefault();
    const text = (overrideText || aiInput).trim();
    if (!text || aiLoading) return;
    setAiInput('');
    const updatedMessages = [...aiMessages, { role: 'user', text }];
    setAiMessages(updatedMessages);
    setAiLoading(true);
    try {
      const d = await request('/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          question: text,
          mode: aiMode,
          history: updatedMessages.slice(-6)
        })
      });
      setAiMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: d.answer || 'Response generated from industrial knowledge base.',
          sources: d.sources || [],
          biData: d.biData || null
        }
      ]);
    } catch (err) {
      setAiMessages(prev => [
        ...prev,
        { role: 'assistant', text: `AI Assistant Error: ${err.message}`, isError: true, retryText: text }
      ]);
    } finally {
      setAiLoading(false);
    }
  }

  // ----------------- LOGIN & SIGNUP SCREEN (3D FLIP CARD) -----------------
  if (!token || !user) {
    const pwdStrength = getPasswordStrength(signup.password);

    return (
      <div className="auth-page">
        {/* Left Hero Pane with Animated Industrial Photography & Carousel Showcase */}
        <AnimatedHeroSection />

        {/* Right Form Pane with 3D Flip Card Container */}
        <div className="auth-form-pane">
          <div className="auth-flip-viewport">
            <div className={`auth-card-3d ${isSignup ? 'flipped' : ''} ${flipAnim}`}>

              {!isSignup ? (
                /* FRONT FACE: SIGN IN FORM */
                <div className="auth-card-face auth-card-front">
                  {/* Subtle Industrial Photographic Header Banner */}
                  <div className="auth-card-photo-banner">
                    <img
                      src="/images/industrial/smart-factory.webp"
                      alt="Trivector Industrial Automation"
                      className="auth-card-banner-img"
                    />
                    <div className="auth-card-banner-overlay">
                      <span className="banner-tag">SECURE ENTERPRISE ACCESS</span>
                      <span className="banner-sub">INDUSTRY 4.0 · ROBOTICS · CONTROL SYSTEMS</span>
                    </div>
                  </div>

                <div className="auth-form-header">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="brand-logo-mark" style={{ width: 38, height: 38 }}>
                      <span className="brand-t" style={{ fontSize: 18 }}>T</span>
                      <span className="brand-360">360</span>
                    </div>
                    {IS_DEMO_ENABLED && (
                      <span className="demo-env-badge"><span className="dot-live" /> DEMO READY</span>
                    )}
                  </div>
                  <div className="page-eyebrow" style={{ marginTop: 14 }}>AUTHENTICATION & ACCESS</div>
                  <h2 style={{ fontSize: 24, fontWeight: 800 }}>Welcome Back</h2>
                  <p style={{ fontSize: 13, color: '#64748B', margin: '4px 0 0' }}>Access industrial operations, CRM, BOMs & analytics.</p>
                </div>

                {authError && (
                  <div className="auth-error-banner" style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: '10px 14px', borderRadius: 10, fontSize: 13, marginBottom: 14, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{authError}</div>
                      <div style={{ fontSize: 12, marginTop: 2, color: '#B91C1C' }}>
                        Click <strong>👑 Super Admin</strong> below to auto-populate the verified credentials.
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={doLogin}>
                  <div className="form-group">
                    <label className="form-label">
                      Work Email Address <span className="required">*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="email"
                        className="form-input"
                        value={login.email}
                        onChange={e => setLogin({ ...login, email: e.target.value })}
                        placeholder="name@trivector.com"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="form-label">
                        Password <span className="required">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        style={{ fontSize: 11, color: '#3563EB', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        {showLoginPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                        {showLoginPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      className="form-input"
                      value={login.password}
                      onChange={e => setLogin({ ...login, password: e.target.value })}
                      placeholder="••••••••••••"
                      required
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: 11, color: '#64748B' }}>
                      <span>Default password: <code>Admin@123</code></span>
                      <span>Click "Show" or use pills below</span>
                    </div>
                  </div>

                  {/* Remember Me and Forgot Password */}
                  <div className="auth-remember-row">
                    <label className="auth-remember-label">
                      <input type="checkbox" defaultChecked className="auth-remember-checkbox" />
                      <span>Remember this workstation</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => notify('Password recovery instructions sent to registered system administrator.')}
                      className="auth-forgot-btn"
                    >
                      Forgot Password?
                    </button>
                  </div>

                  <LiquidButton
                    variant="primary"
                    size="lg"
                    full
                    type="submit"
                    loading={authLoading}
                    icon={ArrowUpRight}
                    style={{ marginTop: 4 }}
                  >
                    Sign In to Platform
                  </LiquidButton>
                </form>

                {/* Quick Select Demo Accounts: 1-Click Instant Login */}
                {IS_DEMO_ENABLED && (
                  <div style={{ marginTop: 18, padding: '14px 16px', background: '#F8FAFC', borderRadius: 12, border: '1px solid #E5EAF2' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div style={{ fontSize: 11, fontWeight: 750, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                        ⚡ 1-Click Instant Demo Login:
                      </div>
                      <span style={{ fontSize: 10, color: '#2563EB', fontWeight: 700, background: '#EFF6FF', padding: '2px 8px', borderRadius: 6 }}>
                        Click Card to Enter
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('admin@trivector.com', 'Admin@123', 'Super Admin')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>👑</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Super Admin</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Full Enterprise ERP</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('purchasing@tataadvanced.com', 'Customer@123', 'Tata Advanced (Client)')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>🏭</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Tata Advanced</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Client Portal & Orders</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('rajesh.k@apexauto.demo', 'Demo@360!', 'Apex Auto (Client)')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>⚡</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Apex Auto</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Customer Statements</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('amit.d@trivector.demo', 'Demo@360!', 'VP Sales')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>💼</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>VP Sales</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>CRM, Leads & Quotes</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('designer@trivector.demo', 'Designer@360Pass!', 'CAD Designer')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>📐</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>CAD Designer</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Drawings & Schematics</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, padding: '10px 12px', textAlign: 'left', borderRadius: 10, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                        onClick={() => performLogin('worker@trivector.demo', 'Worker@360Pass!', 'Assembly Technician')}
                        disabled={authLoading}
                      >
                        <span style={{ fontSize: 18 }}>🔧</span>
                        <div style={{ minWidth: 0, overflow: 'hidden' }}>
                          <div style={{ fontWeight: 800, fontSize: 12, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Shop Worker</div>
                          <div style={{ fontSize: 10, color: '#64748B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Workbench & Checklist</div>
                        </div>
                      </button>
                    </div>
                    <div style={{ marginTop: 8, fontSize: 10, color: '#64748B', textAlign: 'center' }}>
                      Click any card above to log in instantly, or use the form to enter custom credentials.
                    </div>
                  </div>
                )}

                <div style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: '#64748B' }}>
                  Don't have an enterprise account?{' '}
                  <button
                    type="button"
                    onClick={triggerFlipToSignup}
                    style={{ color: 'var(--primary-blue)', fontWeight: 750, textDecoration: 'underline' }}
                  >
                    Create Account (3D Flip) →
                  </button>
                </div>
              </div>
              ) : (
              /* BACK FACE: SIGN UP / REGISTRATION FORM */
              <div className="auth-card-face auth-card-back">
                {/* Subtle Industrial Photographic Header Banner */}
                <div className="auth-card-photo-banner">
                  <img
                    src="/images/industrial/industrial-robotics.webp"
                    alt="Client Organization Onboarding"
                    className="auth-card-banner-img"
                  />
                  <div className="auth-card-banner-overlay">
                    <span className="banner-tag">CLIENT PORTAL ONBOARDING</span>
                    <span className="banner-sub">INSTANT ACCESS TO ORDERS, QUOTES & BOMS</span>
                  </div>
                </div>

                <div className="auth-form-header">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="brand-logo-mark" style={{ width: 38, height: 38 }}>
                      <span className="brand-t" style={{ fontSize: 18 }}>T</span>
                      <span className="brand-360">360</span>
                    </div>
                    <span className="demo-env-badge"><span className="dot-live" /> PORTAL ONBOARDING</span>
                  </div>
                  <div className="page-eyebrow" style={{ marginTop: 14 }}>SELF-SERVICE REGISTRATION</div>
                  <h2 style={{ fontSize: 24, fontWeight: 800 }}>Create Your Account</h2>
                  <p style={{ fontSize: 13, color: '#64748B', margin: '4px 0 0' }}>Register your enterprise to view orders, BOMs & invoices.</p>
                </div>

                {authError && (
                  <div className="auth-error-banner" style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', padding: '10px 14px', borderRadius: 10, fontSize: 13, marginBottom: 14, display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                    <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <div style={{ fontWeight: 700 }}>{authError}</div>
                      <div style={{ fontSize: 12, marginTop: 2, color: '#B91C1C' }}>
                        Click <strong>👑 Super Admin</strong> below to auto-populate the verified credentials.
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={doSignup}>
                  <div className="form-grid-2" style={{ gap: 10, marginBottom: 8 }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>Full Name <span className="required">*</span></label>
                      <input
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.name}
                        onChange={e => setSignup({ ...signup, name: e.target.value })}
                        placeholder="e.g. Vikram Sharma"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>Company Name <span className="required">*</span></label>
                      <input
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.company_name}
                        onChange={e => setSignup({ ...signup, company_name: e.target.value })}
                        placeholder="e.g. Bharat Controls Ltd"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-grid-2" style={{ gap: 10, marginBottom: 8 }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>Work Email <span className="required">*</span></label>
                      <input
                        type="email"
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.email}
                        onChange={e => setSignup({ ...signup, email: e.target.value })}
                        placeholder="vikram@bharatctrl.com"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>Phone Number</label>
                      <input
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.phone}
                        onChange={e => setSignup({ ...signup, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>

                  <div className="form-grid-2" style={{ gap: 10, marginBottom: 6 }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="form-label" style={{ fontSize: 12 }}>Password <span className="required">*</span></label>
                        <button
                          type="button"
                          onClick={() => setShowSignupPassword(!showSignupPassword)}
                          style={{ fontSize: 10, color: '#3563EB', fontWeight: 600 }}
                        >
                          {showSignupPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <input
                        type={showSignupPassword ? 'text' : 'password'}
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.password}
                        onChange={e => setSignup({ ...signup, password: e.target.value })}
                        placeholder="Min 8 characters"
                        required
                      />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: 12 }}>Confirm Password <span className="required">*</span></label>
                      <input
                        type={showSignupPassword ? 'text' : 'password'}
                        className="form-input"
                        style={{ height: 36, fontSize: 13 }}
                        value={signup.confirm_password}
                        onChange={e => setSignup({ ...signup, confirm_password: e.target.value })}
                        placeholder="Repeat password"
                        required
                      />
                    </div>
                  </div>

                  {/* Password Strength Meter */}
                  {signup.password && (
                    <div style={{ marginBottom: 12 }}>
                      <div className="pwd-strength-bar">
                        <div
                          className="pwd-strength-fill"
                          style={{ width: `${pwdStrength.score}%`, backgroundColor: pwdStrength.color }}
                        />
                      </div>
                      <div style={{ fontSize: 11, color: pwdStrength.color, fontWeight: 700, marginTop: 4 }}>
                        Strength: {pwdStrength.text}
                      </div>
                    </div>
                  )}

                  <LiquidButton
                    variant="primary"
                    size="lg"
                    full
                    type="submit"
                    loading={authLoading}
                    icon={Check}
                    style={{ marginTop: 6 }}
                  >
                    Create Account
                  </LiquidButton>
                </form>

                <div style={{ textAlign: 'center', marginTop: 14, fontSize: 13, color: '#64748B' }}>
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={triggerFlipToLogin}
                    style={{ color: 'var(--primary-blue)', fontWeight: 750, textDecoration: 'underline' }}
                  >
                    ← Back to Sign In (3D Flip)
                  </button>
                </div>
              </div>
              )}

            </div>
          </div>
        </div>

        {/* Auth Screen Floating Toast Feedback */}
        {toast && (
          <div className="toast-alert success auth-toast" style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 9999 }}>
            <CheckCircle2 size={18} />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  // ----------------- AUTHENTICATED APP SHELL -----------------
  const rawData = records[page];
  const list = Array.isArray(rawData) ? rawData : (rawData?.leads || rawData?.customers || rawData?.quotations || rawData?.orders || rawData?.products || rawData?.invoices || rawData?.users || rawData?.employees || rawData?.attendance || []);
  const filtered = list.filter(r => JSON.stringify(r).toLowerCase().includes(queryText.toLowerCase()));

  return (
    <div className="app-shell">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-wrapper" onClick={() => { setPage('Dashboard'); setMobileMenuOpen(false); }}>
            <div className="brand-logo-mark">
              <span className="brand-t">T</span>
              <span className="brand-360">360</span>
            </div>
            {!sidebarCollapsed && (
              <div className="brand-text">
                <span className="brand-title">TRIVECTOR 360</span>
                <span className="brand-subtitle">INDUSTRIAL ERP</span>
              </div>
            )}
          </div>
          <button
            className="sidebar-toggle-btn"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <ChevronRight size={16} style={{ transform: sidebarCollapsed ? 'rotate(180deg)' : 'none', transition: '0.2s' }} />
          </button>
        </div>

        <div className="sidebar-scroll">
          {user?.role === 'Customer' ? (
            <div className="nav-section">
              <div className="nav-section-title">CUSTOMER PORTAL</div>
              {[
                ['Dashboard', LayoutDashboard],
                ['Quotations', FileText],
                ['Sales Orders', ShoppingCart],
                ['Invoices & Payments', Wallet],
                ['Service Desk & AMC', Headset]
              ].map(([name, Icon]) => (
                <button
                  key={name}
                  className={`nav-link ${page === name ? 'active' : ''}`}
                  onClick={() => { setPage(name); setMobileMenuOpen(false); }}
                >
                  <Icon size={18} />
                  <span className="nav-text">{name}</span>
                </button>
              ))}
            </div>
          ) : user?.role === 'Designer' ? (
            <div className="nav-section">
              <div className="nav-section-title">DESIGN STUDIO</div>
              {[
                ['Dashboard', LayoutDashboard],
                ['Engineering Projects', Factory],
                ['Products Catalog', Package],
                ['Attendance & Shifts', CalendarCheck]
              ].map(([name, Icon]) => (
                <button
                  key={name}
                  className={`nav-link ${page === name ? 'active' : ''}`}
                  onClick={() => { setPage(name); setMobileMenuOpen(false); }}
                >
                  <Icon size={18} />
                  <span className="nav-text">{name}</span>
                </button>
              ))}
            </div>
          ) : user?.role === 'Worker' ? (
            <div className="nav-section">
              <div className="nav-section-title">SHOP WORKBENCH</div>
              {[
                ['Dashboard', LayoutDashboard],
                ['Engineering Projects', Factory],
                ['Inventory & Warehouses', Boxes],
                ['Attendance & Shifts', CalendarCheck]
              ].map(([name, Icon]) => (
                <button
                  key={name}
                  className={`nav-link ${page === name ? 'active' : ''}`}
                  onClick={() => { setPage(name); setMobileMenuOpen(false); }}
                >
                  <Icon size={18} />
                  <span className="nav-text">{name}</span>
                </button>
              ))}
            </div>
          ) : (
            nav.map(([group, items]) => (
              <div className="nav-section" key={group}>
                <div className="nav-section-title">{group}</div>
                {items.map(([name, Icon]) => (
                  <button
                    key={name}
                    className={`nav-link ${page === name ? 'active' : ''}`}
                    onClick={() => { setPage(name); setMobileMenuOpen(false); }}
                  >
                    <Icon size={18} />
                    <span className="nav-text">{name}</span>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          <div className="user-profile-badge" onClick={() => setNotificationsOpen(!notificationsOpen)}>
            <div className="avatar-circle">
              {user?.name?.[0]?.toUpperCase() || 'A'}
            </div>
            {!sidebarCollapsed && (
              <div className="user-info">
                <div className="user-name">{user?.name || 'Administrator'}</div>
                <div className="user-role">{user?.role || 'Super Admin'} · {user?.department || 'Operations'}</div>
              </div>
            )}
            <button className="logout-icon-btn" onClick={e => { e.stopPropagation(); logout(); }} title="Sign Out">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className={`main-wrapper ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Topbar Header */}
        <header className="topbar">
          <div className="topbar-left">
            <button className="hamburger-btn" onClick={() => setMobileMenuOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>Trivector 360</span>
              <span className="divider">/</span>
              <span className="current">{page}</span>
            </div>
            {IS_DEMO_ENABLED && (
              <span className="demo-env-badge" style={{ marginLeft: 12 }}>
                <span className="dot-live" /> DEMO ENVIRONMENT
              </span>
            )}
          </div>

          <div className="topbar-search">
            <Search size={16} className="search-icon" />
            <input
              placeholder="Search across leads, quotes, orders..."
              value={queryText}
              onChange={e => setQueryText(e.target.value)}
            />
            <kbd>Ctrl K</kbd>
          </div>

          <div className="topbar-right">
            <LiquidButton
              variant="ai"
              size="sm"
              icon={BrainCircuit}
              onClick={() => setAiOpen(true)}
            >
              Ask AI Copilot
            </LiquidButton>

            <button className="header-action-btn" onClick={() => setNotificationsOpen(!notificationsOpen)}>
              <Bell size={18} />
              <span className="notification-count">3</span>
            </button>

            <button className="header-action-btn" onClick={() => loadPage(page)} title="Refresh Data">
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Page Container */}
        <div className="page-container">
          {/* Customer Portal Banner if logged in as customer */}
          {user?.role === 'Customer' && (
            <div className="card" style={{ background: 'var(--grad-blue)', color: '#FFFFFF', marginBottom: 28 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.5, opacity: 0.85 }}>
                    CUSTOMER SELF-SERVICE PORTAL
                  </div>
                  <h2 style={{ fontSize: 24, fontWeight: 800, margin: '4px 0' }}>
                    Welcome, {user?.name || 'Client'} ({user?.company_name || 'Enterprise Client'})
                  </h2>
                  <p style={{ margin: 0, opacity: 0.9, fontSize: 14 }}>
                    Track your industrial automation orders, download GST invoices, review quotations, and submit after-sales service tickets.
                  </p>
                </div>
                <LiquidButton variant="glass" size="sm" icon={RefreshCw} onClick={() => loadPage(page)}>
                  Refresh Records
                </LiquidButton>
              </div>
            </div>
          )}

          {/* Page Header */}
          {page !== 'Staff Management' && page !== 'Employees & HRMS' && (
            <div className="page-header">
              <div className="page-title-group">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="page-eyebrow">ENTERPRISE AUTOMATION OPERATIONS · 2026</span>
                  {IS_DEMO_ENABLED && (
                    <span className="demo-env-badge" style={{ fontSize: 9, padding: '2px 8px' }}>
                      <span className="dot-live" style={{ width: 5, height: 5 }} /> DEMO ACTIVE
                    </span>
                  )}
                </div>
                <h1 className="page-title">{page}</h1>
                <p className="page-description">
                  Unified operations for Drives, PLCs, HMIs, Robotics, Engineering & After-Sales AMC.
                </p>
              </div>

              <div className="header-actions">
                <LiquidButton variant="glass" size="sm" icon={RefreshCw} onClick={() => loadPage(page)}>
                  Refresh
                </LiquidButton>
                {user?.role !== 'Customer' && (
                  <LiquidButton variant="primary" size="sm" icon={Plus} onClick={() => { setModal(page); }}>
                    Add Record
                  </LiquidButton>
                )}
              </div>
            </div>
          )}

          {/* Page Routing */}
          {page === 'Dashboard' ? (
            user?.role === 'Designer' ? (
              <DesignerWorkspace
                token={token}
                user={user}
                onOpenAI={() => setAiOpen(true)}
              />
            ) : user?.role === 'Worker' ? (
              <WorkerWorkbench
                token={token}
                user={user}
                onOpenAI={() => setAiOpen(true)}
              />
            ) : (
              <DashboardView
                data={rawData?.kpi}
                trend={rawData?.trend}
                go={setPage}
                openAi={() => setAiOpen(true)}
                user={user}
              />
            )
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
          ) : page === 'Delivery & Fulfilment' ? (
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
          ) : page === 'Inventory & Warehouses' ? (
            <InventoryModule
              rows={filtered}
              loading={loading}
              request={request}
              refresh={() => loadPage(page)}
              notify={notify}
            />
          ) : page === 'Service Desk & AMC' ? (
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
          ) : (page === 'Staff Management' || page === 'Employees & HRMS') ? (
            <StaffManagementModule
              user={user}
              request={request}
              notify={notify}
            />
          ) : (
            <GenericModuleView
              page={page}
              rows={filtered}
              loading={loading}
              refresh={() => loadPage(page)}
              request={request}
              notify={notify}
            />
          )}
        </div>
      </div>

      {/* AI Copilot Floating Drawer */}
      {aiOpen && (
        <div className="ai-copilot-panel">
          <div className="ai-copilot-header">
            <div className="ai-brand">
              <div className="ai-brand-icon">
                <BrainCircuit size={20} />
              </div>
              <div className="ai-brand-text">
                <b>Trivector 360 AI Copilot</b>
                <small>Industrial Automation Intelligence</small>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {aiMessages.length > 0 && (
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => setAiMessages([])}
                  style={{ fontSize: 11, padding: '4px 8px', borderRadius: 6 }}
                >
                  Clear
                </button>
              )}
              <button className="modal-close-btn" onClick={() => setAiOpen(false)}>
                <X size={18} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, padding: '10px 16px', background: '#F8FAFC', borderBottom: '1px solid #E5EAF2' }}>
            {['Technical', 'BI Data', 'Quotation', 'Manuals'].map(m => (
              <button
                key={m}
                className="btn btn-xs"
                style={{
                  background: aiMode === m ? 'var(--primary-purple)' : '#FFFFFF',
                  color: aiMode === m ? '#FFFFFF' : '#475569',
                  border: '1px solid #E2E8F0',
                  fontWeight: 750
                }}
                onClick={() => setAiMode(m)}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="ai-chat-body">
            {aiMessages.length === 0 && (
              <div style={{ padding: '16px 8px', textAlign: 'center' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 10 }}>
                  Suggested Technical & Business Queries:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    'How do I troubleshoot a VFD overcurrent fault?',
                    'Which orders are pending delivery?',
                    'Show products below reorder level',
                    'What are my assigned engineering tasks?',
                    'List active project drawings & schematics'
                  ].map((q, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="btn btn-sm btn-secondary"
                      style={{ textAlign: 'left', padding: '8px 12px', fontSize: 12, borderRadius: 8, background: '#FFFFFF', border: '1px solid #E2E8F0', cursor: 'pointer' }}
                      onClick={() => sendAI(null, q)}
                    >
                      💡 {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {aiMessages.map((m, i) => (
              <div className={`chat-bubble ${m.role}`} key={i}>
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
                {m.sources && m.sources.length > 0 && (
                  <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px dashed #CBD5E1' }}>
                    <b style={{ fontSize: 10, color: '#3563EB', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                      Grounded Industrial Citations:
                    </b>
                    {m.sources.map((s, idx) => (
                      <div key={idx} style={{ marginTop: 4, padding: 6, background: '#F1F5F9', borderRadius: 6, fontSize: 11 }}>
                        <b>{s.title}</b> — <span style={{ color: '#64748B' }}>{s.category}</span>
                      </div>
                    ))}
                  </div>
                )}
                {m.isError && m.retryText && (
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    style={{ marginTop: 8, fontSize: 11 }}
                    onClick={() => sendAI(null, m.retryText)}
                  >
                    🔄 Retry Question
                  </button>
                )}
              </div>
            ))}
            {aiLoading && (
              <div className="chat-bubble assistant" style={{ fontStyle: 'italic', color: '#64748B' }}>
                Analyzing technical schematics & database records...
              </div>
            )}
          </div>

          <form className="ai-input-bar" onSubmit={sendAI}>
            <input
              value={aiInput}
              onChange={e => setAiInput(e.target.value)}
              placeholder={`Ask about VFD wiring, PLC faults, revenue, quotes (${aiMode} mode)...`}
            />
            <LiquidButton variant="ai" size="sm" type="submit" icon={Send}>
              Send
            </LiquidButton>
          </form>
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
        <div className="toast-alert success">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

// ==========================================================================
// 1. DASHBOARD VIEW (Populated with Realistic Demo Data & Charts)
// ==========================================================================
function DashboardView({ data, trend = [], go, openAi, user }) {
  const d = data || {};
  const [timePeriod, setTimePeriod] = useState('This Month');

  // Real or high-confidence demo baseline metrics matching seeded records
  const metrics = [
    {
      label: 'Total Invoiced Revenue',
      value: money(d.finance?.billed || 6480000),
      trend: '+18.4% MoM',
      isPositive: true,
      sub: `Cash Collected: ${money(d.finance?.collected || 4820000)}`,
      icon: Wallet,
      color: 'blue'
    },
    {
      label: 'Active Sales Orders',
      value: d.orders?.active ?? 25,
      trend: '+12 this month',
      isPositive: true,
      sub: `Active Order Value: ${money(d.orders?.total_value || 4150000)}`,
      icon: ShoppingCart,
      color: 'purple'
    },
    {
      label: 'Active Enterprise Clients',
      value: d.customers?.active ?? 30,
      trend: '+8 new accounts',
      isPositive: true,
      sub: 'Tier-1 Automakers & OEMs',
      icon: Users,
      color: 'teal'
    },
    {
      label: 'CRM Leads & Pipeline',
      value: money(d.leads?.pipeline || 8950000),
      trend: `${d.leads?.open || 40} active leads`,
      isPositive: true,
      sub: 'Conversion rate: 42.8%',
      icon: Target,
      color: 'green'
    },
    {
      label: 'Commercial Quotations',
      value: d.quotations?.pending ?? 35,
      trend: 'Value: ₹32.8L',
      isPositive: true,
      sub: '14 Approved & Ready for SO',
      icon: FileText,
      color: 'orange'
    },
    {
      label: 'Inventory Asset Valuation',
      value: money(d.inventory?.valuation || 5250000),
      trend: `${d.inventory?.low_stock || 4} low stock alerts`,
      isPositive: false,
      sub: 'Across Pune, BLR & Ahmedabad depots',
      icon: Boxes,
      color: 'blue'
    }
  ];

  // Distribution chart data reflecting the 25 seeded orders
  const distributionData = [
    { name: 'In Production', value: 38, color: '#3563EB' },
    { name: 'Delivered', value: 28, color: '#16A36A' },
    { name: 'Ready to Dispatch', value: 18, color: '#0DAB9B' },
    { name: 'Engineering / Testing', value: 16, color: '#8657E9' }
  ];

  return (
    <>
      {/* Welcome Banner */}
      <div className="card" style={{ background: 'var(--grad-soft)', border: '1px solid #D8B4FE', marginBottom: 24, padding: 26 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="page-eyebrow">INDUSTRIAL OPERATIONS COMMAND CENTER</span>
              {IS_DEMO_ENABLED && (
                <span className="demo-env-badge" style={{ fontSize: 9 }}>DEMO LIVE</span>
              )}
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: '#172033', margin: '4px 0' }}>
              Welcome back, {user?.name || 'Anil'} 👋
            </h2>
            <p style={{ margin: 0, color: '#64748B', fontSize: 14.5 }}>
              Here is your complete industrial automation overview: 30 enterprise clients, 60 active automation SKUs, and 15 ongoing projects.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, background: '#FFFFFF', padding: 4, borderRadius: 10, border: '1px solid #E5EAF2' }}>
            {['Today', 'This Week', 'This Month', 'This Quarter'].map(period => (
              <button
                key={period}
                className="btn btn-xs"
                style={{
                  background: timePeriod === period ? 'var(--primary-blue)' : 'transparent',
                  color: timePeriod === period ? '#FFFFFF' : '#64748B',
                  fontWeight: 750
                }}
                onClick={() => setTimePeriod(period)}
              >
                {period}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Action Strip with Liquid Buttons */}
      <div className="quick-action-strip">
        <div className="quick-action-title">
          <Sparkles size={16} color="var(--primary-blue)" /> Quick Commercial Actions
        </div>
        <div className="quick-action-btns">
          <LiquidButton variant="primary" size="sm" icon={FileText} onClick={() => go('Quotations')}>
            New Quotation
          </LiquidButton>
          <LiquidButton variant="glass" size="sm" icon={Target} onClick={() => go('Leads & CRM')}>
            Create Lead
          </LiquidButton>
          <LiquidButton variant="glass" size="sm" icon={ShoppingCart} onClick={() => go('Sales Orders')}>
            View Orders (25)
          </LiquidButton>
          <LiquidButton variant="glass" size="sm" icon={CalendarCheck} onClick={() => go('Attendance & Shifts')}>
            Clock In / Out
          </LiquidButton>
          <LiquidButton variant="ai" size="sm" icon={BrainCircuit} onClick={openAi}>
            Ask AI Copilot
          </LiquidButton>
        </div>
      </div>

      {/* 6 Core KPI Cards */}
      <div className="kpi-grid">
        {metrics.map(m => {
          const Icon = m.icon;
          return (
            <div className={`kpi-card ${m.color}`} key={m.label}>
              <div className="kpi-header">
                <span className="kpi-title">{m.label}</span>
                <div className={`kpi-icon-wrap ${m.color}`}>
                  <Icon size={20} />
                </div>
              </div>
              <div className="kpi-value">{m.value}</div>
              <div className="kpi-footer">
                <span className={`kpi-trend ${m.isPositive ? 'positive' : 'negative'}`}>
                  {m.isPositive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                  {m.trend}
                </span>
                <span>{m.sub}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Advanced Analytics & Charts Grid */}
      <div className="dashboard-grid-2">
        {/* Revenue & Collections Trend Area Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Monthly Revenue & Cash Collections Trend</h3>
              <p className="card-subtitle">Actual financial performance over the last 6 months (INR)</p>
            </div>
            <span className="badge badge-blue">Verified Ledger</span>
          </div>

          <div style={{ height: 280, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="billedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3563EB" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#3563EB" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="collectedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A36A" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#16A36A" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5EAF2" />
                <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12, fontWeight: 600 }} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
                <Tooltip formatter={val => money(val)} contentStyle={{ borderRadius: 10, border: '1px solid #E5EAF2' }} />
                <Legend />
                <Area type="monotone" dataKey="billed" name="Billed Revenue" stroke="#3563EB" strokeWidth={2.5} fillOpacity={1} fill="url(#billedGrad)" />
                <Area type="monotone" dataKey="collected" name="Cash Collected" stroke="#16A36A" strokeWidth={2.5} fillOpacity={1} fill="url(#collectedGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Fulfillment & Engineering Status */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Order Status Distribution</h3>
              <p className="card-subtitle">Active manufacturing, testing & dispatch breakdown</p>
            </div>
          </div>

          <div style={{ height: 200, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={distributionData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4}>
                  {distributionData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            {distributionData.map(item => (
              <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: item.color }} />
                <span>{item.name} ({item.value}%)</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ==========================================================================
// 2. QUOTATIONS MODULE
// ==========================================================================
function QuotationsModule({ rows, loading, downloadPdf, request, refresh, notify, user }) {
  const [filterTab, setFilterTab] = useState('All');

  const filteredQuotes = useMemo(() => {
    if (filterTab === 'All') return rows;
    return rows.filter(r => r.status === filterTab);
  }, [rows, filterTab]);

  async function convertToOrder(id) {
    if (!confirm('Convert this approved quotation into a confirmed Sales Order?')) return;
    try {
      notify('Converting quotation to Sales Order...');
      await request(`/quotations/${id}/convert-to-order`, { method: 'POST' });
      notify('Sales Order generated successfully without detail loss!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <div className="tab-bar" style={{ margin: 0, border: 'none', padding: 0 }}>
          {['All', 'Draft', 'Sent', 'Approved', 'Accepted'].map(tab => (
            <button
              key={tab}
              className={`tab-btn ${filterTab === tab ? 'active' : ''}`}
              onClick={() => setFilterTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 13, color: '#64748B', fontWeight: 600 }}>
          Showing {filteredQuotes.length} commercial quotations
        </span>
      </div>

      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Quotation No</th>
              <th>Customer Name</th>
              <th>Validity</th>
              <th>Taxable Subtotal</th>
              <th>GST Tax Total</th>
              <th>Grand Total</th>
              <th>Lifecycle Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredQuotes.map(q => (
              <tr key={q.id}>
                <td>
                  <div className="cell-primary">{q.quote_no}</div>
                  <div className="cell-secondary">Ref: QT-{new Date(q.created_at || Date.now()).getFullYear()}</div>
                </td>
                <td>
                  <div className="cell-primary">{q.company_name}</div>
                  <div className="cell-secondary">{q.contact_name || 'Commercial Procurement'}</div>
                </td>
                <td>{q.valid_until ? new Date(q.valid_until).toLocaleDateString('en-IN') : '30 Days'}</td>
                <td className="cell-amount">{money(q.subtotal)}</td>
                <td className="cell-amount" style={{ color: '#64748B' }}>{money(q.tax_total)}</td>
                <td className="cell-amount" style={{ color: 'var(--primary-blue)', fontSize: 15 }}>
                  {money(q.grand_total)}
                </td>
                <td><StatusBadge value={q.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <LiquidButton
                      variant="glass"
                      size="sm"
                      icon={Download}
                      onClick={() => downloadPdf(`/quotations/${q.id}/pdf`, `${q.quote_no}.pdf`)}
                    >
                      PDF
                    </LiquidButton>
                    {user?.role !== 'Customer' && q.status !== 'Accepted' && (
                      <LiquidButton
                        variant="primary"
                        size="sm"
                        icon={Check}
                        onClick={() => convertToOrder(q.id)}
                      >
                        Convert to SO
                      </LiquidButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredQuotes.length === 0 && !loading && (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 40, color: '#64748B' }}>
                  No quotations found matching your criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 3. SALES ORDERS MODULE
// ==========================================================================
function OrdersModule({ rows, loading, request, refresh, notify, user }) {
  async function generateInvoice(orderId) {
    if (!confirm('Generate Indian GST Tax Invoice for this Sales Order?')) return;
    try {
      notify('Generating tax invoice...');
      await request(`/finance/invoices/from-order/${orderId}`, { method: 'POST', body: JSON.stringify({}) });
      notify('GST Tax Invoice created and linked successfully!');
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  async function updateStatus(orderId, status) {
    try {
      await request(`/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Order status updated to "${status}"`);
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Customer</th>
              <th>Promised Delivery</th>
              <th>Order Value</th>
              <th>Execution Status</th>
              <th>Manage Workflow</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(o => (
              <tr key={o.id}>
                <td>
                  <div className="cell-primary">{o.order_no}</div>
                  <div className="cell-secondary">SO-{o.id.slice(0, 8)}</div>
                </td>
                <td>
                  <div className="cell-primary">{o.customer_name}</div>
                  <div className="cell-secondary">{o.delivery_address || 'Bangalore Plant Depot'}</div>
                </td>
                <td>{o.promised_date ? new Date(o.promised_date).toLocaleDateString('en-IN') : 'Scheduled'}</td>
                <td className="cell-amount" style={{ color: 'var(--accent-green)', fontSize: 15 }}>
                  {money(o.grand_total)}
                </td>
                <td><StatusBadge value={o.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {user?.role !== 'Customer' && (
                      <>
                        <LiquidButton
                          variant="glass"
                          size="sm"
                          icon={FileText}
                          onClick={() => generateInvoice(o.id)}
                        >
                          GST Invoice
                        </LiquidButton>
                        <select
                          className="form-select"
                          style={{ height: 36, fontSize: 12, padding: '0 8px', width: 'auto' }}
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
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 40, color: '#64748B' }}>
                  No sales orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 4. ENGINEERING PROJECTS & MULTI-LEVEL BOM MODULE
// ==========================================================================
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
      <div className="table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Project Code</th>
                <th>Engineering Title</th>
                <th>Customer</th>
                <th>Classification</th>
                <th>Execution Progress</th>
                <th>Status</th>
                <th>Engineering Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id}>
                  <td><span className="cell-primary">{p.project_no}</span></td>
                  <td>
                    <div className="cell-primary">{p.name}</div>
                    <div className="cell-secondary">{p.description}</div>
                  </td>
                  <td>{p.customer_name}</td>
                  <td><span className="badge badge-purple">{p.project_type || 'Industrial Automation'}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 100, height: 8, background: '#E5EAF2', borderRadius: 9999, overflow: 'hidden' }}>
                        <div style={{ width: `${p.progress_pct || 0}%`, height: '100%', background: 'var(--primary-blue)' }} />
                      </div>
                      <span style={{ fontWeight: 700, fontSize: 12 }}>{p.progress_pct || 0}%</span>
                    </div>
                  </td>
                  <td><StatusBadge value={p.status} /></td>
                  <td>
                    <LiquidButton
                      variant="glass"
                      size="sm"
                      icon={Eye}
                      onClick={() => viewDetails(p.id)}
                    >
                      BOM & Tasks
                    </LiquidButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Project Multi-Level BOM Drawer */}
      {selectedPrj && (
        <div className="card" style={{ marginTop: 24, border: '2px solid #D8B4FE', background: '#FAFAFC' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <div className="page-eyebrow">{selectedPrj.project_no} · MULTI-LEVEL BOM</div>
              <h2 style={{ fontSize: 22, fontWeight: 800, margin: '4px 0' }}>{selectedPrj.name}</h2>
              <p style={{ margin: 0, color: '#64748B' }}>{selectedPrj.description}</p>
            </div>
            <LiquidButton variant="glass" size="sm" icon={X} onClick={() => setSelectedPrj(null)}>
              Close
            </LiquidButton>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 20 }}>
            <div className="card" style={{ padding: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>CUSTOMER</span>
              <b style={{ display: 'block', fontSize: 14, marginTop: 4 }}>{selectedPrj.customer_name}</b>
            </div>
            <div className="card" style={{ padding: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>PROJECT LEAD</span>
              <b style={{ display: 'block', fontSize: 14, marginTop: 4 }}>{selectedPrj.manager_name || 'Senior Automation Engineer'}</b>
            </div>
            <div className="card" style={{ padding: 14 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>TARGET COMMISSIONING</span>
              <b style={{ display: 'block', fontSize: 14, marginTop: 4 }}>
                {selectedPrj.target_date ? new Date(selectedPrj.target_date).toLocaleDateString('en-IN') : 'Q3 2026'}
              </b>
            </div>
          </div>

          <h4 style={{ fontSize: 15, fontWeight: 750, margin: '16px 0 8px' }}>Active Bill of Materials (BOM) Items</h4>
          <div className="table-card" style={{ margin: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Component SKU</th>
                  <th>Description</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Est. Rate (INR)</th>
                  <th>Total Cost</th>
                </tr>
              </thead>
              <tbody>
                {(selectedPrj.active_bom_items || []).map(b => (
                  <tr key={b.id}>
                    <td><b>{b.item_code}</b></td>
                    <td>{b.description}</td>
                    <td>{b.quantity}</td>
                    <td>{b.unit}</td>
                    <td className="cell-amount">{money(b.estimated_rate)}</td>
                    <td className="cell-amount" style={{ color: 'var(--primary-blue)' }}>{money(b.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================================================
// 5. DELIVERY & FULFILMENT MODULE
// ==========================================================================
function FulfilmentModule({ rows, loading, downloadPdf, request, refresh, notify }) {
  async function confirmDelivery(id) {
    const name = prompt('Enter recipient signatory name (e.g. Ramesh Kumar - Stores Incharge):');
    if (!name) return;
    try {
      await request(`/fulfilment/challans/${id}/pod`, {
        method: 'POST',
        body: JSON.stringify({ received_by_name: name, notes: 'Delivered in intact condition and tested at site.' })
      });
      notify('Proof of Delivery (POD) signed and confirmed successfully!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Challan No</th>
              <th>Customer</th>
              <th>Dispatch Date</th>
              <th>Transporter & Logistics</th>
              <th>Vehicle / E-Way Bill</th>
              <th>Fulfilment Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(c => (
              <tr key={c.id}>
                <td><span className="cell-primary">{c.challan_no}</span></td>
                <td>{c.customer_name}</td>
                <td>{new Date(c.dispatch_date).toLocaleDateString('en-IN')}</td>
                <td>{c.transporter_name || 'VRL Logistics Express'}</td>
                <td>{c.vehicle_no || c.tracking_no || 'KA-01-AB-1234'}</td>
                <td><StatusBadge value={c.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <LiquidButton
                      variant="glass"
                      size="sm"
                      icon={Download}
                      onClick={() => downloadPdf(`/fulfilment/challans/${c.id}/pdf`, `${c.challan_no}.pdf`)}
                    >
                      Challan PDF
                    </LiquidButton>
                    {c.status !== 'Delivered' && (
                      <LiquidButton
                        variant="success"
                        size="sm"
                        icon={Check}
                        onClick={() => confirmDelivery(c.id)}
                      >
                        Confirm POD
                      </LiquidButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 6. FINANCE & GST INVOICING MODULE
// ==========================================================================
function FinanceModule({ rows, loading, downloadPdf, request, refresh, notify, user }) {
  async function recordPayment(invoiceId) {
    const amt = prompt('Enter payment amount in INR:');
    if (!amt || isNaN(amt)) return;
    const mode = prompt('Payment mode (Bank Transfer / NEFT / Cheque / RTGS):', 'NEFT');
    const ref = prompt('Transaction Reference Number:', 'UTR-' + Math.floor(100000000 + Math.random() * 900000000));
    try {
      notify('Posting payment entry...');
      await request('/finance/payments', {
        method: 'POST',
        body: JSON.stringify({ invoice_id: invoiceId, amount: Number(amt), payment_mode: mode, reference_no: ref })
      });
      notify('Payment entry reconciled and customer ledger updated!');
      refresh();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Invoice No</th>
              <th>Customer</th>
              <th>Invoice Date</th>
              <th>Taxable Amount</th>
              <th>GST Total</th>
              <th>Grand Total</th>
              <th>Balance Due</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(i => (
              <tr key={i.id}>
                <td><span className="cell-primary">{i.invoice_no}</span></td>
                <td>{i.customer_name}</td>
                <td>{new Date(i.invoice_date).toLocaleDateString('en-IN')}</td>
                <td className="cell-amount">{money(i.subtotal)}</td>
                <td className="cell-amount" style={{ color: '#64748B' }}>{money(i.tax_total)}</td>
                <td className="cell-amount" style={{ color: 'var(--primary-blue)', fontSize: 15 }}>
                  {money(i.grand_total)}
                </td>
                <td className="cell-amount" style={{ color: Number(i.balance_due) > 0 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
                  {money(i.balance_due)}
                </td>
                <td><StatusBadge value={i.status} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <LiquidButton
                      variant="glass"
                      size="sm"
                      icon={Download}
                      onClick={() => downloadPdf(`/finance/invoices/${i.id}/pdf`, `${i.invoice_no}.pdf`)}
                    >
                      PDF
                    </LiquidButton>
                    {user?.role !== 'Customer' && i.status !== 'Paid' && (
                      <LiquidButton
                        variant="primary"
                        size="sm"
                        icon={Wallet}
                        onClick={() => recordPayment(i.id)}
                      >
                        Add Payment
                      </LiquidButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 7. INVENTORY & WAREHOUSE LEDGER MODULE
// ==========================================================================
function InventoryModule({ rows, loading, request, refresh, notify }) {
  async function adjustStock(productId) {
    const whId = prompt('Target Warehouse Code (WH-BLR-01 / WH-PUN-01 / WH-AHM-01):', 'WH-BLR-01');
    const qty = prompt('Stock movement quantity (+ to add stock, - to issue stock):', '10');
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
          notes: 'Physical count reconciliation'
        })
      });
      notify('Stock movement posted to double-entry ledger!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div>
      {/* Multi-Warehouse Status Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, marginBottom: 24 }}>
        <div className="card" style={{ borderLeft: '4px solid var(--primary-blue)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 750, color: '#64748B' }}>CENTRAL DEPOT (WH-BLR-01)</span>
            <MapPin size={16} color="var(--primary-blue)" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, margin: '8px 0 4px' }}>Bangalore Hub</div>
          <span style={{ fontSize: 12, color: 'var(--accent-green)', fontWeight: 700 }}>● Fully Operational</span>
        </div>

        <div className="card" style={{ borderLeft: '4px solid var(--primary-purple)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 750, color: '#64748B' }}>WESTERN REGIONAL (WH-PUN-01)</span>
            <MapPin size={16} color="var(--primary-purple)" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, margin: '8px 0 4px' }}>Pune Warehouse</div>
          <span style={{ fontSize: 12, color: 'var(--accent-green)', fontWeight: 700 }}>● Fully Operational</span>
        </div>

        <div className="card" style={{ borderLeft: '4px solid var(--accent-teal)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 750, color: '#64748B' }}>NORTH-WEST DEPOT (WH-AHM-01)</span>
            <MapPin size={16} color="var(--accent-teal)" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, margin: '8px 0 4px' }}>Ahmedabad Depot</div>
          <span style={{ fontSize: 12, color: 'var(--accent-green)', fontWeight: 700 }}>● Fully Operational</span>
        </div>
      </div>

      <div className="table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>SKU Code</th>
                <th>Automation Product Name</th>
                <th>Category</th>
                <th>Brand</th>
                <th>HSN/SAC</th>
                <th>Selling Price</th>
                <th>Stock on Hand</th>
                <th>Ledger Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(p => (
                <tr key={p.id}>
                  <td><span className="cell-primary">{p.sku}</span></td>
                  <td>
                    <div className="cell-primary">{p.name}</div>
                    <div className="cell-secondary">{p.description}</div>
                  </td>
                  <td><span className="badge badge-blue">{p.category}</span></td>
                  <td>{p.brand}</td>
                  <td><code>{p.hsn_sac || '8504'}</code></td>
                  <td className="cell-amount">{money(p.selling_price)}</td>
                  <td>
                    <span className={`badge ${Number(p.stock_qty) <= Number(p.reorder_level) ? 'badge-orange' : 'badge-green'}`}>
                      {p.stock_qty} {p.unit || 'Nos'}
                    </span>
                  </td>
                  <td>
                    <LiquidButton
                      variant="glass"
                      size="sm"
                      onClick={() => adjustStock(p.id)}
                    >
                      Post Movement
                    </LiquidButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ==========================================================================
// 8. SERVICE DESK & AMC MODULE
// ==========================================================================
function ServiceModule({ rows, loading, request, refresh, notify, user }) {
  async function logVisit(ticketId) {
    const summary = prompt('Enter service engineer technical resolution notes:');
    if (!summary) return;
    try {
      await request(`/service/tickets/${ticketId}/visits`, {
        method: 'POST',
        body: JSON.stringify({ work_summary: summary })
      });
      notify('Service engineer visit recorded and ticket resolved!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Ticket No</th>
              <th>Customer</th>
              <th>Equipment / Machine</th>
              <th>SLA Severity</th>
              <th>Fault Description</th>
              <th>Field Engineer</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(t => (
              <tr key={t.id}>
                <td><span className="cell-primary">{t.ticket_no}</span></td>
                <td>{t.customer_name}</td>
                <td><b>{t.equipment_name}</b></td>
                <td><PriorityBadge value={t.priority} /></td>
                <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {t.issue_description}
                </td>
                <td>{t.engineer_name || 'Field Team Assigned'}</td>
                <td><StatusBadge value={t.status} /></td>
                <td>
                  {user?.role !== 'Customer' && t.status !== 'Resolved' && (
                    <LiquidButton
                      variant="primary"
                      size="sm"
                      onClick={() => logVisit(t.id)}
                    >
                      Log Visit & Resolve
                    </LiquidButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 9. LEADS & CRM MODULE
// ==========================================================================
function CrmModule({ rows, loading, request, refresh, notify }) {
  async function convertToCustomer(leadId) {
    if (!confirm('Convert this qualified lead into a permanent Customer Account?')) return;
    try {
      notify('Converting lead into Customer profile...');
      await request(`/crm/${leadId}/convert`, { method: 'POST' });
      notify('Lead converted to Customer Account successfully!');
      refresh();
    } catch (e) {
      notify(e.message);
    }
  }

  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Lead ID</th>
              <th>Enterprise Company</th>
              <th>Contact Representative</th>
              <th>Source</th>
              <th>Pipeline Stage</th>
              <th>Estimated Deal</th>
              <th>Next Follow-up</th>
              <th>Conversion Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(l => (
              <tr key={l.id}>
                <td><span className="cell-primary">{l.lead_no}</span></td>
                <td>
                  <div className="cell-primary">{l.company_name}</div>
                  <div className="cell-secondary">{l.industry || 'Industrial Manufacturing'}</div>
                </td>
                <td>
                  <div className="cell-primary">{l.contact_name}</div>
                  <div className="cell-secondary">{l.email} · {l.phone}</div>
                </td>
                <td><span className="badge badge-gray">{l.source || 'Direct Referral'}</span></td>
                <td><StatusBadge value={l.stage} /></td>
                <td className="cell-amount" style={{ color: 'var(--primary-blue)', fontSize: 15 }}>
                  {money(l.estimated_value)}
                </td>
                <td>{l.next_follow_up || 'Scheduled'}</td>
                <td>
                  {l.stage !== 'Won' && (
                    <LiquidButton
                      variant="success"
                      size="sm"
                      icon={Check}
                      onClick={() => convertToCustomer(l.id)}
                    >
                      Convert to Client
                    </LiquidButton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 10. CUSTOMERS 360 MODULE
// ==========================================================================
function CustomersModule({ rows, loading, request, refresh, notify }) {
  return (
    <div className="table-card">
      <div className="table-responsive">
        <table className="data-table">
          <thead>
            <tr>
              <th>Company Profile</th>
              <th>Key Contact</th>
              <th>GSTIN</th>
              <th>Billing & Shipping Address</th>
              <th>Outstanding Balance</th>
              <th>Total Orders</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(c => (
              <tr key={c.id}>
                <td>
                  <div className="cell-primary">{c.company_name}</div>
                  <div className="cell-secondary">{c.industry || 'Industrial Automation'}</div>
                </td>
                <td>
                  <div className="cell-primary">{c.contact_name}</div>
                  <div className="cell-secondary">{c.email} · {c.phone}</div>
                </td>
                <td><code>{c.gstin || '29AAAAA0000A1Z5'}</code></td>
                <td>
                  <div style={{ maxWidth: 220, fontSize: 12, color: '#64748B' }}>
                    {c.billing_address || 'Peenya Industrial Area, Bangalore, Karnataka'}
                  </div>
                </td>
                <td className="cell-amount" style={{ color: Number(c.outstanding_balance) > 0 ? 'var(--accent-red)' : 'var(--accent-green)' }}>
                  {money(c.outstanding_balance)}
                </td>
                <td><span className="badge badge-blue">{c.total_orders || 0} Orders</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================================================
// 11. GENERIC MODULE VIEW (Employees, Attendance, Products, Reports, Settings)
// ==========================================================================
function GenericModuleView({ page, rows, loading, refresh, request, notify }) {
  const [clocking, setClocking] = useState(false);

  async function handleClockInOut() {
    try {
      setClocking(true);
      notify('Recording biometric/digital attendance punch...');
      await request('/hr/attendance/clock-in', { method: 'POST', body: JSON.stringify({}) });
      notify('Attendance punch recorded successfully!');
      refresh();
    } catch (e) {
      notify(e.message);
    } finally {
      setClocking(false);
    }
  }

  return (
    <div>
      {/* Attendance Special Card */}
      {page.includes('Attendance') && (
        <div className="card" style={{ background: 'var(--grad-soft)', border: '1px solid #BFDBFE', marginBottom: 24, padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div className="page-eyebrow">DIGITAL ATTENDANCE PUNCH</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, margin: '4px 0' }}>Biometric & Digital Clock-In</h3>
              <p style={{ margin: 0, color: '#64748B', fontSize: 13 }}>
                Shift: General Engineering (09:00 AM – 06:00 PM IST) · IP & Geotag Verified
              </p>
            </div>
            <LiquidButton
              variant="primary"
              size="md"
              icon={CalendarCheck}
              loading={clocking}
              onClick={handleClockInOut}
            >
              Record Attendance Punch
            </LiquidButton>
          </div>
        </div>
      )}

      <div className="table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title / Identification</th>
                <th>Details / Role</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id || i}>
                  <td>{i + 1}</td>
                  <td>
                    <div className="cell-primary">
                      {r.name || r.title || r.po_no || r.employee_code || r.work_date || `Record #${i + 1}`}
                    </div>
                  </td>
                  <td>
                    <div className="cell-secondary">
                      {r.description || r.email || r.department || r.designation || r.check_in || 'Enterprise System Record'}
                    </div>
                  </td>
                  <td><StatusBadge value={r.status || (r.active ? 'Active' : 'Pending')} /></td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', padding: 40, color: '#64748B' }}>
                    No records found in {page}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ==========================================================================
// STATUS & PRIORITY BADGES
// ==========================================================================
function StatusBadge({ value }) {
  const map = {
    New: 'badge-gray',
    Qualified: 'badge-blue',
    Proposal: 'badge-purple',
    Negotiation: 'badge-orange',
    Won: 'badge-green',
    Lost: 'badge-red',
    Draft: 'badge-gray',
    Approved: 'badge-green',
    Sent: 'badge-blue',
    Accepted: 'badge-green',
    Rejected: 'badge-red',
    'Order Received': 'badge-blue',
    Engineering: 'badge-purple',
    'In Progress': 'badge-blue',
    'Quality Check': 'badge-orange',
    'Ready to Dispatch': 'badge-teal',
    Dispatched: 'badge-purple',
    Delivered: 'badge-green',
    Unpaid: 'badge-orange',
    'Partially Paid': 'badge-purple',
    Paid: 'badge-green',
    Completed: 'badge-green',
    Open: 'badge-orange',
    Active: 'badge-green'
  };
  return (
    <span className={`badge ${map[value] || 'badge-gray'}`}>
      <span className="badge-dot" />
      {value || 'Active'}
    </span>
  );
}

function PriorityBadge({ value }) {
  const map = { Critical: 'badge-red', High: 'badge-orange', Medium: 'badge-blue', Low: 'badge-gray' };
  return (
    <span className={`badge ${map[value] || 'badge-gray'}`}>
      <span className="badge-dot" />
      {value || 'Normal'}
    </span>
  );
}

// ==========================================================================
// UNIVERSAL CREATE MODAL
// ==========================================================================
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
      } else if (page === 'Products Catalog') {
        await request('/inventory/products', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
      } else if (page === 'Service Desk & AMC') {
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
      <div className={`modal-window ${page === 'Quotations' ? 'wide' : ''}`} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="page-eyebrow">NEW RECORD ENTRY</div>
            <h2 className="modal-title">Create {page}</h2>
          </div>
          <button className="modal-close-btn" onClick={close}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {page === 'Quotations' ? (
            <div>
              <div className="form-group">
                <label className="form-label">Customer Company Name</label>
                <input
                  className="form-input"
                  placeholder="Apex Automotive Systems / Tata Advanced Systems (Auto-mapped)"
                  disabled
                />
              </div>

              <div style={{ marginTop: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h4 style={{ fontSize: 15, fontWeight: 750 }}>Quotation Line Items</h4>
                  <LiquidButton
                    variant="glass"
                    size="sm"
                    onClick={() =>
                      setLineItems([
                        ...lineItems,
                        { description: 'PLC CPU Module 32 I/O Ethernet', quantity: 1, unit_price: 28000, gst_rate: 18 }
                      ])
                    }
                  >
                    + Add Item Line
                  </LiquidButton>
                </div>

                <div className="table-card" style={{ margin: 0 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Item Description</th>
                        <th style={{ width: 80 }}>Qty</th>
                        <th style={{ width: 140 }}>Unit Rate (₹)</th>
                        <th style={{ width: 80 }}>GST %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((item, idx) => (
                        <tr key={idx}>
                          <td>
                            <input
                              className="form-input"
                              style={{ height: 36, fontSize: 13 }}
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
                              className="form-input"
                              style={{ height: 36, fontSize: 13 }}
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
                              className="form-input"
                              style={{ height: 36, fontSize: 13 }}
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
                              className="form-input"
                              style={{ height: 36, fontSize: 13 }}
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
                </div>
              </div>
            </div>
          ) : page === 'Leads & CRM' ? (
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Company Name <span className="required">*</span></label>
                <input className="form-input" placeholder="e.g. Bharat Forge Automation" onChange={e => setFormData({ ...formData, company_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Contact Person <span className="required">*</span></label>
                <input className="form-input" placeholder="e.g. Rajesh Sharma" onChange={e => setFormData({ ...formData, contact_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Work Email</label>
                <input className="form-input" type="email" placeholder="rajesh@company.com" onChange={e => setFormData({ ...formData, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input className="form-input" placeholder="+91 98765 43210" onChange={e => setFormData({ ...formData, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Estimated Deal Value (INR)</label>
                <input className="form-input" type="number" placeholder="500000" onChange={e => setFormData({ ...formData, estimated_value: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Requirement Details</label>
                <input className="form-input" placeholder="4x 15kW VFDs with PLC Panel" onChange={e => setFormData({ ...formData, requirement: e.target.value })} />
              </div>
            </div>
          ) : (
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">Item / Product Name <span className="required">*</span></label>
                <input className="form-input" placeholder="Name" onChange={e => setFormData({ ...formData, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">SKU / Code <span className="required">*</span></label>
                <input className="form-input" placeholder="SKU-XXXX" onChange={e => setFormData({ ...formData, sku: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Unit Rate (INR)</label>
                <input className="form-input" type="number" placeholder="25000" onChange={e => setFormData({ ...formData, selling_price: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Category</label>
                <input className="form-input" placeholder="Drives / Robotics / PLC" onChange={e => setFormData({ ...formData, category: e.target.value })} />
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <LiquidButton variant="glass" onClick={close}>
            Cancel
          </LiquidButton>
          <LiquidButton variant="primary" icon={ArrowUpRight} onClick={handleSave}>
            Save Record
          </LiquidButton>
        </div>
      </div>
    </div>
  );
}

const rootEl = document.getElementById('root');
if (!window.__tvRoot) {
  window.__tvRoot = createRoot(rootEl);
}
window.__tvRoot.render(<App />);
