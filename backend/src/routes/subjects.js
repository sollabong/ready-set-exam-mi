import { Router } from 'express';
import db from '../db/index.js';

const router = Router();

const selectSubjects = db.prepare(`
  SELECT s.id, s.name, sem.name AS semester_name
  FROM subjects s
  JOIN semesters sem ON s.semester_id = sem.id
  ORDER BY sem.id, s.rowid
`);

router.get('/', (req, res) => {
  const grouped = new Map();
  for (const row of selectSubjects.all()) {
    if (!grouped.has(row.semester_name)) {
      grouped.set(row.semester_name, {
        semester_name: row.semester_name,
        subjects: [],
      });
    }
    grouped.get(row.semester_name).subjects.push({
      id: row.id,
      name: row.name,
    });
  }
  res.json([...grouped.values()]);
});

export default router;
