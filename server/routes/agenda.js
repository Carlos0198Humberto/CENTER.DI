const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);
const ADMIN = requireRole('superadmin', 'directora');

// ── INTERVENCIONES ────────────────────────────────────────────────────────────

// GET /api/agenda/intervenciones?anio=2026
router.get('/intervenciones', (req, res) => {
  const { anio } = req.query;
  let sql = 'SELECT * FROM agenda_intervenciones';
  const params = [];
  if (anio) { sql += ' WHERE anio = ?'; params.push(parseInt(anio)); }
  sql += ' ORDER BY anio ASC, orden ASC';
  res.json(db.prepare(sql).all(...params));
});

// POST /api/agenda/intervenciones
router.post('/intervenciones', ADMIN, (req, res) => {
  const { anio, eje, intervencion, dias_sugeridos, notas, orden } = req.body;
  if (!anio || !eje) return res.status(400).json({ error: 'Año y eje son requeridos.' });
  const r = db.prepare(`
    INSERT INTO agenda_intervenciones (anio, eje, intervencion, dias_sugeridos, notas, orden)
    VALUES (?,?,?,?,?,?)
  `).run(parseInt(anio), eje, intervencion || '', dias_sugeridos || null, notas || null, orden || 0);
  res.json(db.prepare('SELECT * FROM agenda_intervenciones WHERE id=?').get(r.lastInsertRowid));
});

// PUT /api/agenda/intervenciones/:id
router.put('/intervenciones/:id', ADMIN, (req, res) => {
  const { eje, intervencion, dias_sugeridos, notas, orden } = req.body;
  db.prepare(`
    UPDATE agenda_intervenciones SET eje=?, intervencion=?, dias_sugeridos=?, notas=?, orden=? WHERE id=?
  `).run(eje, intervencion, dias_sugeridos || null, notas || null, orden || 0, parseInt(req.params.id));
  res.json({ ok: true });
});

// DELETE /api/agenda/intervenciones/:id
router.delete('/intervenciones/:id', ADMIN, (req, res) => {
  db.prepare('DELETE FROM agenda_intervenciones WHERE id=?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

// ── TAREAS ────────────────────────────────────────────────────────────────────

// GET /api/agenda/tareas?semana=2026-W15
router.get('/tareas', (req, res) => {
  const { semana } = req.query;
  let sql = 'SELECT * FROM agenda_tareas';
  const params = [];
  if (semana) { sql += ' WHERE semana_iso = ?'; params.push(semana); }
  sql += ' ORDER BY dia_semana ASC, hora_inicio ASC';
  res.json(db.prepare(sql).all(...params));
});

// POST /api/agenda/tareas
router.post('/tareas', (req, res) => {
  const { titulo, descripcion, dia_semana, hora_inicio, hora_fin, categoria, semana_iso } = req.body;
  if (!titulo) return res.status(400).json({ error: 'El título es requerido.' });
  const r = db.prepare(`
    INSERT INTO agenda_tareas (titulo, descripcion, dia_semana, hora_inicio, hora_fin, categoria, semana_iso)
    VALUES (?,?,?,?,?,?,?)
  `).run(titulo, descripcion || null, dia_semana || null, hora_inicio || null, hora_fin || null,
    categoria || 'tarea', semana_iso || null);
  res.json(db.prepare('SELECT * FROM agenda_tareas WHERE id=?').get(r.lastInsertRowid));
});

// PUT /api/agenda/tareas/:id/toggle
router.put('/tareas/:id/toggle', (req, res) => {
  const row = db.prepare('SELECT completada FROM agenda_tareas WHERE id=?').get(parseInt(req.params.id));
  if (!row) return res.status(404).json({ error: 'Tarea no encontrada.' });
  db.prepare('UPDATE agenda_tareas SET completada=? WHERE id=?').run(row.completada ? 0 : 1, parseInt(req.params.id));
  res.json({ ok: true });
});

// PUT /api/agenda/tareas/:id
router.put('/tareas/:id', (req, res) => {
  const { titulo, descripcion, dia_semana, hora_inicio, hora_fin, categoria } = req.body;
  db.prepare(`
    UPDATE agenda_tareas SET titulo=?, descripcion=?, dia_semana=?, hora_inicio=?, hora_fin=?, categoria=? WHERE id=?
  `).run(titulo, descripcion || null, dia_semana || null, hora_inicio || null, hora_fin || null,
    categoria || 'tarea', parseInt(req.params.id));
  res.json({ ok: true });
});

// DELETE /api/agenda/tareas/:id
router.delete('/tareas/:id', (req, res) => {
  db.prepare('DELETE FROM agenda_tareas WHERE id=?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

module.exports = router;
