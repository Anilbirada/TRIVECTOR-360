import React, { useState, useEffect } from 'react';
import { 
  Compass, FileText, CheckCircle2, Clock, UploadCloud, Plus, RefreshCw, 
  Layers, AlertCircle, Eye, Edit3, X, ChevronRight, FileCode, Check 
} from 'lucide-react';

export default function DesignerWorkspace({ user, request, notify }) {
  const [activeTab, setActiveTab] = useState('drawings'); // 'drawings' | 'bom' | 'tasks'
  const [loading, setLoading] = useState(false);
  const [drawings, setDrawings] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    project_id: '',
    title: '',
    doc_type: 'Electrical CAD',
    revision: 'R0',
    file_url: '',
    status: 'Draft',
    review_notes: ''
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [dwgRes, tasksRes, projRes] = await Promise.all([
        request('/engineering/my/drawings'),
        request('/engineering/my/tasks'),
        request('/engineering')
      ]);
      setDrawings(Array.isArray(dwgRes) ? dwgRes : []);
      setTasks(Array.isArray(tasksRes) ? tasksRes : []);
      setProjects(Array.isArray(projRes) ? projRes : []);
      if (projRes.length && !uploadForm.project_id) {
        setUploadForm(prev => ({ ...prev, project_id: projRes[0].id }));
      }
    } catch (err) {
      notify(err.message || 'Failed to load designer workbench data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUploadDrawing = async (e) => {
    e.preventDefault();
    if (!uploadForm.project_id || !uploadForm.title) {
      notify('Project and drawing title are required.');
      return;
    }
    try {
      await request(`/engineering/${uploadForm.project_id}/documents`, {
        method: 'POST',
        body: JSON.stringify(uploadForm)
      });
      notify('✅ Engineering drawing submitted successfully.');
      setUploadModalOpen(false);
      setUploadForm({
        project_id: projects[0]?.id || '',
        title: '',
        doc_type: 'Electrical CAD',
        revision: 'R1',
        file_url: '',
        status: 'Submitted',
        review_notes: ''
      });
      loadData();
    } catch (err) {
      notify(err.message || 'Upload failed');
    }
  };

  const approvedCount = drawings.filter(d => d.status === 'Approved').length;
  const inReviewCount = drawings.filter(d => ['Submitted', 'Under Review'].length).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* 1. Header */}
      <div style={{ background: '#FFFFFF', padding: '24px 28px', borderRadius: 16, border: '1px solid #E5EAF2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#3563EB', textTransform: 'uppercase', letterSpacing: 0.8 }}>
              ENGINEERING DESIGN & CAD WORKBENCH
            </span>
            <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: 10, fontWeight: 800, background: '#EFF6FF', color: '#2563EB' }}>
              ROLE: DESIGNER
            </span>
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: '4px 0', color: '#172033' }}>
            {user?.name || 'Lead Designer'} — Design Studio
          </h1>
          <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>
            Manage electrical schematics, 3D CAD assemblies, drawing revisions, and bill of materials drafts.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'linear-gradient(135deg, #3563EB 0%, #6558E8 100%)', color: '#fff', fontWeight: 750 }}
            onClick={() => setUploadModalOpen(true)}
          >
            <UploadCloud size={16} />
            <span>Upload Drawing / Revision</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14 }}>
        <div style={{ background: '#FFFFFF', padding: '16px 20px', borderRadius: 12, border: '1px solid #E5EAF2' }}>
          <div style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Active Drawings</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#1E293B', marginTop: 4 }}>{drawings.length}</div>
          <div style={{ fontSize: 11, color: '#3563EB', marginTop: 2 }}>In repository</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '16px 20px', borderRadius: 12, border: '1px solid #E5EAF2' }}>
          <div style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Approved Releases</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#16A36A', marginTop: 4 }}>{approvedCount}</div>
          <div style={{ fontSize: 11, color: '#16A36A', marginTop: 2 }}>Production ready</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '16px 20px', borderRadius: 12, border: '1px solid #E5EAF2' }}>
          <div style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Assigned Tasks</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#8657E9', marginTop: 4 }}>{tasks.length}</div>
          <div style={{ fontSize: 11, color: '#8657E9', marginTop: 2 }}>Milestone targets</div>
        </div>

        <div style={{ background: '#FFFFFF', padding: '16px 20px', borderRadius: 12, border: '1px solid #E5EAF2' }}>
          <div style={{ fontSize: 11, fontWeight: 750, color: '#64748B', textTransform: 'uppercase' }}>Active Projects</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: '#0DAB9B', marginTop: 4 }}>{projects.length}</div>
          <div style={{ fontSize: 11, color: '#0DAB9B', marginTop: 2 }}>Automation cells</div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div style={{ display: 'flex', gap: 10, borderBottom: '2px solid #E5EAF2' }}>
        {[
          { id: 'drawings', label: '📐 Drawings & CAD Models', count: drawings.length },
          { id: 'tasks', label: '📋 Assigned Design Tasks', count: tasks.length },
          { id: 'projects', label: '🏭 Active Engineering Projects', count: projects.length }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            className="btn btn-sm"
            style={{
              borderBottom: activeTab === t.id ? '2px solid #3563EB' : 'none',
              borderRadius: '8px 8px 0 0',
              fontWeight: 800,
              color: activeTab === t.id ? '#3563EB' : '#64748B',
              background: activeTab === t.id ? '#F8FAFC' : 'transparent',
              padding: '10px 16px'
            }}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {/* 4. Tab Content */}
      {activeTab === 'drawings' && (
        <div style={{ background: '#FFFFFF', borderRadius: 16, border: '1px solid #E5EAF2', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #E5EAF2', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Drawing Revisions Register</h3>
            <span style={{ fontSize: 12, color: '#64748B' }}>Strict revision tracking R0 → Rn</span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Drawing Title</th>
                  <th>Project</th>
                  <th>Type</th>
                  <th>Revision</th>
                  <th>Status</th>
                  <th>Uploaded Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {drawings.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: '#64748B' }}>
                      No design drawings uploaded yet. Click "+ Upload Drawing / Revision" to add your first schematic.
                    </td>
                  </tr>
                ) : (
                  drawings.map(d => (
                    <tr key={d.id}>
                      <td style={{ fontWeight: 750, color: '#1E293B' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <FileCode size={16} color="#3563EB" />
                          <span>{d.title}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 13, color: '#475569' }}>{d.project_name || 'Turnkey Automation Cell'}</td>
                      <td>
                        <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6, background: '#F1F5F9', color: '#475569' }}>
                          {d.doc_type}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: 12, fontWeight: 800, padding: '2px 8px', borderRadius: 6, background: '#EFF6FF', color: '#2563EB' }}>
                          {d.revision || 'R0'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${d.status === 'Approved' ? 'badge-success' : d.status === 'Submitted' ? 'badge-primary' : 'badge-warning'}`}>
                          {d.status || 'Draft'}
                        </span>
                      </td>
                      <td style={{ fontSize: 12, color: '#64748B' }}>
                        {d.created_at ? new Date(d.created_at).toLocaleDateString('en-IN') : 'Recent'}
                      </td>
                      <td>
                        <a
                          href={d.file_url || '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-xs btn-secondary"
                          style={{ textDecoration: 'none' }}
                        >
                          <Eye size={13} style={{ marginRight: 4 }} /> View File
                        </a>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div style={{ background: '#FFFFFF', borderRadius: 16, border: '1px solid #E5EAF2', padding: 20 }}>
          <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 800 }}>Assigned Engineering Tasks</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {tasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 24, color: '#64748B' }}>No tasks assigned.</div>
            ) : (
              tasks.map(t => (
                <div key={t.id} style={{ padding: 14, border: '1px solid #E2E8F0', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#1E293B' }}>{t.title}</div>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      Project: {t.project_name} · Due: {t.due_date ? new Date(t.due_date).toLocaleDateString('en-IN') : 'Open'}
                    </div>
                  </div>
                  <span className={`badge ${t.status === 'Completed' ? 'badge-success' : 'badge-primary'}`}>
                    {t.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'projects' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
          {projects.map(p => (
            <div key={p.id} style={{ background: '#FFFFFF', padding: 18, borderRadius: 12, border: '1px solid #E5EAF2' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: '#1E293B' }}>{p.name}</div>
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>ID: {p.project_no}</div>
              <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span>Status: <b>{p.status}</b></span>
                <span>Progress: <b>{p.progress_pct || 0}%</b></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Drawing Modal */}
      {uploadModalOpen && (
        <div 
          className="modal-backdrop modal-overlay" 
          style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', padding: 24 }}
          onClick={() => setUploadModalOpen(false)}
        >
          <div 
            className="modal-window" 
            style={{ maxWidth: 540, width: '100%', background: '#FFFFFF', borderRadius: 16, padding: 24, zIndex: 10000 }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Upload Engineering Drawing / CAD</h3>
              <button className="modal-close-btn" onClick={() => setUploadModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleUploadDrawing} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Project <span className="required">*</span></label>
                <select
                  className="form-input"
                  required
                  value={uploadForm.project_id}
                  onChange={e => setUploadForm({ ...uploadForm, project_id: e.target.value })}
                >
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.project_no})</option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Drawing / Schematic Title <span className="required">*</span></label>
                <input
                  className="form-input"
                  required
                  placeholder="e.g. Servo Motor Power & Resolver Cable Routing"
                  value={uploadForm.title}
                  onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })}
                />
              </div>

              <div className="form-grid-2" style={{ gap: 12 }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Document Type</label>
                  <select
                    className="form-input"
                    value={uploadForm.doc_type}
                    onChange={e => setUploadForm({ ...uploadForm, doc_type: e.target.value })}
                  >
                    <option value="Electrical CAD">Electrical CAD (DWG/DXF)</option>
                    <option value="GA Drawing">General Arrangement (GA)</option>
                    <option value="Wiring Diagram">Wiring & Terminal Schedule</option>
                    <option value="P&ID Diagram">Piping & Instrumentation (P&ID)</option>
                    <option value="Mechanical 3D">SolidWorks / Inventor 3D Model</option>
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Revision Tag</label>
                  <input
                    className="form-input"
                    value={uploadForm.revision}
                    onChange={e => setUploadForm({ ...uploadForm, revision: e.target.value.toUpperCase() })}
                    placeholder="R0, R1, R2..."
                  />
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Submission Status</label>
                <select
                  className="form-input"
                  value={uploadForm.status}
                  onChange={e => setUploadForm({ ...uploadForm, status: e.target.value })}
                >
                  <option value="Draft">Draft (Internal Designer Workspace)</option>
                  <option value="Submitted">Submit for Engineering Manager Review</option>
                </select>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Revision Engineering Notes</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Describe electrical changes, cable gauge sizing or pinout modifications..."
                  value={uploadForm.review_notes}
                  onChange={e => setUploadForm({ ...uploadForm, review_notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setUploadModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Submit Drawing</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
