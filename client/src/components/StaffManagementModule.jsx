import React, { useState, useEffect, useMemo } from 'react';
import {
  Users, UserCheck, UserX, UserPlus, Building2, Award, Mail, Phone,
  Search, Filter, Download, Plus, RefreshCw, Eye, Edit3, Trash2,
  Archive, RotateCcw, AlertTriangle, CheckCircle2, Clock, Shield,
  FileText, ChevronRight, X, Calendar, MapPin, Briefcase, DollarSign,
  ChevronLeft, Copy, Send, Key, Lock, ArrowUpRight, Check, History,
  UploadCloud, FileSpreadsheet, Layers, ExternalLink, HelpCircle
} from 'lucide-react';

export default function StaffManagementModule({ user, request, notify }) {
  // Navigation tabs within Staff Management
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'departments' | 'designations' | 'invitations' | 'archived'

  // Statistics from actual database records
  const [stats, setStats] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    inactiveEmployees: 0,
    onLeaveEmployees: 0,
    archivedEmployees: 0,
    departmentsCount: 0,
    pendingInvitationsCount: 0
  });

  // Directory Data & Filtering
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('employee_code');
  const [sortOrder, setSortOrder] = useState('ASC');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Aux reference data
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [roles, setRoles] = useState([]);

  // Modals & Drawers state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(null);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(null);
  const [profileDrawerData, setProfileDrawerData] = useState(null);
  const [profileTab, setProfileTab] = useState('overview'); // 'overview' | 'account' | 'history' | 'documents' | 'attendance'
  const [deactivateModalOpen, setDeactivateModalOpen] = useState(null);
  const [deactivateReason, setDeactivateReason] = useState('');
  const [deptModalOpen, setDeptModalOpen] = useState(null); // false | { isNew: true } | deptObject
  const [desigModalOpen, setDesigModalOpen] = useState(null); // false | { isNew: true } | desigObject
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const initialEmpForm = {
    first_name: '',
    last_name: '',
    work_email: '',
    phone: '',
    personal_email: '',
    personal_phone: '',
    employee_code: '',
    department_id: '',
    designation_id: '',
    designation: '',
    employment_type: 'Full-Time',
    joining_date: new Date().toISOString().split('T')[0],
    employment_status: 'Active',
    manager_id: '',
    salary: '',
    work_location: 'Bangalore HQ',
    job_description: '',
    create_user_account: false,
    send_invitation: true,
    role_id: '',
    password: ''
  };
  const [formData, setFormData] = useState(initialEmpForm);

  // Load Auxiliary Data (Departments, Designations, Roles)
  const loadAuxData = async () => {
    try {
      const [deptRes, desigRes, rolesRes] = await Promise.all([
        request('/departments'),
        request('/designations'),
        request('/auth/roles').catch(() => ({ roles: [] }))
      ]);
      setDepartments(Array.isArray(deptRes) ? deptRes : deptRes?.departments || []);
      setDesignations(Array.isArray(desigRes) ? desigRes : desigRes?.designations || []);
      setRoles(rolesRes?.roles || [
        { id: 'super-admin-role', name: 'Super Admin' },
        { id: 'admin-role', name: 'Admin' },
        { id: 'hr-role', name: 'HR Manager' },
        { id: 'sales-role', name: 'Sales Manager' },
        { id: 'eng-role', name: 'Engineering Manager' },
        { id: 'service-role', name: 'Service Engineer' },
        { id: 'emp-role', name: 'Employee' }
      ]);
    } catch (err) {
      console.warn('Aux data notice:', err.message);
    }
  };

  // Load Staff Stats & Directory List
  const loadDirectory = async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (departmentFilter) params.append('department_id', departmentFilter);
      if (statusFilter) params.append('status', statusFilter);
      if (typeFilter) params.append('employment_type', typeFilter);
      if (activeTab === 'archived') params.append('is_archived', 'true');
      params.append('page', targetPage);
      params.append('limit', limit);
      params.append('sortBy', sortBy);
      params.append('sortOrder', sortOrder);

      const res = await request(`/staff?${params.toString()}`);
      setEmployees(res.employees || []);
      setTotal(res.total || 0);
      setPage(res.page || 1);
      setTotalPages(res.totalPages || 1);

      if (res.stats) {
        setStats(res.stats);
      }
    } catch (err) {
      notify(err.message || 'Failed to load staff directory');
    } finally {
      setLoading(false);
    }
  };

  // Initial Data Fetch
  useEffect(() => {
    loadAuxData();
    loadDirectory(1);
  }, [activeTab]);

  // Handle Search & Filter trigger
  const handleFilterSubmit = (e) => {
    if (e) e.preventDefault();
    setPage(1);
    loadDirectory(1);
  };

  const clearFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setStatusFilter('');
    setTypeFilter('');
    setPage(1);
    loadDirectory(1);
  };

  // Load Profile Drawer Data
  const openProfile = async (empId) => {
    setProfileDrawerOpen(empId);
    setProfileTab('overview');
    try {
      const full = await request(`/staff/${empId}`);
      setProfileDrawerData(full);
    } catch (err) {
      notify('Failed to load profile details: ' + err.message);
    }
  };

  // Open Edit Modal
  const openEdit = (emp) => {
    setFormData({
      first_name: emp.first_name || '',
      last_name: emp.last_name || '',
      work_email: emp.email || emp.work_email || '',
      phone: emp.phone || '',
      personal_email: emp.personal_email || '',
      personal_phone: emp.personal_phone || '',
      employee_code: emp.employee_code || '',
      department_id: emp.department_id || '',
      designation_id: emp.designation_id || '',
      designation: emp.designation_name || emp.designation || '',
      employment_type: emp.employment_type || 'Full-Time',
      joining_date: emp.joining_date ? emp.joining_date.split('T')[0] : '',
      employment_status: emp.employment_status || 'Active',
      manager_id: emp.manager_id || '',
      salary: emp.salary || '',
      work_location: emp.work_location || 'Bangalore HQ',
      job_description: emp.job_description || '',
      role_id: emp.role_id || ''
    });
    setEditModalOpen(emp);
  };

  // Create Staff
  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await request('/staff', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      notify('✅ Employee created successfully.');
      setAddModalOpen(false);
      setFormData(initialEmpForm);
      loadDirectory(1);
      loadAuxData();
    } catch (err) {
      notify(err.message || 'Failed to create employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Update Staff
  const handleUpdateStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await request(`/staff/${editModalOpen.id}`, {
        method: 'PUT',
        body: JSON.stringify(formData)
      });
      notify('✅ Employee profile updated successfully.');
      setEditModalOpen(null);
      loadDirectory(page);
      if (profileDrawerOpen === editModalOpen.id) {
        openProfile(editModalOpen.id);
      }
    } catch (err) {
      notify(err.message || 'Failed to update employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Deactivate Staff
  const handleDeactivate = async () => {
    if (!deactivateModalOpen) return;
    setSubmitting(true);
    try {
      await request(`/staff/${deactivateModalOpen.id}/deactivate`, {
        method: 'POST',
        body: JSON.stringify({ reason: deactivateReason })
      });
      notify(`⏸️ Employee ${deactivateModalOpen.employee_code} deactivated.`);
      setDeactivateModalOpen(null);
      setDeactivateReason('');
      loadDirectory(page);
      if (profileDrawerOpen === deactivateModalOpen.id) {
        openProfile(deactivateModalOpen.id);
      }
    } catch (err) {
      notify(err.message || 'Failed to deactivate employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Restore Staff
  const handleRestore = async (empId, code) => {
    try {
      await request(`/staff/${empId}/restore`, { method: 'POST' });
      notify(`✅ Employee ${code || ''} restored to active status.`);
      loadDirectory(page);
      if (profileDrawerOpen === empId) openProfile(empId);
    } catch (err) {
      notify(err.message || 'Failed to restore employee');
    }
  };

  // Archive Staff
  const handleArchive = async (empId, code) => {
    if (!window.confirm(`Are you sure you want to archive employee ${code}? They will be moved to archived records.`)) return;
    try {
      await request(`/staff/${empId}/archive`, { method: 'POST' });
      notify(`📦 Employee ${code} archived.`);
      loadDirectory(page);
      if (profileDrawerOpen === empId) setProfileDrawerOpen(null);
    } catch (err) {
      notify(err.message || 'Failed to archive employee');
    }
  };

  // Delete Staff (Only if 0 historical dependencies)
  const handleDelete = async (empId, code) => {
    if (!window.confirm(`⚠️ PERMANENT DELETION CHECK:\n\nAre you sure you want to permanently delete ${code}?\n\nIf any orders, attendance or tickets exist, deletion will be blocked by enterprise policy.`)) return;
    try {
      const res = await request(`/staff/${empId}`, { method: 'DELETE' });
      notify(`🗑️ ${res.message || 'Employee permanently deleted.'}`);
      loadDirectory(page);
      if (profileDrawerOpen === empId) setProfileDrawerOpen(null);
    } catch (err) {
      notify(err.message || 'Failed to delete employee');
    }
  };

  // Send / Resend Invitation
  const handleSendInvitation = async (empId) => {
    try {
      const inv = await request(`/staff/${empId}/invite`, { method: 'POST' });
      notify(`✉️ Invitation generated for ${inv.email}.`);
      loadDirectory(page);
      if (profileDrawerOpen === empId) openProfile(empId);
    } catch (err) {
      notify(err.message || 'Failed to send invitation');
    }
  };

  // Export Directory to JSON
  const handleExport = async () => {
    try {
      const allEmps = await request('/staff/export');
      const blob = new Blob([JSON.stringify(allEmps, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trivector360_staff_directory_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('📥 Staff directory exported successfully.');
    } catch (err) {
      notify('Export failed: ' + err.message);
    }
  };

  // Helper for Status Badge styling
  const renderStatusBadge = (status) => {
    const s = String(status || 'Active').toLowerCase();
    let bg = '#ECFDF5', color = '#065F46', border = '#A7F3D0';
    if (s === 'inactive') {
      bg = '#FEF2F2'; color = '#991B1B'; border = '#FECACA';
    } else if (s === 'on leave') {
      bg = '#F5F3FF'; color = '#5B21B6'; border = '#DDD6FE';
    } else if (s === 'archived') {
      bg = '#F1F5F9'; color = '#475569'; border = '#CBD5E1';
    } else if (s === 'probation') {
      bg = '#FFFBEB'; color = '#92400E'; border = '#FDE68A';
    }
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 8px',
        borderRadius: 6,
        fontSize: 11,
        fontWeight: 700,
        background: bg,
        color,
        border: `1px solid ${border}`
      }}>
        {status || 'Active'}
      </span>
    );
  };

  return (
    <div className="staff-management-container" style={{ padding: '24px 32px' }}>
      
      {/* 1. Header Section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary-blue)', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 }}>
            HUMAN CAPITAL & ACCESS MANAGEMENT
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
            Staff Management
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            Manage employees, departments, designations and access permissions from one place.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button 
            type="button" 
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={handleExport}
          >
            <Download size={15} />
            <span>Export Directory</span>
          </button>

          <button 
            type="button" 
            className="btn btn-secondary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => loadDirectory(page)}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>

          {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg, #3563EB 0%, #6558E8 100%)', color: '#fff', fontWeight: 750 }}
              onClick={() => { setFormData(initialEmpForm); setAddModalOpen(true); }}
            >
              <UserPlus size={16} />
              <span>Add New Employee</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Metrics Ribbon (Real Database Values) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14, marginBottom: 24 }}>
        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Total Staff</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#EFF6FF', color: '#2563EB' }}><Users size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#1E293B' }}>{stats.totalEmployees}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Authorized enterprise roster</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Active Staff</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#ECFDF5', color: '#059669' }}><UserCheck size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#059669' }}>{stats.activeEmployees}</div>
          <div style={{ fontSize: 11, color: '#059669', marginTop: 2 }}>Enabled login access</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Deactivated</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#FEF2F2', color: '#DC2626' }}><UserX size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#DC2626' }}>{stats.inactiveEmployees}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Login blocked & retained</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>On Leave</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#F5F3FF', color: '#7C3AED' }}><Calendar size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#7C3AED' }}>{stats.onLeaveEmployees}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Current approved leave</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Departments</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#F0FDFA', color: '#0D9488' }}><Building2 size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#0D9488' }}>{stats.departmentsCount}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Operating cost centers</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '14px 18px', borderRadius: 12, border: '1px solid #E5EAF2', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Pending Onboarding</span>
            <span style={{ padding: 6, borderRadius: 8, background: '#EEF2FF', color: '#4F46E5' }}><Mail size={16} /></span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: '#4F46E5' }}>{stats.pendingInvitationsCount}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Invitation tokens sent</div>
        </div>
      </div>

      {/* 3. Module Sub-Tabs */}
      <div style={{ display: 'flex', gap: 6, borderBottom: '1px solid #E5EAF2', marginBottom: 20 }}>
        {[
          { id: 'directory', label: 'Staff Directory', count: stats.totalEmployees, icon: Users },
          { id: 'departments', label: 'Departments', count: stats.departmentsCount, icon: Building2 },
          { id: 'designations', label: 'Designations', count: designations.length, icon: Award },
          { id: 'invitations', label: 'Invitations & Onboarding', count: stats.pendingInvitationsCount, icon: Mail },
          { id: 'archived', label: 'Archived Staff', count: stats.archivedEmployees, icon: Archive }
        ].map(t => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setActiveTab(t.id); setPage(1); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 18px',
                border: 'none',
                background: 'transparent',
                borderBottom: isActive ? '3px solid var(--primary-blue)' : '3px solid transparent',
                color: isActive ? 'var(--primary-blue)' : '#64748B',
                fontWeight: isActive ? 800 : 600,
                fontSize: 13,
                cursor: 'pointer',
                transition: '0.15s ease'
              }}
            >
              <Icon size={16} />
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span style={{
                  background: isActive ? '#EFF6FF' : '#F1F5F9',
                  color: isActive ? 'var(--primary-blue)' : '#64748B',
                  padding: '1px 6px',
                  borderRadius: 10,
                  fontSize: 11,
                  fontWeight: 700
                }}>
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Tab Content Rendering */}
      {activeTab === 'directory' || activeTab === 'archived' ? (
        <div>
          {/* Search & Filter Toolbar */}
          <form onSubmit={handleFilterSubmit} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 16, background: '#FFFFFF', padding: '12px 16px', borderRadius: 10, border: '1px solid #E5EAF2' }}>
            <div style={{ flex: '1 1 240px', position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94A3B8' }} />
              <input
                type="text"
                className="form-input"
                placeholder="Search by name, ID (EMP-001), email, designation..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: 32, height: 36, fontSize: 13 }}
              />
            </div>

            <div style={{ flex: '0 1 180px' }}>
              <select
                className="form-input"
                value={departmentFilter}
                onChange={e => setDepartmentFilter(e.target.value)}
                style={{ height: 36, fontSize: 13 }}
              >
                <option value="">All Departments</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>

            {activeTab !== 'archived' && (
              <div style={{ flex: '0 1 150px' }}>
                <select
                  className="form-input"
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  style={{ height: 36, fontSize: 13 }}
                >
                  <option value="">All Statuses</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Probation">Probation</option>
                </select>
              </div>
            )}

            <div style={{ flex: '0 1 150px' }}>
              <select
                className="form-input"
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value)}
                style={{ height: 36, fontSize: 13 }}
              >
                <option value="">All Types</option>
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Intern">Intern</option>
                <option value="Consultant">Consultant</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button type="submit" className="btn btn-secondary btn-sm" style={{ height: 36 }}>
                Filter
              </button>
              {(search || departmentFilter || statusFilter || typeFilter) && (
                <button type="button" onClick={clearFilters} className="btn btn-secondary btn-sm" style={{ height: 36, color: '#DC2626' }}>
                  Clear
                </button>
              )}
            </div>
          </form>

          {/* Employee Data Table */}
          <div style={{ background: '#FFFFFF', borderRadius: 12, border: '1px solid #E5EAF2', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E5EAF2', color: '#64748B', fontWeight: 750, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    <th style={{ padding: '12px 16px' }}>Employee</th>
                    <th style={{ padding: '12px 16px' }}>Department & Designation</th>
                    <th style={{ padding: '12px 16px' }}>Contact & Location</th>
                    <th style={{ padding: '12px 16px' }}>Employment Details</th>
                    <th style={{ padding: '12px 16px' }}>Manager</th>
                    <th style={{ padding: '12px 16px' }}>Account Status</th>
                    <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>
                        <RefreshCw size={24} className="spin" style={{ margin: '0 auto 8px' }} />
                        <div>Loading staff records...</div>
                      </td>
                    </tr>
                  ) : employees.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: 48, textAlign: 'center', color: '#64748B' }}>
                        <Users size={36} style={{ color: '#94A3B8', margin: '0 auto 12px' }} />
                        <div style={{ fontSize: 16, fontWeight: 750, color: '#1E293B' }}>No employees found</div>
                        <p style={{ fontSize: 13, margin: '4px 0 16px' }}>
                          {search || departmentFilter || statusFilter 
                            ? 'No staff members match the selected search or filter criteria.' 
                            : 'No employee records are currently present in the system.'}
                        </p>
                        {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => { setFormData(initialEmpForm); setAddModalOpen(true); }}
                          >
                            <UserPlus size={14} style={{ marginRight: 6 }} />
                            <span>Add First Employee</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    employees.map(emp => {
                      const fullName = emp.full_name || `${emp.first_name || ''} ${emp.last_name || ''}`.trim() || 'Employee';
                      const initials = (emp.first_name?.[0] || fullName?.[0] || 'E').toUpperCase();
                      return (
                        <tr key={emp.id} style={{ borderBottom: '1px solid #F1F5F9', transition: 'background 0.15s' }}>
                          {/* 1. Employee Name & ID */}
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <div style={{
                                width: 36, height: 36, borderRadius: '50%',
                                background: 'linear-gradient(135deg, #3563EB 0%, #6558E8 100%)',
                                color: '#FFFFFF', fontWeight: 750, fontSize: 13,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                              }}>
                                {initials}
                              </div>
                              <div>
                                <div 
                                  style={{ fontWeight: 750, color: '#1E293B', cursor: 'pointer' }}
                                  onClick={() => openProfile(emp.id)}
                                >
                                  {fullName}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--primary-blue)', background: '#EFF6FF', padding: '1px 6px', borderRadius: 4 }}>
                                    {emp.employee_code}
                                  </span>
                                  {emp.role_name && (
                                    <span style={{ fontSize: 10, color: '#64748B', display: 'flex', alignItems: 'center', gap: 2 }}>
                                      <Shield size={10} /> {emp.role_name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 2. Department & Designation */}
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 650, color: '#1E293B' }}>{emp.designation_name || emp.designation || 'Staff'}</div>
                            <div style={{ fontSize: 12, color: '#64748B', display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <Building2 size={12} />
                              <span>{emp.department_name || emp.department || 'Operations'}</span>
                            </div>
                          </td>

                          {/* 3. Contact & Location */}
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ color: '#1E293B', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Mail size={12} color="#64748B" />
                              <span>{emp.email || emp.work_email}</span>
                            </div>
                            <div style={{ color: '#64748B', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <Phone size={12} />
                              <span>{emp.phone || '—'}</span>
                            </div>
                            <div style={{ color: '#94A3B8', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                              <MapPin size={11} />
                              <span>{emp.work_location || 'Bangalore HQ'}</span>
                            </div>
                          </td>

                          {/* 4. Employment Details */}
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 600, color: '#1E293B', fontSize: 12 }}>{emp.employment_type || 'Full-Time'}</div>
                            <div style={{ color: '#64748B', fontSize: 11, marginTop: 2 }}>
                              Joined: {emp.joining_date ? new Date(emp.joining_date).toLocaleDateString() : '—'}
                            </div>
                          </td>

                          {/* 5. Reporting Manager */}
                          <td style={{ padding: '12px 16px' }}>
                            {emp.manager_name ? (
                              <div style={{ fontSize: 12, color: '#1E293B', fontWeight: 600 }}>{emp.manager_name}</div>
                            ) : (
                              <span style={{ fontSize: 11, color: '#94A3B8' }}>Top Management</span>
                            )}
                          </td>

                          {/* 6. Account Status */}
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ marginBottom: 4 }}>
                              {renderStatusBadge(emp.employment_status)}
                            </div>
                            {emp.invitation_status === 'Pending' && (
                              <span style={{ fontSize: 10, color: '#4F46E5', background: '#EEF2FF', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                                ✉️ Inv. Pending
                              </span>
                            )}
                          </td>

                          {/* 7. Action Buttons */}
                          <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: 4 }}>
                              <button
                                type="button"
                                className="btn btn-xs btn-secondary"
                                title="View Complete Profile"
                                onClick={() => openProfile(emp.id)}
                              >
                                <Eye size={13} />
                              </button>

                              {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-secondary"
                                    title="Edit Employee"
                                    onClick={() => openEdit(emp)}
                                  >
                                    <Edit3 size={13} />
                                  </button>

                                  {!emp.user_id && (
                                    <button
                                      type="button"
                                      className="btn btn-xs btn-secondary"
                                      title="Send Onboarding Invitation"
                                      onClick={() => handleSendInvitation(emp.id)}
                                      style={{ color: '#4F46E5' }}
                                    >
                                      <Mail size={13} />
                                    </button>
                                  )}

                                  {activeTab !== 'archived' ? (
                                    emp.employment_status === 'Active' ? (
                                      <button
                                        type="button"
                                        className="btn btn-xs btn-secondary"
                                        title="Deactivate Account"
                                        onClick={() => setDeactivateModalOpen(emp)}
                                        style={{ color: '#DC2626' }}
                                      >
                                        <UserX size={13} />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn btn-xs btn-secondary"
                                        title="Restore to Active"
                                        onClick={() => handleRestore(emp.id, emp.employee_code)}
                                        style={{ color: '#059669' }}
                                      >
                                        <RotateCcw size={13} />
                                      </button>
                                    )
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-xs btn-secondary"
                                      title="Restore from Archive"
                                      onClick={() => handleRestore(emp.id, emp.employee_code)}
                                      style={{ color: '#059669' }}
                                    >
                                      <RotateCcw size={13} />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    className="btn btn-xs btn-secondary"
                                    title="Archive Record"
                                    onClick={() => handleArchive(emp.id, emp.employee_code)}
                                    style={{ color: '#64748B' }}
                                  >
                                    <Archive size={13} />
                                  </button>

                                  <button
                                    type="button"
                                    className="btn btn-xs btn-secondary"
                                    title="Permanently Delete (Only if zero dependencies)"
                                    onClick={() => handleDelete(emp.id, emp.employee_code)}
                                    style={{ color: '#EF4444' }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 18px', background: '#F8FAFC', borderTop: '1px solid #E5EAF2', fontSize: 13, color: '#64748B' }}>
                <div>
                  Showing {employees.length ? (page - 1) * limit + 1 : 0} to {Math.min(page * limit, total)} of {total} employees
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    disabled={page <= 1}
                    onClick={() => { setPage(page - 1); loadDirectory(page - 1); }}
                  >
                    <ChevronLeft size={14} /> Previous
                  </button>
                  <span style={{ fontSize: 12, fontWeight: 700, padding: '0 8px' }}>
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    disabled={page >= totalPages}
                    onClick={() => { setPage(page + 1); loadDirectory(page + 1); }}
                  >
                    Next <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* 5. Departments Tab */}
      {activeTab === 'departments' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Operating Departments</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748B' }}>
                Manage company divisions, codes and department leadership.
              </p>
            </div>
            {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setDeptModalOpen({ isNew: true, name: '', code: '', description: '' })}
              >
                <Plus size={15} style={{ marginRight: 6 }} />
                <span>New Department</span>
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
            {departments.map(d => (
              <div key={d.id} style={{ background: '#FFFFFF', padding: 18, borderRadius: 12, border: '1px solid #E5EAF2', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 15, color: '#1E293B' }}>{d.name}</div>
                    {d.code && (
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#2563EB', background: '#EFF6FF', padding: '2px 8px', borderRadius: 6 }}>
                        {d.code}
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: '0 0 12px', minHeight: 34 }}>
                    {d.description || 'Enterprise functional division'}
                  </p>
                  <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>
                    <strong>Head:</strong> {d.head_name || 'Unassigned'}
                  </div>
                </div>

                <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 12, marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#059669', background: '#ECFDF5', padding: '2px 8px', borderRadius: 6 }}>
                    {d.active_employee_count || d.employee_count || 0} Staff Members
                  </span>
                  {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs btn-secondary"
                        onClick={() => setDeptModalOpen(d)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-xs btn-secondary"
                        style={{ color: '#DC2626' }}
                        onClick={async () => {
                          if (!window.confirm(`Delete department '${d.name}'?`)) return;
                          try {
                            await request(`/departments/${d.id}`, { method: 'DELETE' });
                            notify(`Department '${d.name}' deleted.`);
                            loadAuxData();
                          } catch (err) {
                            notify(err.message || 'Cannot delete department');
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Designations Tab */}
      {activeTab === 'designations' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Designations & Job Titles</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748B' }}>
                Job hierarchy, department alignment and reporting levels.
              </p>
            </div>
            {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setDesigModalOpen({ isNew: true, name: '', department_id: '', reporting_level: 1, description: '' })}
              >
                <Plus size={15} style={{ marginRight: 6 }} />
                <span>New Designation</span>
              </button>
            )}
          </div>

          <div style={{ background: '#FFFFFF', borderRadius: 12, border: '1px solid #E5EAF2', overflow: 'hidden' }}>
            <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E5EAF2', color: '#64748B', fontWeight: 750, fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '12px 16px' }}>Designation Title</th>
                  <th style={{ padding: '12px 16px' }}>Aligned Department</th>
                  <th style={{ padding: '12px 16px' }}>Hierarchy Level</th>
                  <th style={{ padding: '12px 16px' }}>Active Employees</th>
                  <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {designations.map(des => (
                  <tr key={des.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '12px 16px', fontWeight: 750, color: '#1E293B' }}>{des.name}</td>
                    <td style={{ padding: '12px 16px', color: '#64748B' }}>{des.department_name || 'Cross-Functional'}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, background: '#F1F5F9', color: '#475569', padding: '2px 8px', borderRadius: 6 }}>
                        Level {des.reporting_level || 1}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontWeight: 650, color: '#059669' }}>
                      {des.active_employee_count || 0} Staff
                    </td>
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary"
                            onClick={() => setDesigModalOpen(des)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary"
                            style={{ color: '#DC2626' }}
                            onClick={async () => {
                              if (!window.confirm(`Delete designation '${des.name}'?`)) return;
                              try {
                                await request(`/designations/${des.id}`, { method: 'DELETE' });
                                notify(`Designation '${des.name}' deleted.`);
                                loadAuxData();
                              } catch (err) {
                                notify(err.message || 'Cannot delete designation');
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. Invitations & Onboarding Tab */}
      {activeTab === 'invitations' && (
        <InvitationsTabView
          request={request}
          notify={notify}
          user={user}
          onRefresh={() => { loadDirectory(page); loadAuxData(); }}
        />
      )}

      {/* ==================================================================== */}
      {/* 8. ADD EMPLOYEE MODAL */}
      {/* ==================================================================== */}
      {addModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setAddModalOpen(false)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 740, width: '100%', maxHeight: '90vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary-blue)', textTransform: 'uppercase' }}>ONBOARDING & LIFECYCLE</div>
                <h3 style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 800 }}>Add New Employee</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setAddModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleCreateStaff} style={{ padding: '20px 24px' }}>
              
              {/* Section 1: Personal Details */}
              <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10, borderBottom: '1px solid #E2E8F0', paddingBottom: 4 }}>
                1. Personal Information
              </div>
              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">First Name <span className="required">*</span></label>
                  <input
                    className="form-input"
                    required
                    value={formData.first_name}
                    onChange={e => setFormData({ ...formData, first_name: e.target.value })}
                    placeholder="e.g. Vikram"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Last Name <span className="required">*</span></label>
                  <input
                    className="form-input"
                    required
                    value={formData.last_name}
                    onChange={e => setFormData({ ...formData, last_name: e.target.value })}
                    placeholder="e.g. Sharma"
                  />
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 18 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Work Email <span className="required">*</span></label>
                  <input
                    type="email"
                    className="form-input"
                    required
                    value={formData.work_email}
                    onChange={e => setFormData({ ...formData, work_email: e.target.value })}
                    placeholder="vikram.s@trivector.com"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Phone Number</label>
                  <input
                    className="form-input"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98450 12345"
                  />
                </div>
              </div>

              {/* Section 2: Employment Information */}
              <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10, borderBottom: '1px solid #E2E8F0', paddingBottom: 4 }}>
                2. Employment & Role
              </div>
              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Employee ID (Leave blank to auto-generate)</label>
                  <input
                    className="form-input"
                    value={formData.employee_code}
                    onChange={e => setFormData({ ...formData, employee_code: e.target.value.toUpperCase() })}
                    placeholder="Auto (e.g. EMP-021)"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Department <span className="required">*</span></label>
                  <select
                    className="form-input"
                    required
                    value={formData.department_id}
                    onChange={e => setFormData({ ...formData, department_id: e.target.value })}
                  >
                    <option value="">Select Department...</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name} ({d.code || 'DEP'})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Designation <span className="required">*</span></label>
                  <select
                    className="form-input"
                    value={formData.designation_id}
                    onChange={e => {
                      const des = designations.find(d => d.id === e.target.value);
                      setFormData({ ...formData, designation_id: e.target.value, designation: des?.name || '' });
                    }}
                  >
                    <option value="">Select Designation...</option>
                    {designations.map(des => (
                      <option key={des.id} value={des.id}>{des.name} ({des.department_name || 'General'})</option>
                    ))}
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Employment Type</label>
                  <select
                    className="form-input"
                    value={formData.employment_type}
                    onChange={e => setFormData({ ...formData, employment_type: e.target.value })}
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Intern">Intern</option>
                    <option value="Consultant">Consultant</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Joining Date <span className="required">*</span></label>
                  <input
                    type="date"
                    className="form-input"
                    required
                    value={formData.joining_date}
                    onChange={e => setFormData({ ...formData, joining_date: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Reporting Manager</label>
                  <select
                    className="form-input"
                    value={formData.manager_id}
                    onChange={e => setFormData({ ...formData, manager_id: e.target.value })}
                  >
                    <option value="">Select Reporting Manager (Optional)...</option>
                    {employees.filter(em => em.employment_status === 'Active').map(em => (
                      <option key={em.id} value={em.id}>{em.full_name} ({em.employee_code} · {em.designation_name || em.designation})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 18 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Work Location</label>
                  <input
                    className="form-input"
                    value={formData.work_location}
                    onChange={e => setFormData({ ...formData, work_location: e.target.value })}
                    placeholder="Bangalore HQ / Pune Depot / Remote"
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Gross Monthly CTC (₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.salary}
                    onChange={e => setFormData({ ...formData, salary: e.target.value })}
                    placeholder="e.g. 85000"
                  />
                </div>
              </div>

              {/* Section 3: Application Access & RBAC */}
              <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10, borderBottom: '1px solid #E2E8F0', paddingBottom: 4 }}>
                3. Application Access & Security Role
              </div>
              
              <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0', marginBottom: 18 }}>
                <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="radio"
                      name="accessMethod"
                      checked={formData.send_invitation}
                      onChange={() => setFormData({ ...formData, send_invitation: true, create_user_account: false })}
                    />
                    <span>✉️ Send Onboarding Invitation Token</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>
                    <input
                      type="radio"
                      name="accessMethod"
                      checked={formData.create_user_account}
                      onChange={() => setFormData({ ...formData, send_invitation: false, create_user_account: true })}
                    />
                    <span>🔑 Direct Account Creation</span>
                  </label>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Assigned Authorization Role <span className="required">*</span></label>
                  <select
                    className="form-input"
                    value={formData.role_id}
                    onChange={e => setFormData({ ...formData, role_id: e.target.value })}
                  >
                    <option value="">Select Role...</option>
                    {roles.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  <small style={{ color: '#64748B', display: 'block', marginTop: 4 }}>
                    Note: Job designation (e.g. Senior Robotics Engineer) is distinct from application authorization role (e.g. Engineering Manager).
                  </small>
                </div>

                {formData.create_user_account && (
                  <div className="form-group" style={{ marginTop: 12 }}>
                    <label className="form-label">Initial Password</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.password}
                      onChange={e => setFormData({ ...formData, password: e.target.value })}
                      placeholder="Default: Admin@123"
                    />
                  </div>
                )}
              </div>

              {/* Form Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                  style={{ background: 'linear-gradient(135deg, #3563EB 0%, #6558E8 100%)', color: '#fff', fontWeight: 750 }}
                >
                  {submitting ? 'Creating Employee...' : 'Save Employee Profile'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 9. EDIT EMPLOYEE MODAL */}
      {/* ==================================================================== */}
      {editModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setEditModalOpen(null)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 740, width: '100%', maxHeight: '90vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--primary-blue)', textTransform: 'uppercase' }}>UPDATE PROFILE</div>
                <h3 style={{ margin: '2px 0 0', fontSize: 20, fontWeight: 800 }}>Edit {editModalOpen.employee_code} ({editModalOpen.full_name})</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setEditModalOpen(null)}><X size={18} /></button>
            </div>

            <form onSubmit={handleUpdateStaff} style={{ padding: '20px 24px' }}>
              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">First Name <span className="required">*</span></label>
                  <input
                    className="form-input"
                    required
                    value={formData.first_name}
                    onChange={e => setFormData({ ...formData, first_name: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Last Name <span className="required">*</span></label>
                  <input
                    className="form-input"
                    required
                    value={formData.last_name}
                    onChange={e => setFormData({ ...formData, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Work Email <span className="required">*</span></label>
                  <input
                    type="email"
                    className="form-input"
                    required
                    value={formData.work_email}
                    onChange={e => setFormData({ ...formData, work_email: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Phone Number</label>
                  <input
                    className="form-input"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Department</label>
                  <select
                    className="form-input"
                    value={formData.department_id}
                    onChange={e => setFormData({ ...formData, department_id: e.target.value })}
                  >
                    <option value="">Select Department...</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Designation</label>
                  <select
                    className="form-input"
                    value={formData.designation_id}
                    onChange={e => {
                      const des = designations.find(d => d.id === e.target.value);
                      setFormData({ ...formData, designation_id: e.target.value, designation: des?.name || '' });
                    }}
                  >
                    <option value="">Select Designation...</option>
                    {designations.map(des => (
                      <option key={des.id} value={des.id}>{des.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 14 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Reporting Manager</label>
                  <select
                    className="form-input"
                    value={formData.manager_id}
                    onChange={e => setFormData({ ...formData, manager_id: e.target.value })}
                  >
                    <option value="">No Manager / Executive</option>
                    {employees.filter(em => em.id !== editModalOpen.id && em.employment_status === 'Active').map(em => (
                      <option key={em.id} value={em.id}>{em.full_name} ({em.employee_code})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Employment Status</label>
                  <select
                    className="form-input"
                    value={formData.employment_status}
                    onChange={e => setFormData({ ...formData, employment_status: e.target.value })}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="On Leave">On Leave</option>
                    <option value="Probation">Probation</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-2" style={{ gap: 12, marginBottom: 18 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Work Location</label>
                  <input
                    className="form-input"
                    value={formData.work_location}
                    onChange={e => setFormData({ ...formData, work_location: e.target.value })}
                  />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Application Role</label>
                  <select
                    className="form-input"
                    value={formData.role_id}
                    onChange={e => setFormData({ ...formData, role_id: e.target.value })}
                  >
                    <option value="">Keep Existing Role</option>
                    {roles.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditModalOpen(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 10. DEACTIVATE CONFIRMATION MODAL */}
      {/* ==================================================================== */}
      {deactivateModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setDeactivateModalOpen(null)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 520, width: '100%', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header" style={{ background: '#FEF2F2', borderBottom: '1px solid #FECACA' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ padding: 8, background: '#FEE2E2', borderRadius: '50%', color: '#DC2626' }}>
                  <AlertTriangle size={20} />
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, color: '#991B1B', fontWeight: 800 }}>Deactivate Employee Account</h3>
                  <div style={{ fontSize: 12, color: '#B91C1C' }}>{deactivateModalOpen.employee_code} · {deactivateModalOpen.full_name}</div>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setDeactivateModalOpen(null)}><X size={18} /></button>
            </div>

            <div style={{ padding: '20px 24px' }}>
              <p style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, margin: '0 0 14px' }}>
                Are you sure you want to deactivate <strong>{deactivateModalOpen.full_name}</strong>?
              </p>
              
              <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', padding: '12px 14px', borderRadius: 8, fontSize: 12, color: '#92400E', marginBottom: 16 }}>
                <strong>Enterprise Data Retention Policy:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  <li>Login and active sessions will be disabled immediately.</li>
                  <li>All past quotations, orders, project tasks, and attendance records will remain preserved for legal compliance.</li>
                  <li>Authorized administrators can restore this account at any time.</li>
                </ul>
              </div>

              <div className="form-group" style={{ marginBottom: 18 }}>
                <label className="form-label">Deactivation Reason / Offboarding Notes</label>
                <textarea
                  className="form-input"
                  rows={3}
                  value={deactivateReason}
                  onChange={e => setDeactivateReason(e.target.value)}
                  placeholder="e.g. Resignation, contract completion, role transition..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDeactivateModalOpen(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#DC2626', borderColor: '#DC2626' }}
                  onClick={handleDeactivate}
                  disabled={submitting}
                >
                  {submitting ? 'Deactivating...' : 'Confirm Deactivation'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 11. PROFILE SLIDE-OVER DRAWER */}
      {/* ==================================================================== */}
      {profileDrawerOpen && (
        <div 
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(3px)', zIndex: 9999, display: 'flex', justifyContent: 'flex-end' }}
          onClick={() => setProfileDrawerOpen(null)}
        >
          <div 
            style={{ width: '100%', maxWidth: 560, background: '#FFFFFF', height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', boxShadow: '-10px 0 40px rgba(0,0,0,0.1)' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #E5EAF2', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: '#F8FAFC' }}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <div style={{
                  width: 52, height: 52, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #3563EB 0%, #6558E8 100%)',
                  color: '#FFFFFF', fontWeight: 800, fontSize: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {profileDrawerData?.first_name?.[0]?.toUpperCase() || 'E'}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#1E293B' }}>
                    {profileDrawerData?.full_name || 'Employee Profile'}
                  </h3>
                  <div style={{ fontSize: 12, color: '#64748B', display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <span style={{ fontWeight: 700, color: 'var(--primary-blue)' }}>{profileDrawerData?.employee_code}</span>
                    <span>·</span>
                    <span>{profileDrawerData?.designation_name || profileDrawerData?.designation}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {renderStatusBadge(profileDrawerData?.employment_status)}
                <button className="modal-close-btn" onClick={() => setProfileDrawerOpen(null)}><X size={18} /></button>
              </div>
            </div>

            {/* Drawer Sub-tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #E5EAF2', padding: '0 24px', background: '#FFFFFF' }}>
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'account', label: 'Account & RBAC' },
                { id: 'history', label: `Audit Trail (${profileDrawerData?.history?.length || 0})` },
                { id: 'documents', label: `Documents (${profileDrawerData?.documents?.length || 0})` }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  style={{
                    padding: '12px 14px',
                    border: 'none',
                    background: 'transparent',
                    borderBottom: profileTab === t.id ? '2px solid var(--primary-blue)' : '2px solid transparent',
                    color: profileTab === t.id ? 'var(--primary-blue)' : '#64748B',
                    fontWeight: profileTab === t.id ? 750 : 600,
                    fontSize: 12,
                    cursor: 'pointer'
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Drawer Body Content */}
            <div style={{ padding: 24, flex: 1, overflowY: 'auto' }}>
              {profileTab === 'overview' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 10 }}>Contact & Location</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                      <div><span style={{ color: '#64748B' }}>Work Email:</span> <br /><strong>{profileDrawerData?.work_email || profileDrawerData?.email}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Contact Phone:</span> <br /><strong>{profileDrawerData?.phone || '—'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Personal Email:</span> <br /><strong>{profileDrawerData?.personal_email || '—'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Work Location:</span> <br /><strong>{profileDrawerData?.work_location || 'Bangalore HQ'}</strong></div>
                    </div>
                  </div>

                  <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 10 }}>Employment Information</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                      <div><span style={{ color: '#64748B' }}>Department:</span> <br /><strong>{profileDrawerData?.department_name || 'Operations'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Designation:</span> <br /><strong>{profileDrawerData?.designation_name || profileDrawerData?.designation}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Type:</span> <br /><strong>{profileDrawerData?.employment_type || 'Full-Time'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Joining Date:</span> <br /><strong>{profileDrawerData?.joining_date ? new Date(profileDrawerData.joining_date).toLocaleDateString() : '—'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Reporting Manager:</span> <br /><strong>{profileDrawerData?.manager_name || 'Direct to Board'}</strong></div>
                      <div><span style={{ color: '#64748B' }}>Salary (CTC):</span> <br /><strong>{profileDrawerData?.salary ? `₹${Number(profileDrawerData.salary).toLocaleString()}` : 'Confidential'}</strong></div>
                    </div>
                  </div>

                  {profileDrawerData?.attendance_summary && (
                    <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 10 }}>Attendance (Last 30 Days)</div>
                      <div style={{ display: 'flex', gap: 20 }}>
                        <div><strong style={{ fontSize: 18, color: '#059669' }}>{profileDrawerData.attendance_summary.days_present}</strong> <br /><span style={{ fontSize: 11, color: '#64748B' }}>Present</span></div>
                        <div><strong style={{ fontSize: 18, color: '#DC2626' }}>{profileDrawerData.attendance_summary.days_absent}</strong> <br /><span style={{ fontSize: 11, color: '#64748B' }}>Absent</span></div>
                        <div><strong style={{ fontSize: 18, color: '#7C3AED' }}>{profileDrawerData.attendance_summary.half_days}</strong> <br /><span style={{ fontSize: 11, color: '#64748B' }}>Half Days</span></div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'account' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 10 }}>Portal Login Credentials</div>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: '#64748B' }}>Login Username:</span> <strong>{profileDrawerData?.work_email || profileDrawerData?.email}</strong>
                    </div>
                    <div style={{ fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: '#64748B' }}>Assigned RBAC Role:</span> <strong style={{ color: 'var(--primary-blue)' }}>{profileDrawerData?.role_name || 'Employee'}</strong>
                    </div>
                    <div style={{ fontSize: 13 }}>
                      <span style={{ color: '#64748B' }}>Account Status:</span> {profileDrawerData?.account_active ? <span style={{ color: '#059669', fontWeight: 700 }}>Active (Login Permitted)</span> : <span style={{ color: '#DC2626', fontWeight: 700 }}>Disabled</span>}
                    </div>
                  </div>

                  {!profileDrawerData?.user_id && (
                    <div style={{ padding: 14, background: '#EFF6FF', borderRadius: 10, border: '1px solid #BFDBFE' }}>
                      <div style={{ fontWeight: 750, color: '#1E40AF', fontSize: 13, marginBottom: 4 }}>No User Account Linked</div>
                      <p style={{ fontSize: 12, color: '#1E3A8A', margin: '0 0 10px' }}>
                        This employee does not currently have portal access. Generate an onboarding invitation link to invite them.
                      </p>
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        onClick={() => handleSendInvitation(profileDrawerData.id)}
                      >
                        Generate Invitation
                      </button>
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'history' && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', marginBottom: 12 }}>Audit Trail & Lifecycle Events</div>
                  {profileDrawerData?.history?.length === 0 ? (
                    <div style={{ fontSize: 13, color: '#64748B', textAlign: 'center', padding: 20 }}>No history events logged yet.</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {profileDrawerData?.history?.map(h => (
                        <div key={h.id} style={{ display: 'flex', gap: 12, paddingBottom: 12, borderBottom: '1px solid #F1F5F9' }}>
                          <div style={{ padding: 6, background: '#EFF6FF', borderRadius: 6, color: '#2563EB', height: 'fit-content' }}>
                            <History size={14} />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <strong style={{ fontSize: 13, color: '#1E293B' }}>{h.event_type}</strong>
                              <span style={{ fontSize: 11, color: '#94A3B8' }}>{new Date(h.created_at).toLocaleString()}</span>
                            </div>
                            <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{h.notes}</div>
                            {h.changed_by_name && (
                              <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>By: {h.changed_by_name}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {profileTab === 'documents' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>Employee Documents</div>
                    {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => setDocModalOpen(true)}
                      >
                        <Plus size={12} /> Add Document
                      </button>
                    )}
                  </div>

                  {profileDrawerData?.documents?.length === 0 ? (
                    <div style={{ fontSize: 13, color: '#64748B', textAlign: 'center', padding: 24, background: '#F8FAFC', borderRadius: 8 }}>
                      No documents uploaded for this staff member.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {profileDrawerData?.documents?.map(doc => (
                        <div key={doc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#F8FAFC', borderRadius: 8, border: '1px solid #E2E8F0' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <FileText size={16} color="#3563EB" />
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B' }}>{doc.document_name}</div>
                              <div style={{ fontSize: 11, color: '#64748B' }}>{doc.document_type} · Uploaded {new Date(doc.created_at).toLocaleDateString()}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-xs btn-secondary"
                            onClick={async () => {
                              if (!window.confirm('Remove document?')) return;
                              await request(`/staff/${profileDrawerData.id}/documents/${doc.id}`, { method: 'DELETE' });
                              notify('Document removed.');
                              openProfile(profileDrawerData.id);
                            }}
                          >
                            <Trash2 size={12} color="#DC2626" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Drawer Footer Actions */}
            <div style={{ padding: '14px 24px', borderTop: '1px solid #E5EAF2', background: '#F8FAFC', display: 'flex', justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setProfileDrawerOpen(null)}
              >
                Close Drawer
              </button>
              {['Super Admin', 'Admin', 'HR Manager'].includes(user?.role) && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openEdit(profileDrawerData)}
                >
                  Edit Profile Details
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 12. DEPARTMENT CREATE / EDIT MODAL */}
      {/* ==================================================================== */}
      {deptModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setDeptModalOpen(null)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 480, width: '100%', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {deptModalOpen.isNew ? 'Create Department' : `Edit Department: ${deptModalOpen.name}`}
              </h3>
              <button className="modal-close-btn" onClick={() => setDeptModalOpen(null)}><X size={18} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (deptModalOpen.isNew) {
                  await request('/departments', { method: 'POST', body: JSON.stringify(deptModalOpen) });
                  notify('Department created.');
                } else {
                  await request(`/departments/${deptModalOpen.id}`, { method: 'PUT', body: JSON.stringify(deptModalOpen) });
                  notify('Department updated.');
                }
                setDeptModalOpen(null);
                loadAuxData();
                loadDirectory(page);
              } catch (err) {
                notify(err.message || 'Operation failed');
              }
            }} style={{ padding: 20 }}>
              <div className="form-group">
                <label className="form-label">Department Name <span className="required">*</span></label>
                <input
                  className="form-input"
                  required
                  value={deptModalOpen.name || ''}
                  onChange={e => setDeptModalOpen({ ...deptModalOpen, name: e.target.value })}
                  placeholder="e.g. Quality Assurance & Testing"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Department Code</label>
                <input
                  className="form-input"
                  value={deptModalOpen.code || ''}
                  onChange={e => setDeptModalOpen({ ...deptModalOpen, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. QAT"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={deptModalOpen.description || ''}
                  onChange={e => setDeptModalOpen({ ...deptModalOpen, description: e.target.value })}
                  placeholder="Operational responsibilities..."
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDeptModalOpen(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Department</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 13. DESIGNATION CREATE / EDIT MODAL */}
      {/* ==================================================================== */}
      {desigModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setDesigModalOpen(null)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 480, width: '100%', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {desigModalOpen.isNew ? 'Create Designation' : `Edit: ${desigModalOpen.name}`}
              </h3>
              <button className="modal-close-btn" onClick={() => setDesigModalOpen(null)}><X size={18} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (desigModalOpen.isNew) {
                  await request('/designations', { method: 'POST', body: JSON.stringify(desigModalOpen) });
                  notify('Designation created.');
                } else {
                  await request(`/designations/${desigModalOpen.id}`, { method: 'PUT', body: JSON.stringify(desigModalOpen) });
                  notify('Designation updated.');
                }
                setDesigModalOpen(null);
                loadAuxData();
                loadDirectory(page);
              } catch (err) {
                notify(err.message || 'Operation failed');
              }
            }} style={{ padding: 20 }}>
              <div className="form-group">
                <label className="form-label">Job Title <span className="required">*</span></label>
                <input
                  className="form-input"
                  required
                  value={desigModalOpen.name || ''}
                  onChange={e => setDesigModalOpen({ ...desigModalOpen, name: e.target.value })}
                  placeholder="e.g. Senior SCADA Engineer"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select
                  className="form-input"
                  value={desigModalOpen.department_id || ''}
                  onChange={e => setDesigModalOpen({ ...desigModalOpen, department_id: e.target.value })}
                >
                  <option value="">Cross-Functional / General</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Hierarchy Level (1-5)</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  className="form-input"
                  value={desigModalOpen.reporting_level || 1}
                  onChange={e => setDesigModalOpen({ ...desigModalOpen, reporting_level: parseInt(e.target.value, 10) || 1 })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDesigModalOpen(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Designation</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 14. DOCUMENT UPLOAD MODAL */}
      {/* ==================================================================== */}
      {docModalOpen && profileDrawerData && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setDocModalOpen(false)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 440, width: '100%', background: '#FFFFFF', borderRadius: 16, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', border: '1px solid #E2E8F0', position: 'relative', zIndex: 10000 }} 
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Upload Staff Document</h3>
              <button className="modal-close-btn" onClick={() => setDocModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              const dName = e.target.elements.doc_name.value;
              const dType = e.target.elements.doc_type.value;
              try {
                await request(`/staff/${profileDrawerData.id}/documents`, {
                  method: 'POST',
                  body: JSON.stringify({ document_name: dName, document_type: dType })
                });
                notify('Document recorded successfully.');
                setDocModalOpen(false);
                openProfile(profileDrawerData.id);
              } catch (err) {
                notify(err.message || 'Upload failed');
              }
            }} style={{ padding: 20 }}>
              <div className="form-group">
                <label className="form-label">Document Title <span className="required">*</span></label>
                <input className="form-input" name="doc_name" required placeholder="e.g. Non-Disclosure Agreement 2026" />
              </div>
              <div className="form-group">
                <label className="form-label">Document Type</label>
                <select className="form-input" name="doc_type">
                  <option value="Agreement">Employment Agreement</option>
                  <option value="Offer Letter">Offer Letter</option>
                  <option value="Identity">Government Identity Proof</option>
                  <option value="Certification">Technical Certification</option>
                  <option value="Other">Other Document</option>
                </select>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDocModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Document</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// ============================================================================
// INVITATIONS TAB SUB-COMPONENT
// ============================================================================
function InvitationsTabView({ request, notify, user, onRefresh }) {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadInvitations = async () => {
    setLoading(true);
    try {
      const res = await request('/employees');
      // Fetch all invitations
      const invs = [];
      for (const em of (res.employees || [])) {
        if (em.invitation_status) {
          invs.push({
            employee_id: em.id,
            employee_code: em.employee_code,
            full_name: em.full_name,
            email: em.email,
            status: em.invitation_status,
            department: em.department_name
          });
        }
      }
      setInvitations(invs);
    } catch (err) {
      notify('Failed to load invitations: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvitations();
  }, []);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Employee Onboarding Invitations</h3>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: '#64748B' }}>
          Monitor onboarding email invitations, token expirations and password setups.
        </p>
      </div>

      <div style={{ background: '#FFFFFF', borderRadius: 12, border: '1px solid #E5EAF2', overflow: 'hidden' }}>
        <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
          <thead>
            <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E5EAF2', color: '#64748B', fontWeight: 750, fontSize: 11, textTransform: 'uppercase' }}>
              <th style={{ padding: '12px 16px' }}>Employee</th>
              <th style={{ padding: '12px 16px' }}>Work Email</th>
              <th style={{ padding: '12px 16px' }}>Department</th>
              <th style={{ padding: '12px 16px' }}>Invitation Status</th>
              <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {invitations.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>
                  <Mail size={32} style={{ color: '#94A3B8', margin: '0 auto 8px' }} />
                  <div>No pending invitations at this time.</div>
                </td>
              </tr>
            ) : (
              invitations.map((inv, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #F1F5F9' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 750, color: '#1E293B' }}>
                    {inv.full_name} <span style={{ fontSize: 11, color: '#3563EB' }}>({inv.employee_code})</span>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#64748B' }}>{inv.email}</td>
                  <td style={{ padding: '12px 16px', color: '#64748B' }}>{inv.department || 'Operations'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6,
                      background: inv.status === 'Pending' ? '#EEF2FF' : '#ECFDF5',
                      color: inv.status === 'Pending' ? '#4F46E5' : '#059669'
                    }}>
                      {inv.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      onClick={async () => {
                        try {
                          await request(`/staff/${inv.employee_id}/resend-invitation`, { method: 'POST' });
                          notify(`✉️ Invitation resent to ${inv.email}.`);
                          loadInvitations();
                          onRefresh();
                        } catch (err) {
                          notify(err.message || 'Resend failed');
                        }
                      }}
                    >
                      Resend Invitation
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
