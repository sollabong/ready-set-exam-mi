import { Router } from 'express';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', (req, res) => {
  const progress = db
    .prepare('SELECT task_id, status FROM user_task_progress WHERE user_id = ?')
    .all(req.user.id);

  res.json(progress);
});

router.get('/stats', (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS count FROM tasks').get().count;

  const learned = db
    .prepare(
      "SELECT COUNT(*) AS count FROM user_task_progress WHERE user_id = ? AND status = 'learned'"
    )
    .get(req.user.id).count;

  const repeat = db
    .prepare(
      "SELECT COUNT(*) AS count FROM user_task_progress WHERE user_id = ? AND status = 'repeat'"
    )
    .get(req.user.id).count;

  res.json({
    total_tasks: total,
    learned_tasks: learned,
    repeat_tasks: repeat,
  });
});

router.put('/:taskId', (req, res) => {
  const taskId = Number(req.params.taskId);
  const status = req.body.status;

  if (!['new', 'learned', 'repeat'].includes(status)) {
    return res.status(400).json({ error: 'Érvénytelen státusz!' });
  }

  const task = db.prepare('SELECT id FROM tasks WHERE id = ?').get(taskId);
  if (!task) {
    return res.status(404).json({ error: 'Nincs ilyen feladat!' });
  }

  db.prepare(
    `INSERT INTO user_task_progress (user_id, task_id, status)
     VALUES (?, ?, ?)
     ON CONFLICT (user_id, task_id)
     DO UPDATE SET status = excluded.status, updated_at = CURRENT_TIMESTAMP`
  ).run(req.user.id, taskId, status);

  res.json({ message: 'Mentve.' });
});

export default router;
