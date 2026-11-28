import { Router } from 'express';
import { processAiRequest, listAiDocuments, addAiDocument } from './ai.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/assistant', wrap(async (req, res) => {
  const { mode, message, context } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message is required' });
  }
  const result = await processAiRequest({ mode, message, context }, req.user?.id || null);
  res.json(result);
}));

router.get('/documents', wrap(async (_req, res) => {
  const docs = await listAiDocuments();
  res.json(docs);
}));

router.post('/documents', wrap(async (req, res) => {
  const { title, category, filename, content_text } = req.body;
  if (!title || !content_text) {
    return res.status(400).json({ error: 'Title and content text required' });
  }
  const doc = await addAiDocument(req.body, req.user?.id || null);
  res.status(201).json(doc);
}));

export default router;
