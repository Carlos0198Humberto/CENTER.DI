const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { authMiddleware, JWT_SECRET } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son requeridos.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ? AND status = ?').get(username, 'activo');
  if (!user) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
  }

  const token = jwt.sign(
    {
      id: user.id, name: user.name, username: user.username,
      role: user.role, photo_path: user.photo_path,
      clases_virtuales_activo: user.clases_virtuales_activo || 0,
    },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  // Log de actividad
  db.prepare("INSERT INTO activity_log (user_id, action, module) VALUES (?, ?, ?)").run(user.id, 'login', 'auth');

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      role: user.role,
      photo_path: user.photo_path,
      email: user.email,
      clases_virtuales_activo: user.clases_virtuales_activo || 0,
    },
  });
});

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, name, email, username, role, photo_path, phone, dui, entry_date, status FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json(user);
});

// POST /api/auth/change-password
router.post('/change-password', authMiddleware, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ error: 'Todos los campos son requeridos.' });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password_hash)) {
    return res.status(400).json({ error: 'Contraseña actual incorrecta.' });
  }

  const newHash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ?, password_plain = ? WHERE id = ?').run(newHash, new_password, req.user.id);
  res.json({ message: 'Contraseña actualizada correctamente.' });
});

module.exports = router;
