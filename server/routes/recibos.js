const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.use(authMiddleware);

const ROLES_FINANCIERO = ['superadmin', 'directora', 'patrocinio'];

// GET /api/recibos?tipo=egreso|voucher — cualquier usuario autenticado puede ver
router.get('/', (req, res) => {
  try {
    const { tipo } = req.query;
    let sql = `SELECT r.*, u.name as registrado_nombre FROM recibos r LEFT JOIN users u ON u.id = r.registrado_por WHERE 1=1`;
    const params = [];
    if (tipo) { sql += ' AND r.tipo = ?'; params.push(tipo); }
    sql += ' ORDER BY r.created_at DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener recibos.' });
  }
});

// GET /api/recibos/:id
router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM recibos WHERE id = ?').get(parseInt(req.params.id));
    if (!row) return res.status(404).json({ error: 'Recibo no encontrado.' });
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener el recibo.' });
  }
});

// POST /api/recibos — requiere rol financiero + campos obligatorios
router.post('/', requireRole(...ROLES_FINANCIERO), (req, res) => {
  try {
    const { tipo, numero_recibo, monto, concepto, nombre_recibido, dui, telefono, direccion, fecha, observaciones } = req.body;

    // Validaciones de campos requeridos
    if (!monto || isNaN(parseFloat(monto)) || parseFloat(monto) <= 0) {
      return res.status(400).json({ error: 'El monto es requerido y debe ser mayor a cero.' });
    }
    if (!concepto || !concepto.trim()) {
      return res.status(400).json({ error: 'El concepto es requerido.' });
    }
    if (!nombre_recibido || !nombre_recibido.trim()) {
      return res.status(400).json({ error: 'El nombre del receptor es requerido.' });
    }
    if (!fecha) {
      return res.status(400).json({ error: 'La fecha es requerida.' });
    }

    const result = db.prepare(`
      INSERT INTO recibos (tipo, numero_recibo, monto, concepto, nombre_recibido, dui, telefono, direccion, fecha, observaciones, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      tipo || 'egreso',
      numero_recibo || null,
      monto,
      concepto.trim(),
      nombre_recibido.trim(),
      dui || null,
      telefono || null,
      direccion || null,
      fecha,
      observaciones || null,
      req.user.id,
    );
    res.json({ id: result.lastInsertRowid });
  } catch (e) {
    res.status(500).json({ error: 'Error al crear el recibo.' });
  }
});

// PUT /api/recibos/:id — requiere rol financiero
router.put('/:id', requireRole(...ROLES_FINANCIERO), (req, res) => {
  try {
    const { numero_recibo, monto, concepto, nombre_recibido, dui, telefono, direccion, fecha, observaciones } = req.body;

    if (monto !== undefined && (isNaN(parseFloat(monto)) || parseFloat(monto) <= 0)) {
      return res.status(400).json({ error: 'El monto debe ser mayor a cero.' });
    }

    db.prepare(`
      UPDATE recibos SET numero_recibo=?, monto=?, concepto=?, nombre_recibido=?,
      dui=?, telefono=?, direccion=?, fecha=?, observaciones=? WHERE id=?
    `).run(
      numero_recibo || null,
      monto || null,
      concepto || null,
      nombre_recibido || null,
      dui || null,
      telefono || null,
      direccion || null,
      fecha || null,
      observaciones || null,
      parseInt(req.params.id),
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al actualizar el recibo.' });
  }
});

// POST /api/recibos/:id/dui-frente — requiere rol financiero
router.post('/:id/dui-frente', requireRole(...ROLES_FINANCIERO), (req, res, next) => {
  upload.single('foto')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Se requiere imagen.' });
    const filePath = `/archivos/fotos_beneficiarios/${req.file.filename}`;
    db.prepare('UPDATE recibos SET dui_frente_path = ? WHERE id = ?').run(filePath, parseInt(req.params.id));
    res.json({ dui_frente_path: filePath });
  } catch (e) {
    res.status(500).json({ error: 'Error al guardar la imagen.' });
  }
});

// POST /api/recibos/:id/dui-reverso — requiere rol financiero
router.post('/:id/dui-reverso', requireRole(...ROLES_FINANCIERO), (req, res, next) => {
  upload.single('foto')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Se requiere imagen.' });
    const filePath = `/archivos/fotos_beneficiarios/${req.file.filename}`;
    db.prepare('UPDATE recibos SET dui_reverso_path = ? WHERE id = ?').run(filePath, parseInt(req.params.id));
    res.json({ dui_reverso_path: filePath });
  } catch (e) {
    res.status(500).json({ error: 'Error al guardar la imagen.' });
  }
});

// DELETE /api/recibos/:id — requiere rol financiero
router.delete('/:id', requireRole(...ROLES_FINANCIERO), (req, res) => {
  try {
    db.prepare('DELETE FROM recibos WHERE id = ?').run(parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar el recibo.' });
  }
});

module.exports = router;
