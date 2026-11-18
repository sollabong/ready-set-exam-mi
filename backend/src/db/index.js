import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { semesters, subjects } from './seed.js';

const dbPath = path.resolve(process.env.DB_PATH ?? './data/ready-set-exam.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const schema = fs.readFileSync(
  new URL('./schema.sql', import.meta.url),
  'utf8'
);
db.exec(schema);

const taskColumns = db.prepare('PRAGMA table_info(tasks)').all();
if (!taskColumns.some((column) => column.name === 'source')) {
  db.exec("ALTER TABLE tasks ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'");
}

const tasks = JSON.parse(
  fs.readFileSync(new URL('./tasks.json', import.meta.url), 'utf8')
);

const seed = db.transaction(() => {
  const insertSemester = db.prepare(
    'INSERT OR IGNORE INTO semesters (id, name) VALUES (?, ?)'
  );
  const insertSubject = db.prepare(
    'INSERT OR IGNORE INTO subjects (id, name, semester_id) VALUES (?, ?, ?)'
  );
  const insertTask = db.prepare(
    'INSERT OR IGNORE INTO tasks (id, subject_id, question, answer, explain) VALUES (?, ?, ?, ?, ?)'
  );
  for (const s of semesters) insertSemester.run(s.id, s.name);
  for (const s of subjects) insertSubject.run(s.id, s.name, s.semesterId);
  for (const t of tasks) {
    insertTask.run(t.id, t.subjectId, t.question, t.answer, t.explain);
  }
});
seed();

export default db;
