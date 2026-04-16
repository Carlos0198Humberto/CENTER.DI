const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const multer = require('multer');

const ALLOWED = requireRole('superadmin', 'directora', 'patrocinio');
router.use(authMiddleware, ALLOWED);

// ── Storage ─────────────────────────────────────────────────────────────────
const { basePath } = require('../middleware/upload');

function getStorage(modulo) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(basePath, 'modulo_docs', modulo);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      const base = path.basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 60);
      cb(null, `${Date.now()}-${base}${ext}`);
    },
  });
}

const anyFilter = (req, file, cb) => cb(null, true); // acepta cualquier tipo

// ── GET /api/modulo-docs/:modulo — listar slots ──────────────────────────────
router.get('/:modulo', (req, res) => {
  const rows = db.prepare(
    'SELECT * FROM modulo_documentos WHERE modulo = ? ORDER BY slot_id ASC'
  ).all(req.params.modulo);
  res.json(rows);
});

// ── POST /api/modulo-docs/:modulo/:slotId — subir/reemplazar archivo ─────────
router.post('/:modulo/:slotId', (req, res) => {
  const { modulo, slotId } = req.params;

  const upload = multer({
    storage: getStorage(modulo),
    fileFilter: anyFilter,
    limits: { fileSize: 200 * 1024 * 1024 },
  }).single('archivo');

  upload(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'No se recibió archivo.' });

    const slotLabel = req.body.slot_label || slotId;
    const archivo_nombre = req.file.originalname;
    const archivo_path   = `modulo_docs/${modulo}/${req.file.filename}`;
    const tipo_archivo   = req.file.mimetype;

    // Borrar archivo anterior si existe
    const prev = db.prepare(
      'SELECT archivo_path FROM modulo_documentos WHERE modulo = ? AND slot_id = ?'
    ).get(modulo, slotId);

    if (prev?.archivo_path) {
      const oldFull = path.join(basePath, prev.archivo_path);
      if (fs.existsSync(oldFull)) fs.unlinkSync(oldFull);
    }

    // Upsert
    db.prepare(`
      INSERT INTO modulo_documentos (modulo, slot_id, slot_label, archivo_nombre, archivo_path, tipo_archivo, subido_por, subido_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now','localtime'))
      ON CONFLICT(modulo, slot_id) DO UPDATE SET
        slot_label    = excluded.slot_label,
        archivo_nombre = excluded.archivo_nombre,
        archivo_path  = excluded.archivo_path,
        tipo_archivo  = excluded.tipo_archivo,
        subido_por    = excluded.subido_por,
        subido_at     = excluded.subido_at
    `).run(modulo, slotId, slotLabel, archivo_nombre, archivo_path, tipo_archivo, req.user.id);

    const row = db.prepare(
      'SELECT * FROM modulo_documentos WHERE modulo = ? AND slot_id = ?'
    ).get(modulo, slotId);

    res.json(row);
  });
});

// ── PATCH /api/modulo-docs/:modulo/:slotId/label — solo actualizar nombre ────
router.patch('/:modulo/:slotId/label', (req, res) => {
  const { modulo, slotId } = req.params;
  const { slot_label } = req.body;
  if (!slot_label) return res.status(400).json({ error: 'Nombre requerido.' });

  // Upsert solo label
  db.prepare(`
    INSERT INTO modulo_documentos (modulo, slot_id, slot_label, subido_por)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(modulo, slot_id) DO UPDATE SET slot_label = excluded.slot_label
  `).run(modulo, slotId, slot_label, req.user.id);

  res.json({ ok: true });
});

// ── DELETE /api/modulo-docs/:modulo/:slotId — eliminar archivo de slot ───────
router.delete('/:modulo/:slotId', (req, res) => {
  const { modulo, slotId } = req.params;
  const row = db.prepare(
    'SELECT * FROM modulo_documentos WHERE modulo = ? AND slot_id = ?'
  ).get(modulo, slotId);

  if (!row) return res.status(404).json({ error: 'Slot no encontrado.' });

  if (row.archivo_path) {
    const fullPath = path.join(basePath, row.archivo_path);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  }

  db.prepare('DELETE FROM modulo_documentos WHERE modulo = ? AND slot_id = ?')
    .run(modulo, slotId);

  res.json({ ok: true });
});

module.exports = router;
