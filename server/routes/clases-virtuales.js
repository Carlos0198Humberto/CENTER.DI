const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const multer = require('multer');
const { basePath } = require('../middleware/upload');

router.use(authMiddleware);

// ── Storage evidencias ────────────────────────────────────────────────────────
const evidStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(basePath, 'clases_evidencias');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `evidencia-${Date.now()}${ext}`);
  },
});
const uploadEvidencia = multer({
  storage: evidStorage,
  fileFilter: (_, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Solo imágenes.'));
  },
  limits: { fileSize: 20 * 1024 * 1024 },
}).single('evidencia');

// ── GET /api/clases — listar ──────────────────────────────────────────────────
router.get('/', (req, res) => {
  const role = req.user.role;
  let sql = `
    SELECT cv.*,
      ut.name as tutor_nombre,
      uc.name as co_tutor_nombre
    FROM clases_virtuales cv
    LEFT JOIN users ut ON ut.id = cv.tutor_id
    LEFT JOIN users uc ON uc.id = cv.co_tutor_id
    WHERE 1=1
  `;
  const params = [];
  // Tutors see only their own (as main or co-tutor)
  if (role === 'tutor') {
    sql += ' AND (cv.tutor_id = ? OR cv.co_tutor_id = ?)';
    params.push(req.user.id, req.user.id);
  }
  sql += ' ORDER BY cv.fecha DESC, cv.hora DESC';
  const rows = db.prepare(sql).all(...params);
  // Add evidencias count
  const result = rows.map(r => ({
    ...r,
    evidencias: db.prepare('SELECT * FROM clase_evidencias WHERE clase_id=? ORDER BY created_at DESC').all(r.id),
  }));
  res.json(result);
});

// ── POST /api/clases — crear ──────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { titulo, descripcion, fecha, hora, link_clase, plataforma, co_tutor_id } = req.body;
  if (!titulo) return res.status(400).json({ error: 'El título es requerido.' });

  const r = db.prepare(`
    INSERT INTO clases_virtuales (tutor_id, co_tutor_id, titulo, descripcion, fecha, hora, link_clase, plataforma)
    VALUES (?,?,?,?,?,?,?,?)
  `).run(req.user.id, co_tutor_id || null, titulo, descripcion || null,
    fecha || null, hora || null, link_clase || null, plataforma || 'Zoom');

  res.json(db.prepare(`
    SELECT cv.*, ut.name as tutor_nombre, uc.name as co_tutor_nombre
    FROM clases_virtuales cv
    LEFT JOIN users ut ON ut.id = cv.tutor_id
    LEFT JOIN users uc ON uc.id = cv.co_tutor_id
    WHERE cv.id = ?
  `).get(r.lastInsertRowid));
});

// ── PUT /api/clases/:id — editar ──────────────────────────────────────────────
router.put('/:id', (req, res) => {
  const { titulo, descripcion, fecha, hora, link_clase, plataforma, co_tutor_id, estado } = req.body;
  db.prepare(`
    UPDATE clases_virtuales SET titulo=?, descripcion=?, fecha=?, hora=?, link_clase=?, plataforma=?, co_tutor_id=?, estado=? WHERE id=?
  `).run(titulo, descripcion || null, fecha || null, hora || null,
    link_clase || null, plataforma || 'Zoom', co_tutor_id || null, estado || 'programada', parseInt(req.params.id));
  res.json({ ok: true });
});

// ── DELETE /api/clases/:id ────────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  // Delete evidencia files
  const evids = db.prepare('SELECT foto_path FROM clase_evidencias WHERE clase_id=?').all(parseInt(req.params.id));
  evids.forEach(e => {
    const full = path.join(basePath, e.foto_path);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  });
  db.prepare('DELETE FROM clases_virtuales WHERE id=?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

// ── POST /api/clases/:id/evidencia — subir evidencia ─────────────────────────
router.post('/:id/evidencia', (req, res) => {
  uploadEvidencia(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No se recibió imagen.' });

    const foto_path = `clases_evidencias/${req.file.filename}`;
    const r = db.prepare(`
      INSERT INTO clase_evidencias (clase_id, foto_path, observaciones, subido_por)
      VALUES (?,?,?,?)
    `).run(parseInt(req.params.id), foto_path, req.body.observaciones || null, req.user.id);

    res.json(db.prepare('SELECT * FROM clase_evidencias WHERE id=?').get(r.lastInsertRowid));
  });
});

// ── DELETE /api/clases/:id/evidencia/:eid ─────────────────────────────────────
router.delete('/:id/evidencia/:eid', (req, res) => {
  const row = db.prepare('SELECT * FROM clase_evidencias WHERE id=?').get(parseInt(req.params.eid));
  if (!row) return res.status(404).json({ error: 'No encontrado.' });
  const full = path.join(basePath, row.foto_path);
  if (fs.existsSync(full)) fs.unlinkSync(full);
  db.prepare('DELETE FROM clase_evidencias WHERE id=?').run(parseInt(req.params.eid));
  res.json({ ok: true });
});

module.exports = router;
