import { Router } from 'express';
import db from '../db/index.js';

const router = Router();

router.get('/', (req, res) => {
  const subjectId = req.query.subjectId;

  if (!subjectId) {
    return res.status(400).json({ error: 'Hiányzik a tantárgy azonosítója!' });
  }

  const tasks = db
    .prepare(
      'SELECT id, question, answer, explain, source FROM tasks WHERE subject_id = ?'
    )
    .all(subjectId);

  res.json(tasks);
});

export default router;
