const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/horario — devuelve todos los bloques del horario semanal
router.get('/', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM horario_semanal ORDER BY dia_semana, hora_inicio
    `).all();
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener horario' });
  }
});

// GET /api/horario/hoy — devuelve bloques del día actual
router.get('/hoy', (req, res) => {
  try {
    const dow = new Date().getDay(); // 0=Dom,1=Lun,...,6=Sab
    const rows = db.prepare(`
      SELECT * FROM horario_semanal WHERE dia_semana = ? ORDER BY hora_inicio
    `).all(dow);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener horario de hoy' });
  }
});

// POST /api/horario — crear bloque (admin/directora)
router.post('/', requireRole('superadmin', 'directora'), (req, res) => {
  try {
    const {
      dia_semana, hora_inicio, hora_fin,
      tutor_nombre, tutores_nombres, titulo, grupo, tipo, color
    } = req.body;

    const tutorVal = tutor_nombre || tutores_nombres;
    if (dia_semana === undefined || !hora_inicio || !hora_fin || !tutorVal || !titulo) {
      return res.status(400).json({ error: 'Faltan campos requeridos' });
    }

    const result = db.prepare(`
      INSERT INTO horario_semanal
        (dia_semana, hora_inicio, hora_fin, tutores_nombres, titulo, grupo, tipo, color)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      dia_semana, hora_inicio, hora_fin,
      tutorVal, titulo,
      grupo || '', tipo || 'Clase presencial', color || 'blue'
    );

    const row = db.prepare('SELECT * FROM horario_semanal WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al crear bloque' });
  }
});

// PUT /api/horario/:id — editar bloque
router.put('/:id', requireRole('superadmin', 'directora'), (req, res) => {
  try {
    const { id } = req.params;
    const {
      dia_semana, hora_inicio, hora_fin,
      tutor_nombre, tutores_nombres, titulo, grupo, tipo, color
    } = req.body;

    const existing = db.prepare('SELECT id FROM horario_semanal WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Bloque no encontrado' });

    const tutorVal = tutor_nombre || tutores_nombres || null;

    db.prepare(`
      UPDATE horario_semanal SET
        dia_semana = COALESCE(?, dia_semana),
        hora_inicio = COALESCE(?, hora_inicio),
        hora_fin = COALESCE(?, hora_fin),
        tutores_nombres = COALESCE(?, tutores_nombres),
        titulo = COALESCE(?, titulo),
        grupo = COALESCE(?, grupo),
        tipo = COALESCE(?, tipo),
        color = COALESCE(?, color)
      WHERE id = ?
    `).run(
      dia_semana ?? null, hora_inicio ?? null, hora_fin ?? null,
      tutorVal, titulo ?? null, grupo ?? null,
      tipo ?? null, color ?? null, id
    );

    const row = db.prepare('SELECT * FROM horario_semanal WHERE id = ?').get(id);
    res.json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al actualizar bloque' });
  }
});

// DELETE /api/horario/:id — eliminar bloque
router.delete('/:id', requireRole('superadmin', 'directora'), (req, res) => {
  try {
    const { id } = req.params;
    const existing = db.prepare('SELECT id FROM horario_semanal WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Bloque no encontrado' });

    db.prepare('DELETE FROM horario_semanal WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al eliminar bloque' });
  }
});

module.exports = router;
