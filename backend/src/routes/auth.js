import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import db from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: 'Túl sok próbálkozás, próbáld újra később!' },
});

function createToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

router.post('/register', authLimiter, (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const password = req.body.password;

  if (!email || !password) {
    return res.status(400).json({ error: 'Minden mező kitöltése kötelező!' });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: 'A jelszónak legalább 6 karakter hosszúnak kell lennie!',
    });
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(email);
  if (existing) {
    return res
      .status(400)
      .json({ error: 'Ez az email cím már regisztrálva van!' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)')
    .run(email, passwordHash);

  const user = { id: result.lastInsertRowid, email };
  res.status(201).json({
    message: 'Sikeres regisztráció!',
    token: createToken(user),
    user,
  });
});

router.post('/login', authLimiter, (req, res) => {
  const email = req.body.email?.trim().toLowerCase();
  const password = req.body.password;

  if (!email || !password) {
    return res
      .status(400)
      .json({ error: 'Email és jelszó megadása kötelező!' });
  }

  const user = db
    .prepare('SELECT id, email, password_hash FROM users WHERE email = ?')
    .get(email);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Hibás email cím vagy jelszó!' });
  }

  res.json({
    message: 'Sikeres belépés',
    token: createToken(user),
    user: { id: user.id, email: user.email },
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.put('/password', requireAuth, (req, res) => {
  const { oldPassword, newPassword } = req.body;

  if (!oldPassword || !newPassword) {
    return res.status(400).json({ error: 'Hiányzó adatok!' });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({
      error: 'Az új jelszónak legalább 6 karakter hosszúnak kell lennie!',
    });
  }

  const user = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({ error: 'Felhasználó nem található!' });
  }

  if (!bcrypt.compareSync(oldPassword, user.password_hash)) {
    return res.status(401).json({ error: 'A régi jelszó helytelen!' });
  }

  const newHash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    newHash,
    req.user.id
  );

  res.json({ message: 'Jelszó sikeresen módosítva!' });
});

router.delete('/me', requireAuth, (req, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  res.json({ message: 'Fiók törölve.' });
});

export default router;
