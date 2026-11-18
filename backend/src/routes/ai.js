import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { checkAnswer } from '../services/ai.js';
import { runAgent } from '../services/agent.js';
import {
  getGenerationUsage,
  getCheckUsage,
  getAgentUsage,
} from '../services/limits.js';
import {
  generateAndSaveTask,
  TaskGeneratorError,
} from '../services/task-generator.js';

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  message: { error: 'Túl sok kérés, várj egy percet!' },
});

const checkLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  message: { error: 'Túl sok kérés, várj egy percet!' },
});

const agentLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  message: { error: 'Túl sok üzenet, várj egy percet!' },
});

router.use(requireAuth);

router.get('/limit', (req, res) => {
  const usage = getGenerationUsage(req.user.id);
  res.json({
    used: usage.used,
    limit: usage.limit,
    remaining: usage.globalFull ? 0 : usage.remaining,
  });
});

router.post('/tasks', aiLimiter, async (req, res) => {
  try {
    const result = await generateAndSaveTask(req.user.id, req.body.subjectId);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof TaskGeneratorError) {
      return res.status(err.status).json({ error: err.message });
    }
    throw err;
  }
});

router.post('/check', checkLimiter, async (req, res) => {
  const taskId = Number(req.body.taskId);
  const answer = req.body.answer?.trim();

  if (!answer) {
    return res.status(400).json({ error: 'Írd be a válaszodat!' });
  }

  if (answer.length > 1000) {
    return res
      .status(400)
      .json({ error: 'A válasz legfeljebb 1000 karakter lehet!' });
  }

  const task = db
    .prepare(
      'SELECT t.id, t.question, t.answer, t.explain, s.name AS subject_name FROM tasks t JOIN subjects s ON t.subject_id = s.id WHERE t.id = ?'
    )
    .get(taskId);

  if (!task) {
    return res.status(404).json({ error: 'Nincs ilyen feladat!' });
  }

  if (!process.env.AI_API_KEY) {
    return res
      .status(503)
      .json({ error: 'Az AI-s értékelés nincs beállítva a szerveren.' });
  }

  const usage = getCheckUsage(req.user.id);

  if (usage.remaining === 0) {
    return res.status(429).json({
      error: `Elérted a napi ${usage.limit} AI-ellenőrzéses limitet. Holnap újra próbálhatod!`,
    });
  }

  if (usage.globalFull) {
    return res.status(429).json({
      error: 'Ma már elfogyott az alkalmazás AI-kerete.',
    });
  }

  let check;
  try {
    check = await checkAnswer(task.subject_name, task, answer);
  } catch (err) {
    return res.status(503).json({
      error: 'Az AI most nem érhető el. Próbáld újra később!',
    });
  }

  db.prepare(
    'INSERT INTO ai_checks (user_id, task_id, answer, verdict, score, feedback) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    req.user.id,
    task.id,
    answer,
    check.verdict,
    check.score,
    check.feedback
  );

  res.json({ ...check, remaining: usage.remaining - 1 });
});

router.get('/agent/limit', (req, res) => {
  const usage = getAgentUsage(req.user.id);
  res.json({
    used: usage.used,
    limit: usage.limit,
    remaining: usage.globalFull ? 0 : usage.remaining,
  });
});

router.post('/agent', agentLimiter, async (req, res) => {
  const messages = req.body.messages;

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Hiányzó üzenet!' });
  }

  const history = messages
    .slice(-10)
    .filter(
      (m) =>
        ['user', 'assistant'].includes(m.role) &&
        typeof m.content === 'string' &&
        m.content.trim() !== ''
    )
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));

  if (history.length === 0 || history[history.length - 1].role !== 'user') {
    return res
      .status(400)
      .json({ error: 'Az utolsó üzenetnek a tiednek kell lennie!' });
  }

  if (!process.env.AI_API_KEY) {
    return res
      .status(503)
      .json({ error: 'Az AI tanulótárs nincs beállítva a szerveren.' });
  }

  const usage = getAgentUsage(req.user.id);

  if (usage.remaining === 0) {
    return res.status(429).json({
      error: `Elérted a napi ${usage.limit} üzenetes limitet. Holnap folytathatjuk!`,
    });
  }

  if (usage.globalFull) {
    return res.status(429).json({
      error: 'Ma már elfogyott az alkalmazás AI-kerete.',
    });
  }

  let result;
  try {
    result = await runAgent(req.user.id, history);
  } catch (err) {
    return res.status(503).json({
      error: 'Az AI most nem érhető el. Próbáld újra később!',
    });
  }

  db.prepare(
    'INSERT INTO ai_agent_messages (user_id, tool_calls) VALUES (?, ?)'
  ).run(req.user.id, result.toolCalls.length);

  res.json({ ...result, remaining: usage.remaining - 1 });
});

export default router;
