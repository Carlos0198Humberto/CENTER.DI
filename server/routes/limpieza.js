const express = require('express');
const router  = express.Router();
const db      = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const ADMIN = ['superadmin','directora','patrocinio'];

// GET /api/limpieza  — todas las asignaciones (con datos de usuario)
router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT la.*, u.name, u.role, u.photo_path
      FROM limpieza_asignaciones la
      JOIN users u ON u.id = la.user_id
      WHERE la.activo = 1
      ORDER BY la.dia_semana, u.name
    `).all();
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/limpieza/mi-dia  — día asignado al usuario autenticado
router.get('/mi-dia', (req, res) => {
  try {
    const row = db.prepare(`
      SELECT la.*, u.name
      FROM limpieza_asignaciones la
      JOIN users u ON u.id = la.user_id
      WHERE la.user_id = ? AND la.activo = 1
    `).get(req.user.id);
    res.json(row || null);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// GET /api/limpieza/usuarios-sin-asignar  — usuarios sin día de limpieza
router.get('/usuarios-sin-asignar', requireRole(...ADMIN), (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT u.id, u.name, u.role
      FROM users u
      WHERE u.status = 'activo'
        AND u.role NOT IN ('psicologa','nutricionista')
        AND u.id NOT IN (SELECT user_id FROM limpieza_asignaciones WHERE activo = 1)
      ORDER BY u.name
    `).all();
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/limpieza  — asignar día a usuario (admin)
router.post('/', requireRole(...ADMIN), (req, res) => {
  try {
    const { user_id, dia_semana, notas } = req.body;
    if (user_id === undefined || dia_semana === undefined)
      return res.status(400).json({ error: 'user_id y dia_semana requeridos' });

    // Upsert
    const existe = db.prepare('SELECT id FROM limpieza_asignaciones WHERE user_id = ?').get(user_id);
    if (existe) {
      db.prepare(`
        UPDATE limpieza_asignaciones
        SET dia_semana = ?, notas = ?, activo = 1, asignado_por = ?
        WHERE user_id = ?
      `).run(Number(dia_semana), notas || null, req.user.id, user_id);
    } else {
      db.prepare(`
        INSERT INTO limpieza_asignaciones (user_id, dia_semana, notas, asignado_por)
        VALUES (?, ?, ?, ?)
      `).run(user_id, Number(dia_semana), notas || null, req.user.id);
    }

    const row = db.prepare(`
      SELECT la.*, u.name, u.role
      FROM limpieza_asignaciones la
      JOIN users u ON u.id = la.user_id
      WHERE la.user_id = ?
    `).get(user_id);
    res.status(201).json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PUT /api/limpieza/:id  — actualizar asignación
router.put('/:id', requireRole(...ADMIN), (req, res) => {
  try {
    const { dia_semana, notas, activo } = req.body;
    db.prepare(`
      UPDATE limpieza_asignaciones
      SET dia_semana  = COALESCE(?, dia_semana),
          notas       = COALESCE(?, notas),
          activo      = COALESCE(?, activo),
          asignado_por= ?
      WHERE id = ?
    `).run(dia_semana ?? null, notas ?? null, activo ?? null, req.user.id, req.params.id);
    const row = db.prepare(`
      SELECT la.*, u.name, u.role
      FROM limpieza_asignaciones la JOIN users u ON u.id = la.user_id
      WHERE la.id = ?
    `).get(req.params.id);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/limpieza/:id  — quitar asignación
router.delete('/:id', requireRole(...ADMIN), (req, res) => {
  try {
    db.prepare('DELETE FROM limpieza_asignaciones WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/limpieza/marcar-completado  — el usuario confirma que hizo la limpieza
router.post('/marcar-completado', (req, res) => {
  try {
    const { observacion } = req.body;
    const hoy = new Date().toISOString().split('T')[0];
    const ya = db.prepare(
      "SELECT id FROM limpieza_registro WHERE user_id = ? AND fecha = ?"
    ).get(req.user.id, hoy);
    if (ya) {
      db.prepare('UPDATE limpieza_registro SET completado = 1, observacion = ? WHERE id = ?')
        .run(observacion || null, ya.id);
    } else {
      db.prepare(`
        INSERT INTO limpieza_registro (user_id, fecha, completado, observacion)
        VALUES (?, ?, 1, ?)
      `).run(req.user.id, hoy, observacion || null);
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
