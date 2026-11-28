import { Router } from 'express';
import { 
  listProjects, getProjectById, createProject, updateProject, 
  createProjectBom, addProjectTask, updateProjectTask, addQualityInspection 
} from './engineering.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/', wrap(async (req, res) => {
  const projects = await listProjects(req.query);
  res.json(projects);
}));

router.get('/:id', wrap(async (req, res) => {
  const project = await getProjectById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
}));

router.post('/', wrap(async (req, res) => {
  if (!req.body.name || !req.body.customer_id) {
    return res.status(400).json({ error: 'Project name and customer are required' });
  }
  const project = await createProject(req.body, req.user.id);
  res.status(201).json(project);
}));

router.patch('/:id', wrap(async (req, res) => {
  const updated = await updateProject(req.params.id, req.body);
  res.json(updated);
}));

router.post('/:id/bom', wrap(async (req, res) => {
  if (!req.body.title || !req.body.items?.length) {
    return res.status(400).json({ error: 'BOM title and items required' });
  }
  const bom = await createProjectBom(req.params.id, req.body, req.user.id);
  res.status(201).json(bom);
}));

router.post('/:id/tasks', wrap(async (req, res) => {
  if (!req.body.title) return res.status(400).json({ error: 'Task title required' });
  const task = await addProjectTask(req.params.id, req.body);
  res.status(201).json(task);
}));

router.patch('/tasks/:taskId', wrap(async (req, res) => {
  const task = await updateProjectTask(req.params.taskId, req.body);
  res.json(task);
}));

router.post('/:id/inspections', wrap(async (req, res) => {
  const inspection = await addQualityInspection(req.params.id, req.body, req.user.id);
  res.status(201).json(inspection);
}));

export default router;
