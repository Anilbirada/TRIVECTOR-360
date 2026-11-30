import React, { useState, useEffect } from 'react';
import { 
  Wrench, CheckSquare, Clock, AlertTriangle, Package, CheckCircle2, 
  RefreshCw, Plus, ChevronRight, FileText, Send, ShieldCheck, Activity,
  Hammer, ListTodo, Calendar, UserCheck
} from 'lucide-react';

export default function WorkerWorkbench({ token, user, onOpenAI }) {
  const [tasks, setTasks] = useState([]);
  const [materialRequests, setMaterialRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('tasks'); // 'tasks', 'requests', 'logs'
  const [selectedTask, setSelectedTask] = useState(null);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [submittingReq, setSubmittingReq] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');

  // Material request form
  const [matForm, setMatForm] = useState({
    item_name: '',
    item_code: '',
    quantity: 1,
    unit: 'NOS',
    required_by: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    urgency: 'Medium',
    project_id: '',
    notes: ''
  });

  const fetchWorkerData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [tasksRes, matRes] = await Promise.all([
        fetch('http://localhost:5000/api/engineering/my/tasks', { headers }).then(r => r.ok ? r.json() : { tasks: [] }),
        fetch('http://localhost:5000/api/engineering/material-requests', { headers }).then(r => r.ok ? r.json() : { requests: [] })
      ]);

      setTasks(tasksRes.tasks || []);
      setMaterialRequests(matRes.requests || []);
      if (tasksRes.tasks && tasksRes.tasks.length > 0 && !selectedTask) {
        setSelectedTask(tasksRes.tasks[0]);
      }
    } catch (err) {
      console.error('Failed to fetch worker data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkerData();
  }, [token]);

  const handleToggleChecklist = async (task, itemIndex) => {
    const updatedChecklist = [...(task.checklist || [])];
    if (updatedChecklist[itemIndex]) {
      updatedChecklist[itemIndex] = {
        ...updatedChecklist[itemIndex],
        done: !updatedChecklist[itemIndex].done,
        completed_at: !updatedChecklist[itemIndex].done ? new Date().toISOString() : null,
        completed_by: user.name || 'Technician'
      };
    }

    // calculate progress
    const total = updatedChecklist.length;
    const completed = updatedChecklist.filter(c => c.done).length;
    const progress_percent = total > 0 ? Math.round((completed / total) * 100) : task.progress_percent || 0;
    const status = progress_percent === 100 ? 'Completed' : progress_percent > 0 ? 'In Progress' : 'Pending';

    try {
      const res = await fetch(`http://localhost:5000/api/engineering/tasks/${task.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          checklist: updatedChecklist,
          progress_percent,
          status
        })
      });

      if (res.ok) {
        const data = await res.json();
        setTasks(prev => prev.map(t => t.id === task.id ? data.task : t));
        if (selectedTask?.id === task.id) {
          setSelectedTask(data.task);
        }
        setActionSuccess('Checklist item updated successfully!');
        setTimeout(() => setActionSuccess(''), 3000);
      }
    } catch (err) {
      console.error('Error updating checklist:', err);
    }
  };

  const handleCreateMaterialRequest = async (e) => {
    e.preventDefault();
    setSubmittingReq(true);
    try {
      const res = await fetch('http://localhost:5000/api/engineering/material-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...matForm,
          project_id: matForm.project_id || (selectedTask ? selectedTask.project_id : null)
        })
      });

      if (res.ok) {
        setShowMaterialModal(false);
        setMatForm({
          item_name: '',
          item_code: '',
          quantity: 1,
          unit: 'NOS',
          required_by: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
          urgency: 'Medium',
          project_id: '',
          notes: ''
        });
        setActionSuccess('Material requisition submitted to Store & Procurement!');
        setTimeout(() => setActionSuccess(''), 3500);
        fetchWorkerData();
      }
    } catch (err) {
      console.error('Failed to submit material request:', err);
    } finally {
      setSubmittingReq(false);
    }
  };

  const completedTasksCount = tasks.filter(t => t.status === 'Completed').length;
  const inProgressTasksCount = tasks.filter(t => t.status === 'In Progress').length;
  const pendingRequestsCount = materialRequests.filter(r => r.status === 'Pending').length;

  return (
    <div className="space-y-6">
      {/* Worker Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-900 p-6 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/30 backdrop-blur-md">
              <Wrench className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                  <UserCheck className="h-3 w-3" /> Shop Floor Worker & Assembly Technician
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-300">
                  Shift: Shift A (08:00 - 16:30)
                </span>
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-white">
                {user.name || 'Naveen Kumar'} · Workshop Station #04
              </h1>
              <p className="text-sm text-slate-300">
                Department: Panel Assembly & Production · Station: Industrial Drives Integration Cell
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setShowMaterialModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:from-amber-600 hover:to-orange-700 transition"
            >
              <Package className="h-4 w-4" /> Request Material / Spares
            </button>
            <button
              onClick={fetchWorkerData}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 transition border border-white/15"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {actionSuccess && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 flex items-center gap-3 shadow-sm">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <p className="text-sm font-medium">{actionSuccess}</p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Assigned Tasks</span>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600"><ListTodo className="h-5 w-5" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{tasks.length}</div>
          <p className="mt-1 text-xs text-slate-500">Active shop-floor work orders</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">In Progress</span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600"><Clock className="h-5 w-5" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600">{inProgressTasksCount}</div>
          <p className="mt-1 text-xs text-slate-500">Tasks currently being assembled</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Completed</span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600"><CheckSquare className="h-5 w-5" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600">{completedTasksCount}</div>
          <p className="mt-1 text-xs text-slate-500">Inspected & cleared tasks</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Material Requisitions</span>
            <div className="rounded-lg bg-purple-50 p-2 text-purple-600"><Package className="h-5 w-5" /></div>
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-600">{pendingRequestsCount} Pending</div>
          <p className="mt-1 text-xs text-slate-500">{materialRequests.length} total requisitions raised</p>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab('tasks')}
          className={`pb-3 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'tasks' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Hammer className="h-4 w-4" /> Assembly & Wiring Tasks ({tasks.length})
        </button>
        <button
          onClick={() => setActiveTab('requests')}
          className={`pb-3 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'requests' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="h-4 w-4" /> Store & Spares Requisitions ({materialRequests.length})
        </button>
      </div>

      {/* Tab 1: Tasks & Interactive Checklist */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Task List (Left 1 col) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Assigned Work Orders</h3>
            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 bg-white">
                No active tasks currently assigned to your station.
              </div>
            ) : (
              tasks.map(t => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTask(t)}
                  className={`cursor-pointer rounded-xl border p-4 transition text-left ${
                    selectedTask?.id === t.id
                      ? 'border-indigo-600 bg-indigo-50/50 shadow-sm ring-1 ring-indigo-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span className="text-xs font-mono font-medium text-slate-500">{t.task_number || `TSK-${t.id}`}</span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      t.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' :
                      t.status === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {t.status}
                    </span>
                  </div>
                  <h4 className="mt-1 font-semibold text-slate-900 text-sm">{t.title}</h4>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-1">{t.project_title || 'General Engineering'}</p>
                  
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>Progress</span>
                      <span className="font-semibold text-slate-700">{t.progress_percent || 0}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          (t.progress_percent || 0) === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${t.progress_percent || 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Task Detail & Assembly Checklist (Right 2 cols) */}
          <div className="lg:col-span-2">
            {selectedTask ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                        {selectedTask.task_number || `TSK-${selectedTask.id}`}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">
                        Due: {selectedTask.due_date ? new Date(selectedTask.due_date).toLocaleDateString() : 'N/A'}
                      </span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedTask.title}</h2>
                    <p className="text-xs text-slate-500">Project: {selectedTask.project_title || 'Industrial Automation Project'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500">Status:</span>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                      selectedTask.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' :
                      selectedTask.status === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {selectedTask.status}
                    </span>
                  </div>
                </div>

                {/* Task Description */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Work Instructions & SOP</h4>
                  <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {selectedTask.description || 'Follow standard operating procedure for control panel wiring and component assembly.'}
                  </p>
                </div>

                {/* Interactive Checklist */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Shop Floor Quality & Assembly Checklist
                    </h4>
                    <span className="text-xs text-slate-500 font-medium">
                      {(selectedTask.checklist || []).filter(c => c.done).length} / {(selectedTask.checklist || []).length} completed
                    </span>
                  </div>

                  {(!selectedTask.checklist || selectedTask.checklist.length === 0) ? (
                    <div className="p-4 bg-slate-50 rounded-lg text-xs text-slate-500 text-center border border-slate-100">
                      No standardized checklist attached to this task. Proceed according to engineering drawings.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {selectedTask.checklist.map((item, idx) => (
                        <div
                          key={idx}
                          onClick={() => handleToggleChecklist(selectedTask, idx)}
                          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition ${
                            item.done
                              ? 'bg-emerald-50/60 border-emerald-200 text-slate-700'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={!!item.done}
                            onChange={() => {}} // handled by parent onClick
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <div className="flex-1 text-xs">
                            <span className={item.done ? 'line-through text-slate-500' : 'font-medium'}>
                              {item.title || item.step || item}
                            </span>
                            {item.completed_at && (
                              <p className="text-[10px] text-emerald-600 mt-0.5">
                                Completed by {item.completed_by || 'Technician'} at {new Date(item.completed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Assistance Callout */}
                <div className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="h-5 w-5 text-indigo-600" />
                    <div>
                      <p className="text-xs font-semibold text-indigo-950">Need technical documentation or wiring schematic?</p>
                      <p className="text-[11px] text-indigo-700">Ask the Trivector AI Copilot for ABB ACS880 or Siemens S7-1500 wiring pinouts.</p>
                    </div>
                  </div>
                  {onOpenAI && (
                    <button
                      onClick={onOpenAI}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition"
                    >
                      Ask AI Assistant
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-400">
                Select a task on the left to view the interactive assembly checklist and work instructions.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Material & Spares Requisitions */}
      {activeTab === 'requests' && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Shop Floor Material Requisitions</h3>
              <p className="text-xs text-slate-500">Track status of components, wires, ferrules, and spares requested from Store.</p>
            </div>
            <button
              onClick={() => setShowMaterialModal(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
            >
              <Plus className="h-3.5 w-3.5" /> Raise New Requisition
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Req ID</th>
                  <th className="px-4 py-3">Item Description</th>
                  <th className="px-4 py-3">Qty & Unit</th>
                  <th className="px-4 py-3">Urgency</th>
                  <th className="px-4 py-3">Requested By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {materialRequests.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-slate-400">
                      No material requests submitted yet.
                    </td>
                  </tr>
                ) : (
                  materialRequests.map(r => (
                    <tr key={r.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-mono font-medium text-indigo-600">{r.request_number || `MR-${r.id}`}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {r.item_name}
                        {r.item_code && <span className="block text-[10px] text-slate-400 font-normal">Code: {r.item_code}</span>}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{r.quantity} {r.unit}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          r.urgency === 'High' ? 'bg-rose-100 text-rose-800' :
                          r.urgency === 'Critical' ? 'bg-red-200 text-red-900 font-bold' :
                          'bg-slate-100 text-slate-700'
                        }`}>
                          {r.urgency}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{r.requested_by_name || user.name}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          r.status === 'Approved' || r.status === 'Issued' ? 'bg-emerald-100 text-emerald-800' :
                          r.status === 'Rejected' ? 'bg-rose-100 text-rose-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {r.status || 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{r.created_at ? new Date(r.created_at).toLocaleDateString() : 'N/A'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Raise Material Request */}
      {showMaterialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Package className="h-5 w-5 text-indigo-600" />
                Raise Shop Floor Material Requisition
              </h3>
              <button 
                onClick={() => setShowMaterialModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMaterialRequest} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Item / Component Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 2.5 sqmm Multi-strand Copper Wire (Grey)"
                  value={matForm.item_name}
                  onChange={e => setMatForm({ ...matForm, item_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Part / Item Code</label>
                  <input
                    type="text"
                    placeholder="e.g., WIR-CU-25-GRY"
                    value={matForm.item_code}
                    onChange={e => setMatForm({ ...matForm, item_code: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Urgency Level</label>
                  <select
                    value={matForm.urgency}
                    onChange={e => setMatForm({ ...matForm, urgency: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="Low">Low - Normal Replenishment</option>
                    <option value="Medium">Medium - Standard Assembly</option>
                    <option value="High">High - Assembly Stopped</option>
                    <option value="Critical">Critical - Dispatch Blocker</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={matForm.quantity}
                    onChange={e => setMatForm({ ...matForm, quantity: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit of Measure</label>
                  <select
                    value={matForm.unit}
                    onChange={e => setMatForm({ ...matForm, unit: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="NOS">NOS (Pieces)</option>
                    <option value="MTR">Meters (MTR)</option>
                    <option value="ROLL">Rolls</option>
                    <option value="BOX">Box / Packet</option>
                    <option value="SET">Set</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Required By Date</label>
                <input
                  type="date"
                  value={matForm.required_by}
                  onChange={e => setMatForm({ ...matForm, required_by: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assembly Notes / Station Remarks</label>
                <textarea
                  rows="2"
                  placeholder="Specify panel cell or exact sub-assembly section..."
                  value={matForm.notes}
                  onChange={e => setMatForm({ ...matForm, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowMaterialModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> {submittingReq ? 'Submitting...' : 'Submit to Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
