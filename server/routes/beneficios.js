const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

const TIPOS_VALIDOS = ['regalo_regular', 'regalo_extraordinario', 'medicina', 'utiles_escolares', 'ayuda_especial', 'otro'];
const ROLES_ADMIN = ['superadmin', 'directora'];

// GET /api/beneficios/:beneficiarioId
router.get('/:beneficiarioId', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT b.*, u.name as registrado_nombre
      FROM beneficios b
      LEFT JOIN users u ON u.id = b.registrado_por
      WHERE b.beneficiario_id = ?
      ORDER BY b.fecha DESC
    `).all(parseInt(req.params.beneficiarioId));
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener beneficios.' });
  }
});

// POST /api/beneficios/:beneficiarioId
router.post('/:beneficiarioId', (req, res) => {
  try {
    const id = parseInt(req.params.beneficiarioId);
    const { tipo, fecha, descripcion, monto, observaciones } = req.body;

    if (!tipo || !fecha) return res.status(400).json({ error: 'Tipo y fecha son requeridos.' });
    if (!TIPOS_VALIDOS.includes(tipo)) return res.status(400).json({ error: 'Tipo inválido.' });

    // Tutores solo pueden registrar beneficios de sus propios beneficiarios
    if (req.user.role === 'tutor') {
      const ben = db.prepare('SELECT tutor_id FROM beneficiaries WHERE id = ?').get(id);
      if (!ben || ben.tutor_id !== req.user.id) {
        return res.status(403).json({ error: 'Solo podés registrar beneficios de tus propios beneficiarios.' });
      }
    }

    const result = db.prepare(`
      INSERT INTO beneficios (beneficiario_id, tipo, fecha, descripcion, monto, observaciones, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, tipo, fecha, descripcion || null, monto || null, observaciones || null, req.user.id);

    res.json({ id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: 'Error al registrar el beneficio.' });
  }
});

// PUT /api/beneficios/:id
router.put('/:id', (req, res) => {
  try {
    const { tipo, fecha, descripcion, monto, observaciones } = req.body;
    const registro = db.prepare('SELECT registrado_por FROM beneficios WHERE id = ?').get(parseInt(req.params.id));
    if (!registro) return res.status(404).json({ error: 'Beneficio no encontrado.' });

    // Solo quien lo registró o un admin/directora puede editarlo
    if (!ROLES_ADMIN.includes(req.user.role) && registro.registrado_por !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para editar este beneficio.' });
    }

    db.prepare(`
      UPDATE beneficios SET tipo = ?, fecha = ?, descripcion = ?, monto = ?, observaciones = ?
      WHERE id = ?
    `).run(tipo, fecha, descripcion || null, monto || null, observaciones || null, parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al actualizar el beneficio.' });
  }
});

// DELETE /api/beneficios/:id
router.delete('/:id', (req, res) => {
  try {
    const registro = db.prepare('SELECT registrado_por FROM beneficios WHERE id = ?').get(parseInt(req.params.id));
    if (!registro) return res.status(404).json({ error: 'Beneficio no encontrado.' });

    // Solo quien lo registró o un admin/directora puede eliminarlo
    if (!ROLES_ADMIN.includes(req.user.role) && registro.registrado_por !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para eliminar este beneficio.' });
    }

    db.prepare('DELETE FROM beneficios WHERE id = ?').run(parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar el beneficio.' });
  }
});

// GET /api/beneficios/resumen/:tutorId/:anio
router.get('/resumen/:tutorId/:anio', (req, res) => {
  try {
    const { tutorId, anio } = req.params;
    const rows = db.prepare(`
      SELECT bf.tipo, COUNT(*) as total,
             be.first_name || ' ' || be.last_name as beneficiario,
             be.code, be.id as beneficiario_id
      FROM beneficios bf
      JOIN beneficiaries be ON be.id = bf.beneficiario_id
      WHERE be.tutor_id = ? AND strftime('%Y', bf.fecha) = ?
      GROUP BY bf.tipo, bf.beneficiario_id
      ORDER BY be.last_name, bf.tipo
    `).all(parseInt(tutorId), anio);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener el resumen.' });
  }
});

// GET /api/beneficios/pendientes/sin-regalo
router.get('/pendientes/sin-regalo', (req, res) => {
  try {
    const hace3Meses = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString().split('T')[0];
    const rows = db.prepare(`
      SELECT b.id, b.code, b.first_name, b.last_name, b.tutor_id,
             MAX(bf.fecha) as ultimo_regalo
      FROM beneficiaries b
      LEFT JOIN beneficios bf ON bf.beneficiario_id = b.id AND bf.tipo = 'regalo_regular'
      WHERE b.status = 'activo'
      GROUP BY b.id
      HAVING ultimo_regalo IS NULL OR ultimo_regalo < ?
      ORDER BY ultimo_regalo ASC
      LIMIT 100
    `).all(hace3Meses);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener beneficiarios sin regalo.' });
  }
});

module.exports = router;
