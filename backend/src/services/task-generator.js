import db from '../db/index.js';
import { generateTask } from './ai.js';
import { getGenerationUsage } from './limits.js';

export class TaskGeneratorError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function generateAndSaveTask(userId, subjectId) {
  const subject = db
    .prepare('SELECT id, name FROM subjects WHERE id = ?')
    .get(subjectId);

  if (!subject) {
    throw new TaskGeneratorError(404, 'Nincs ilyen tantárgy!');
  }

  if (!process.env.AI_API_KEY) {
    throw new TaskGeneratorError(
      503,
      'Az AI-s generálás nincs beállítva a szerveren.'
    );
  }

  const usage = getGenerationUsage(userId);

  if (usage.remaining === 0) {
    throw new TaskGeneratorError(
      429,
      `Elérted a napi ${usage.limit} AI-feladatos limitet. Holnap újra próbálhatod!`
    );
  }

  if (usage.globalFull) {
    throw new TaskGeneratorError(
      429,
      'Ma már elfogyott az alkalmazás AI-kerete. Kérj feladatot az adatbázisból!'
    );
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
    throw new TaskGeneratorError(
      503,
      'Az AI most nem érhető el. Próbáld újra később, vagy kérj feladatot az adatbázisból!'
    );
  }

  const result = db
    .prepare(
      "INSERT INTO tasks (subject_id, question, answer, explain, source) VALUES (?, ?, ?, ?, 'ai')"
    )
    .run(subject.id, newTask.question, newTask.answer, newTask.explain);

  db.prepare('INSERT INTO ai_generations (user_id, task_id) VALUES (?, ?)').run(
    userId,
    result.lastInsertRowid
  );

  return {
    task: {
      id: Number(result.lastInsertRowid),
      subject_id: subject.id,
      ...newTask,
      source: 'ai',
    },
    remaining: usage.remaining - 1,
  };
}
