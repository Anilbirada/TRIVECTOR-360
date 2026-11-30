import { Router } from 'express';
import { 
  listProjects, getProjectById, createProject, updateProject, 
  createProjectBom, addProjectTask, updateProjectTask, addQualityInspection,
  addProjectDocument, updateProjectDocument, listProjectDocuments,
  getMyTasks, getMyDrawings, addMaterialRequest, listMaterialRequests, updateMaterialRequest
} from './engineering.service.js';
import { authorize } from '../../middleware/auth.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 1. Worker & Designer personal workbench endpoints
router.get('/my/tasks', wrap(async (req, res) => {
  const tasks = await getMyTasks(req.user.id);
  res.json(tasks);
}));

router.get('/my/drawings', wrap(async (req, res) => {
  const isDesigner = req.user.role === 'Designer';
  const drawings = await getMyDrawings(req.user.id, isDesigner);
  res.json(drawings);
}));

// 2. Material requests (Worker request, Eng Mgr approval)
router.get('/material-requests', wrap(async (req, res) => {
  const requests = await listMaterialRequests(req.query, req.user);
  res.json(requests);
}));

router.post('/material-requests', wrap(async (req, res) => {
  const itemDesc = req.body.item_description || req.body.item_name;
  if (!itemDesc) {
    return res.status(400).json({ error: 'Item description or item name is required' });
  }
  const payload = {
    ...req.body,
    item_description: itemDesc,
    item_code: req.body.item_code || null
  };
  const result = await addMaterialRequest(payload, req.user.id);
  res.status(201).json(result);
}));

router.patch('/material-requests/:reqId', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Procurement Manager'), wrap(async (req, res) => {
  const updated = await updateMaterialRequest(req.params.reqId, req.body, req.user.id);
  res.json(updated);
}));

router.put('/material-requests/:reqId', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Procurement Manager'), wrap(async (req, res) => {
  const updated = await updateMaterialRequest(req.params.reqId, req.body, req.user.id);
  res.json(updated);
}));

// 3. Project Drawings & Documents
router.get('/:id/documents', wrap(async (req, res) => {
  const docs = await listProjectDocuments(req.params.id);
  res.json(docs);
}));

router.post('/:id/documents', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Designer', 'Engineer'), wrap(async (req, res) => {
  if (!req.body.title) {
    return res.status(400).json({ error: 'Drawing / Document title required' });
  }
  const doc = await addProjectDocument(req.params.id, req.body, req.user.id);
  res.status(201).json(doc);
}));

router.patch('/documents/:docId', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Designer', 'Engineer'), wrap(async (req, res) => {
  const updated = await updateProjectDocument(req.params.docId, req.body, req.user.id);
  res.json(updated);
}));

// 4. Projects CRUD
router.get('/', wrap(async (req, res) => {
  const projects = await listProjects(req.query);
  res.json(projects);
}));

router.get('/:id', wrap(async (req, res) => {
  const project = await getProjectById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
}));

router.post('/', authorize('Super Admin', 'Admin', 'Engineering Manager'), wrap(async (req, res) => {
  if (!req.body.name || !req.body.customer_id) {
    return res.status(400).json({ error: 'Project name and customer are required' });
  }
  const project = await createProject(req.body, req.user.id);
  res.status(201).json(project);
}));

router.patch('/:id', authorize('Super Admin', 'Admin', 'Engineering Manager'), wrap(async (req, res) => {
  const updated = await updateProject(req.params.id, req.body);
  res.json(updated);
}));

router.post('/:id/bom', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Engineer', 'Designer'), wrap(async (req, res) => {
  if (!req.body.title || !req.body.items?.length) {
    return res.status(400).json({ error: 'BOM title and items required' });
  }
  const bom = await createProjectBom(req.params.id, req.body, req.user.id);
  res.status(201).json(bom);
}));

router.post('/:id/tasks', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Engineer'), wrap(async (req, res) => {
  if (!req.body.title) return res.status(400).json({ error: 'Task title required' });
  const task = await addProjectTask(req.params.id, req.body);
  res.status(201).json(task);
}));

router.patch('/tasks/:taskId', wrap(async (req, res) => {
  const task = await updateProjectTask(req.params.taskId, req.body);
  res.json(task);
}));

router.put('/tasks/:taskId', wrap(async (req, res) => {
  const task = await updateProjectTask(req.params.taskId, req.body);
  res.json(task);
}));

router.post('/:id/inspections', authorize('Super Admin', 'Admin', 'Engineering Manager', 'Engineer'), wrap(async (req, res) => {
  const inspection = await addQualityInspection(req.params.id, req.body, req.user.id);
  res.status(201).json(inspection);
}));

export default router;
