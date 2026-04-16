const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/asistencia/:beneficiarioId/:anio/:mes
// Retorna todos los registros del mes para ese beneficiario
router.get('/:beneficiarioId/:anio/:mes', (req, res) => {
  const { beneficiarioId, anio, mes } = req.params;
  const rows = db.prepare(`
    SELECT * FROM asistencia
    WHERE beneficiario_id = ? AND anio = ? AND mes = ?
    ORDER BY dia
  `).all(parseInt(beneficiarioId), parseInt(anio), parseInt(mes));
  res.json(rows);
});

// GET /api/asistencia/grupo/:tutorId/:anio/:mes
// Retorna asistencia de todos los beneficiarios de un tutor en un mes
router.get('/grupo/:tutorId/:anio/:mes', (req, res) => {
  const { tutorId, anio, mes } = req.params;
  const role = req.user.role;
  const userId = req.user.id;

  // Solo superadmin puede ver otros tutores
  if (role !== 'superadmin' && role !== 'directora' && parseInt(tutorId) !== userId) {
    return res.status(403).json({ error: 'Sin permiso' });
  }

  const beneficiarios = db.prepare(`
    SELECT id, code, first_name, last_name, gender
    FROM beneficiaries
    WHERE tutor_id = ? AND status = 'activo'
    ORDER BY code ASC
  `).all(parseInt(tutorId));

  const registros = db.prepare(`
    SELECT a.* FROM asistencia a
    JOIN beneficiaries b ON b.id = a.beneficiario_id
    WHERE b.tutor_id = ? AND a.anio = ? AND a.mes = ?
  `).all(parseInt(tutorId), parseInt(anio), parseInt(mes));

  // Construir mapa [beneficiario_id][dia] → estado
  const mapaAsistencia = {};
  for (const r of registros) {
    if (!mapaAsistencia[r.beneficiario_id]) mapaAsistencia[r.beneficiario_id] = {};
    mapaAsistencia[r.beneficiario_id][r.dia] = r.estado;
  }

  res.json({ beneficiarios, mapaAsistencia });
});

const ESTADOS_VALIDOS = ['presente', 'ausente', 'justificada', 'feriado'];

// POST /api/asistencia/marcar
// Marcar o actualizar asistencia de un beneficiario en un día
router.post('/marcar', (req, res) => {
  try {
    const { beneficiario_id, anio, mes, dia, estado, observacion } = req.body;
    if (!beneficiario_id || !anio || !mes || !dia || !estado) {
      return res.status(400).json({ error: 'Faltan campos requeridos.' });
    }
    if (!ESTADOS_VALIDOS.includes(estado)) {
      return res.status(400).json({ error: `Estado inválido. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}.` });
    }

    // Upsert
    const existing = db.prepare(`
      SELECT id FROM asistencia WHERE beneficiario_id = ? AND anio = ? AND mes = ? AND dia = ?
    `).get(beneficiario_id, anio, mes, dia);

    if (existing) {
      db.prepare(`
        UPDATE asistencia SET estado = ?, observacion = ?, registrado_por = ?
        WHERE id = ?
      `).run(estado, observacion || null, req.user.id, existing.id);
    } else {
      db.prepare(`
        INSERT INTO asistencia (beneficiario_id, anio, mes, dia, estado, observacion, registrado_por)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(beneficiario_id, anio, mes, dia, estado, observacion || null, req.user.id);
    }

    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al registrar la asistencia.' });
  }
});

// POST /api/asistencia/marcar-grupo
// Marcar asistencia de todos en un día (bulk)
// Si estado === '' → elimina el registro existente (quitar marca)
router.post('/marcar-grupo', (req, res) => {
  const { registros } = req.body; // Array de { beneficiario_id, anio, mes, dia, estado }
  if (!Array.isArray(registros) || registros.length === 0) {
    return res.status(400).json({ error: 'No hay registros.' });
  }

  let guardados = 0;
  let eliminados = 0;

  for (const r of registros) {
    const existing = db.prepare(`
      SELECT id FROM asistencia WHERE beneficiario_id = ? AND anio = ? AND mes = ? AND dia = ?
    `).get(r.beneficiario_id, r.anio, r.mes, r.dia);

    if (!r.estado) {
      // Quitar marca: eliminar el registro si existe
      if (existing) {
        db.prepare('DELETE FROM asistencia WHERE id = ?').run(existing.id);
        eliminados++;
      }
    } else if (existing) {
      db.prepare('UPDATE asistencia SET estado = ?, registrado_por = ? WHERE id = ?')
        .run(r.estado, req.user.id, existing.id);
      guardados++;
    } else {
      db.prepare(`
        INSERT INTO asistencia (beneficiario_id, anio, mes, dia, estado, registrado_por)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(r.beneficiario_id, r.anio, r.mes, r.dia, r.estado, req.user.id);
      guardados++;
    }
  }

  res.json({ ok: true, guardados, eliminados });
});

// GET /api/asistencia/resumen/:tutorId/:anio/:mes
// Resumen de asistencia: cuántos presentes/ausentes por día
router.get('/resumen/:tutorId/:anio/:mes', (req, res) => {
  const { tutorId, anio, mes } = req.params;
  const resumen = db.prepare(`
    SELECT a.dia, a.estado, COUNT(*) as total
    FROM asistencia a
    JOIN beneficiaries b ON b.id = a.beneficiario_id
    WHERE b.tutor_id = ? AND a.anio = ? AND a.mes = ?
    GROUP BY a.dia, a.estado
    ORDER BY a.dia
  `).all(parseInt(tutorId), parseInt(anio), parseInt(mes));
  res.json(resumen);
});

module.exports = router;
