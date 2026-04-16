const express  = require('express');
const router   = express.Router();
const db       = require('../database');
const bcrypt   = require('bcryptjs');
const { authMiddleware, requireRole } = require('../middleware/auth');

// Solo superadmin puede acceder a este módulo
router.use(authMiddleware, requireRole('superadmin'));

// GET /api/credenciales
// Retorna lista de usuarios con sus credenciales de acceso (solo superadmin).
router.get('/', (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, name, username, email, role, status, password_plain,
             photo_path, phone, entry_date
      FROM users
      WHERE status = 'activo'
      ORDER BY
        CASE role
          WHEN 'superadmin'    THEN 1
          WHEN 'directora'     THEN 2
          WHEN 'patrocinio'    THEN 3
          WHEN 'tutor'         THEN 4
          WHEN 'cocinera'      THEN 5
          WHEN 'psicologa'     THEN 6
          WHEN 'nutricionista' THEN 7
          ELSE 8
        END,
        name ASC
    `).all();
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
