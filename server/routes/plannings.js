const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

// GET /api/plannings?beneficiary_id=&tutor_id=&month=&year=
router.get('/', authMiddleware, (req, res) => {
  const { beneficiary_id, tutor_id, month, year } = req.query;
  let query = `
    SELECT p.*, u.name as tutor_name,
           b.first_name || ' ' || b.last_name as beneficiary_name
    FROM plannings p
    LEFT JOIN users u ON p.tutor_id = u.id
    LEFT JOIN beneficiaries b ON p.beneficiary_id = b.id
    WHERE 1=1
  `;
  const params = [];

  if (beneficiary_id) { query += ' AND p.beneficiary_id = ?'; params.push(beneficiary_id); }
  if (tutor_id) { query += ' AND p.tutor_id = ?'; params.push(tutor_id); }
  if (month) { query += ' AND p.month = ?'; params.push(month); }
  if (year) { query += ' AND p.year = ?'; params.push(year); }

  // Los tutores solo ven sus propias planificaciones
  if (req.user.role === 'tutor') {
    query += ' AND p.tutor_id = ?';
    params.push(req.user.id);
  }

  query += ' ORDER BY p.year DESC, p.month DESC, p.created_at DESC';
  const rows = db.prepare(query).all(...params);

  // Parsear JSON de materiales
  const result = rows.map(r => ({
    ...r,
    materials: (() => { try { return JSON.parse(r.materials_json); } catch { return []; } })(),
  }));
  res.json(result);
});

// GET /api/plannings/:id
router.get('/:id', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM plannings WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Planificación no encontrada.' });
  res.json({ ...row, materials: JSON.parse(row.materials_json || '[]') });
});

// POST /api/plannings
router.post('/', authMiddleware, (req, res) => {
  try {
    const { beneficiary_id, month, year, week, theme, objective, activities, materials, observations, status } = req.body;

    if (!month || !year) {
      return res.status(400).json({ error: 'Mes y año son requeridos.' });
    }

    const m = parseInt(month);
    const y = parseInt(year);

    if (isNaN(m) || m < 1 || m > 12) {
      return res.status(400).json({ error: 'Mes inválido (debe ser entre 1 y 12).' });
    }
    if (isNaN(y) || y < 2020 || y > 2040) {
      return res.status(400).json({ error: 'Año inválido.' });
    }

    const tutor_id = req.user.role === 'tutor' ? req.user.id : req.body.tutor_id;

    const result = db.prepare(`
      INSERT INTO plannings (tutor_id, beneficiary_id, month, year, week, theme, objective, activities, materials_json, observations, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(tutor_id, beneficiary_id || null, m, y, week || null, theme || null,
           objective || null, activities || null, JSON.stringify(materials || []),
           observations || null, status || 'borrador');

    res.status(201).json({ id: result.lastInsertRowid, message: 'Planificación guardada.' });
  } catch (e) {
    res.status(500).json({ error: 'Error al guardar la planificación.' });
  }
});

// PUT /api/plannings/:id
router.put('/:id', authMiddleware, (req, res) => {
  const { week, theme, objective, activities, materials, observations, status } = req.body;

  db.prepare(`
    UPDATE plannings SET week=?, theme=?, objective=?, activities=?, materials_json=?, observations=?, status=?
    WHERE id = ?
  `).run(week || null, theme || null, objective || null, activities || null,
         JSON.stringify(materials || []), observations || null, status || 'borrador', req.params.id);

  res.json({ message: 'Planificación actualizada.' });
});

// DELETE /api/plannings/:id
router.delete('/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM plannings WHERE id = ?').run(req.params.id);
  res.json({ message: 'Planificación eliminada.' });
});

module.exports = router;
