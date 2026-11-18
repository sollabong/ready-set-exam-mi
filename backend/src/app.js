import express from 'express';
import cors from 'cors';
import subjectsRouter from './routes/subjects.js';
import authRouter from './routes/auth.js';
import tasksRouter from './routes/tasks.js';
import progressRouter from './routes/progress.js';
import aiRouter from './routes/ai.js';

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/subjects', subjectsRouter);
app.use('/api/auth', authRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/progress', progressRouter);
app.use('/api/ai', aiRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Nem található.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Szerverhiba történt.' });
});

export default app;
