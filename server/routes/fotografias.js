const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

const ROLES_ADMIN = ['superadmin', 'directora'];
const upload = require('../middleware/upload');

router.use(authMiddleware);

// ─── IMPORTANT: rutas estáticas ANTES de :parametro ─────────────────────────

// GET /api/fotografias/modulo/todas
router.get('/modulo/todas', (req, res) => {
  const { tipo, desde, hasta, tutor_id } = req.query;
  let sql = `
    SELECT f.*, b.code as beneficiario_code,
           b.first_name || ' ' || b.last_name as beneficiario_nombre,
           b.tutor_id,
           u.name as tutor_nombre
    FROM fotografias f
    JOIN beneficiaries b ON b.id = f.beneficiario_id
    LEFT JOIN users u ON u.id = b.tutor_id
    WHERE 1=1
  `;
  const params = [];

  if (tipo) { sql += ' AND f.tipo = ?'; params.push(tipo); }
  if (desde) { sql += ' AND f.fecha >= ?'; params.push(desde); }
  if (hasta) { sql += ' AND f.fecha <= ?'; params.push(hasta); }

  // Admin/directora/patrocinio pueden filtrar por tutor; tutores solo ven los suyos
  const role = req.user.role;
  if (role === 'tutor') {
    sql += ' AND b.tutor_id = ?';
    params.push(req.user.id);
  } else if (tutor_id) {
    sql += ' AND b.tutor_id = ?';
    params.push(parseInt(tutor_id));
  }

  sql += ' ORDER BY f.fecha DESC, f.created_at DESC LIMIT 300';
  const rows = db.prepare(sql).all(...params);
  res.json(rows);
});

// GET /api/fotografias/:beneficiarioId
router.get('/:beneficiarioId', (req, res) => {
  const rows = db.prepare(`
    SELECT f.*, u.name as registrado_nombre,
           b.code as beneficiario_code,
           b.first_name || ' ' || b.last_name as beneficiario_nombre
    FROM fotografias f
    JOIN beneficiaries b ON b.id = f.beneficiario_id
    LEFT JOIN users u ON u.id = f.registrado_por
    WHERE f.beneficiario_id = ?
    ORDER BY f.fecha DESC
  `).all(parseInt(req.params.beneficiarioId));
  res.json(rows);
});

// POST /api/fotografias/:beneficiarioId
router.post('/:beneficiarioId', (req, res, next) => {
  upload.single('foto')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Error al procesar el archivo.' });
    next();
  });
}, (req, res) => {
  try {
    const id = parseInt(req.params.beneficiarioId);
    if (!req.file) return res.status(400).json({ error: 'Se requiere una fotografía.' });

    const { fecha, tipo, observaciones, nota } = req.body;
    if (!fecha) return res.status(400).json({ error: 'La fecha es requerida.' });

    const foto_path = `/archivos/fotos_beneficiarios/${req.file.filename}`;

    const result = db.prepare(`
      INSERT INTO fotografias (beneficiario_id, foto_path, fecha, tipo, observaciones, nota, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      foto_path,
      fecha,
      tipo || 'actualizacion',
      observaciones || null,
      nota || null,
      req.user.id
    );

    res.json({ id: result.lastInsertRowid, foto_path });
  } catch (err) {
    console.error('Error guardando fotografía:', err);
    res.status(500).json({ error: err.message || 'Error al guardar la fotografía en la base de datos.' });
  }
});

// DELETE /api/fotografias/:id
router.delete('/:id', (req, res) => {
  try {
    const foto = db.prepare('SELECT foto_path, registrado_por FROM fotografias WHERE id = ?').get(parseInt(req.params.id));
    if (!foto) return res.status(404).json({ error: 'Foto no encontrada.' });

    if (!ROLES_ADMIN.includes(req.user.role) && foto.registrado_por !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para eliminar esta fotografía.' });
    }

    db.prepare('DELETE FROM fotografias WHERE id = ?').run(parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar la fotografía.' });
  }
});

module.exports = router;
