import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { generateTask } from '../services/ai.js';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  message: { error: 'Túl sok kérés, várj egy percet!' },
});

router.use(requireAuth);

function getUsage(userId) {
  const userLimit = Number(process.env.AI_DAILY_LIMIT_PER_USER ?? 10);
  const globalLimit = Number(process.env.AI_DAILY_LIMIT_GLOBAL ?? 200);

  const userUsed = db
    .prepare(
      "SELECT COUNT(*) AS count FROM ai_generations WHERE user_id = ? AND date(created_at) = date('now')"
    )
    .get(userId).count;

  const globalUsed = db
    .prepare(
      "SELECT COUNT(*) AS count FROM ai_generations WHERE date(created_at) = date('now')"
    )
    .get().count;

  return {
    used: userUsed,
    limit: userLimit,
    remaining: Math.max(0, userLimit - userUsed),
    globalFull: globalUsed >= globalLimit,
  };
}

router.get('/limit', (req, res) => {
  const usage = getUsage(req.user.id);
  res.json({
    used: usage.used,
    limit: usage.limit,
    remaining: usage.globalFull ? 0 : usage.remaining,
  });
});

router.post('/tasks', aiLimiter, async (req, res) => {
  const subjectId = req.body.subjectId;

  const subject = db
    .prepare('SELECT id, name FROM subjects WHERE id = ?')
    .get(subjectId);

  if (!subject) {
    return res.status(404).json({ error: 'Nincs ilyen tantárgy!' });
  }

  if (!process.env.AI_API_KEY) {
    return res
      .status(503)
      .json({ error: 'Az AI-s generálás nincs beállítva a szerveren.' });
  }

  const usage = getUsage(req.user.id);

  if (usage.remaining === 0) {
    return res.status(429).json({
      error: `Elérted a napi ${usage.limit} AI-feladatos limitet. Holnap újra próbálhatod!`,
    });
  }

  if (usage.globalFull) {
    return res.status(429).json({
      error:
        'Ma már elfogyott az alkalmazás AI-kerete. Kérj feladatot az adatbázisból!',
    });
  }

  const examples = db
    .prepare(
      'SELECT question, answer, explain FROM tasks WHERE subject_id = ? ORDER BY RANDOM() LIMIT 3'
    )
    .all(subject.id);

  const existingQuestions = db
    .prepare('SELECT question FROM tasks WHERE subject_id = ? LIMIT 100')
    .all(subject.id)
    .map((row) => row.question);

  let newTask;
  try {
    newTask = await generateTask(subject.name, examples, existingQuestions);
  } catch (err) {
    return res.status(503).json({
      error:
        'Az AI most nem érhető el. Próbáld újra később, vagy kérj feladatot az adatbázisból!',
    });
  }

  const result = db
    .prepare(
      "INSERT INTO tasks (subject_id, question, answer, explain, source) VALUES (?, ?, ?, ?, 'ai')"
    )
    .run(subject.id, newTask.question, newTask.answer, newTask.explain);

  db.prepare('INSERT INTO ai_generations (user_id, task_id) VALUES (?, ?)').run(
    req.user.id,
    result.lastInsertRowid
  );

  res.status(201).json({
    task: { id: result.lastInsertRowid, ...newTask, source: 'ai' },
    remaining: usage.remaining - 1,
  });
});

export default router;
