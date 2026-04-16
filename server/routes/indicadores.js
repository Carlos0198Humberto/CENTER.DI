const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/indicadores/:beneficiarioId
router.get('/:beneficiarioId', (req, res) => {
  const rows = db.prepare(`
    SELECT i.*, u.name as registrado_nombre
    FROM indicadores_salud i
    LEFT JOIN users u ON u.id = i.registrado_por
    WHERE i.beneficiario_id = ?
    ORDER BY i.created_at DESC
  `).all(parseInt(req.params.beneficiarioId));
  res.json(rows);
});

// POST /api/indicadores/:beneficiarioId
router.post('/:beneficiarioId', (req, res) => {
  const id = parseInt(req.params.beneficiarioId);
  const {
    periodo, fecha_chequeo_medico, grado_nutricion, fecha_desparasitacion,
    examenes_realizados, fecha_compassion, apoyo_medicinas, apoyo_nutricion,
    caso_especial, observaciones, peso_libras, talla_cm, medicamentos,
  } = req.body;

  const result = db.prepare(`
    INSERT INTO indicadores_salud
      (beneficiario_id, periodo, fecha_chequeo_medico, grado_nutricion,
       fecha_desparasitacion, examenes_realizados, fecha_compassion,
       apoyo_medicinas, apoyo_nutricion, caso_especial, observaciones,
       peso_libras, talla_cm, medicamentos, registrado_por)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id, periodo || null, fecha_chequeo_medico || null, grado_nutricion || null,
    fecha_desparasitacion || null, examenes_realizados || null, fecha_compassion || null,
    apoyo_medicinas ? 1 : 0, apoyo_nutricion ? 1 : 0, caso_especial || null,
    observaciones || null, peso_libras ? parseFloat(peso_libras) : null,
    talla_cm ? parseFloat(talla_cm) : null, medicamentos || null, req.user.id,
  );
  res.json({ id: result.lastInsertRowid });
});

// PUT /api/indicadores/registro/:id
router.put('/registro/:id', (req, res) => {
  const {
    periodo, fecha_chequeo_medico, grado_nutricion, fecha_desparasitacion,
    examenes_realizados, fecha_compassion, apoyo_medicinas, apoyo_nutricion,
    caso_especial, observaciones,
  } = req.body;

  db.prepare(`
    UPDATE indicadores_salud SET
      periodo = ?, fecha_chequeo_medico = ?, grado_nutricion = ?,
      fecha_desparasitacion = ?, examenes_realizados = ?, fecha_compassion = ?,
      apoyo_medicinas = ?, apoyo_nutricion = ?, caso_especial = ?, observaciones = ?
    WHERE id = ?
  `).run(
    periodo || null, fecha_chequeo_medico || null, grado_nutricion || null,
    fecha_desparasitacion || null, examenes_realizados || null, fecha_compassion || null,
    apoyo_medicinas ? 1 : 0, apoyo_nutricion ? 1 : 0, caso_especial || null,
    observaciones || null, parseInt(req.params.id),
  );
  res.json({ ok: true });
});

// DELETE /api/indicadores/registro/:id
router.delete('/registro/:id', (req, res) => {
  db.prepare('DELETE FROM indicadores_salud WHERE id = ?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

// GET /api/indicadores/alerta/proximos-chequeos
// Beneficiarios con chequeo médico próximo o vencido (últimos 6 meses sin chequeo)
router.get('/alerta/proximos-chequeos', (req, res) => {
  const hoy = new Date().toISOString().split('T')[0];
  const hace6Meses = new Date(Date.now() - 180 * 24 * 3600 * 1000).toISOString().split('T')[0];

  // Beneficiarios activos sin chequeo en últimos 6 meses
  const sinChequeo = db.prepare(`
    SELECT b.id, b.code, b.first_name, b.last_name, b.gender, b.tutor_id,
           MAX(i.fecha_chequeo_medico) as ultimo_chequeo
    FROM beneficiaries b
    LEFT JOIN indicadores_salud i ON i.beneficiario_id = b.id
    WHERE b.status = 'activo'
    GROUP BY b.id
    HAVING ultimo_chequeo IS NULL OR ultimo_chequeo < ?
    ORDER BY ultimo_chequeo ASC
    LIMIT 50
  `).all(hace6Meses);

  res.json(sinChequeo);
});

module.exports = router;
