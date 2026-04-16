const express = require('express');
const router  = express.Router();
const db      = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/tarjetas-regalo?mes=N&anio=N&tipo=regular|extraordinario
router.get('/', (req, res) => {
  try {
    const { mes, anio, tipo } = req.query;
    let sql = `
      SELECT t.*,
             b.first_name || ' ' || b.last_name AS ben_nombre,
             b.code AS ben_code,
             b.photo_path AS ben_foto,
             u.name AS generado_por_nombre
      FROM tarjetas_regalo t
      JOIN beneficiaries b ON b.id = t.beneficiario_id
      LEFT JOIN users u ON u.id = t.generado_por
      WHERE 1=1
    `;
    const params = [];
    if (mes)  { sql += ' AND t.mes = ?';  params.push(Number(mes));  }
    if (anio) { sql += ' AND t.anio = ?'; params.push(Number(anio)); }
    if (tipo) { sql += ' AND t.tipo = ?'; params.push(tipo); }
    sql += ' ORDER BY t.created_at DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/tarjetas-regalo
router.post('/', requireRole('superadmin','directora','patrocinio','tutor'), (req, res) => {
  try {
    const { beneficiario_id, tipo, monto, dia_presentacion, mes, anio } = req.body;
    if (!beneficiario_id || !tipo || !monto || !mes || !anio)
      return res.status(400).json({ error: 'Faltan campos obligatorios' });

    const result = db.prepare(`
      INSERT INTO tarjetas_regalo (beneficiario_id, tipo, monto, dia_presentacion, mes, anio, generado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(beneficiario_id, tipo, monto, dia_presentacion || null, Number(mes), Number(anio), req.user.id);

    const row = db.prepare(`
      SELECT t.*,
             b.first_name || ' ' || b.last_name AS ben_nombre,
             b.code AS ben_code, b.photo_path AS ben_foto,
             u.name AS generado_por_nombre
      FROM tarjetas_regalo t
      JOIN beneficiaries b ON b.id = t.beneficiario_id
      LEFT JOIN users u ON u.id = t.generado_por
      WHERE t.id = ?
    `).get(result.lastInsertRowid);
    res.status(201).json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/tarjetas-regalo/:id
router.delete('/:id', requireRole('superadmin','directora','patrocinio'), (req, res) => {
  try {
    db.prepare('DELETE FROM tarjetas_regalo WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
