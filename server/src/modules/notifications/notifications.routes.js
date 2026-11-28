import { Router } from 'express';
import { query } from '../../db.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/', wrap(async (req, res) => {
  const r = await query(
    `SELECT * FROM notifications 
     WHERE user_id = $1 
     ORDER BY is_read ASC, sent_at DESC 
     LIMIT 50`,
    [req.user.id]
  );
  const unreadCount = await query(
    `SELECT count(*)::int as count FROM notifications WHERE user_id = $1 AND is_read = false`,
    [req.user.id]
  );
  res.json({ notifications: r.rows, unread: unreadCount.rows[0].count });
}));

router.patch('/:id/read', wrap(async (req, res) => {
  const r = await query(
    `UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.params.id, req.user.id]
  );
  res.json(r.rows[0] || { message: 'Updated' });
}));

router.post('/read-all', wrap(async (req, res) => {
  await query(`UPDATE notifications SET is_read = true WHERE user_id = $1`, [req.user.id]);
  res.json({ message: 'All notifications marked as read' });
}));

export default router;
