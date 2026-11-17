import jwt from 'jsonwebtoken';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Bejelentkezés szükséges!' });
  }

  try {
    const token = header.split(' ')[1];
    const data = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: data.id, email: data.email };
    next();
  } catch (err) {
    return res
      .status(401)
      .json({ error: 'Lejárt vagy érvénytelen bejelentkezés!' });
  }
}
