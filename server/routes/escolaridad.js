const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

const ROLES_ADMIN = ['superadmin', 'directora'];
const TURNOS_VALIDOS = ['manana', 'tarde', 'completo', 'ninguno'];

// GET /api/escolaridad/:beneficiarioId
router.get('/:beneficiarioId', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT e.*, u.name as registrado_nombre
      FROM escolaridad e
      LEFT JOIN users u ON u.id = e.registrado_por
      WHERE e.beneficiario_id = ?
      ORDER BY e.periodo DESC
    `).all(parseInt(req.params.beneficiarioId));
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener datos de escolaridad.' });
  }
});

// POST /api/escolaridad/:beneficiarioId
router.post('/:beneficiarioId', (req, res) => {
  try {
    const id = parseInt(req.params.beneficiarioId);
    const { periodo, escuela, grado, turno, observaciones } = req.body;
    if (!periodo) return res.status(400).json({ error: 'El período es requerido.' });
    if (turno && !TURNOS_VALIDOS.includes(turno)) {
      return res.status(400).json({ error: `Turno inválido. Valores permitidos: ${TURNOS_VALIDOS.join(', ')}.` });
    }

    // Tutores solo pueden registrar escolaridad de sus propios beneficiarios
    if (req.user.role === 'tutor') {
      const ben = db.prepare('SELECT tutor_id FROM beneficiaries WHERE id = ?').get(id);
      if (!ben || ben.tutor_id !== req.user.id) {
        return res.status(403).json({ error: 'Solo podés registrar escolaridad de tus propios beneficiarios.' });
      }
    }

    const result = db.prepare(`
      INSERT INTO escolaridad (beneficiario_id, periodo, escuela, grado, turno, observaciones, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, periodo, escuela || null, grado || null, turno || null, observaciones || null, req.user.id);

    res.json({ id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: 'Error al registrar la escolaridad.' });
  }
});

// PUT /api/escolaridad/:id
router.put('/:id', (req, res) => {
  try {
    const { periodo, escuela, grado, turno, observaciones } = req.body;
    const registro = db.prepare('SELECT registrado_por FROM escolaridad WHERE id = ?').get(parseInt(req.params.id));
    if (!registro) return res.status(404).json({ error: 'Registro no encontrado.' });

    if (!ROLES_ADMIN.includes(req.user.role) && registro.registrado_por !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para editar este registro.' });
    }
    if (turno && !TURNOS_VALIDOS.includes(turno)) {
      return res.status(400).json({ error: `Turno inválido. Valores permitidos: ${TURNOS_VALIDOS.join(', ')}.` });
    }

    db.prepare(`
      UPDATE escolaridad SET periodo = ?, escuela = ?, grado = ?, turno = ?, observaciones = ?
      WHERE id = ?
    `).run(periodo, escuela || null, grado || null, turno || null, observaciones || null, parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al actualizar la escolaridad.' });
  }
});

// DELETE /api/escolaridad/:id
router.delete('/:id', (req, res) => {
  try {
    const registro = db.prepare('SELECT registrado_por FROM escolaridad WHERE id = ?').get(parseInt(req.params.id));
    if (!registro) return res.status(404).json({ error: 'Registro no encontrado.' });

    if (!ROLES_ADMIN.includes(req.user.role) && registro.registrado_por !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para eliminar este registro.' });
    }

    db.prepare('DELETE FROM escolaridad WHERE id = ?').run(parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar el registro de escolaridad.' });
  }
});

// GET /api/escolaridad/reporte/:tutorId/:periodo
router.get('/reporte/:tutorId/:periodo', (req, res) => {
  try {
    const { tutorId, periodo } = req.params;

    // Tutores solo pueden ver reportes de su propio grupo
    if (req.user.role === 'tutor' && parseInt(tutorId) !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para ver este reporte.' });
    }

    const rows = db.prepare(`
      SELECT b.id, b.code, b.first_name || ' ' || b.last_name as nombre,
             b.gender, b.birth_date,
             e.escuela, e.grado, e.turno, e.observaciones
      FROM beneficiaries b
      LEFT JOIN escolaridad e ON e.beneficiario_id = b.id AND e.periodo = ?
      WHERE b.tutor_id = ? AND b.status = 'activo'
      ORDER BY b.last_name, b.first_name
    `).all(periodo, parseInt(tutorId));
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al generar el reporte.' });
  }
});

module.exports = router;
