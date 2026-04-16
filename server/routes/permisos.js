const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const multer = require('multer');
const { basePath } = require('../middleware/upload');

router.use(authMiddleware);

// ── Storage para firma digital ────────────────────────────────────────────────
const firmaStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(basePath, 'permisos_firmas');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `firma-${Date.now()}${ext}`);
  },
});
const uploadFirma = multer({
  storage: firmaStorage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Solo se permiten imágenes para la firma.'));
  },
  limits: { fileSize: 10 * 1024 * 1024 },
}).single('firma');

// ── GET /api/permisos — listar permisos ───────────────────────────────────────
router.get('/', (req, res) => {
  const role = req.user.role;
  let sql = `
    SELECT p.*, u.name as solicitante_nombre, u.role as solicitante_role
    FROM permisos_empleados p
    LEFT JOIN users u ON u.id = p.solicitante_id
    WHERE 1=1
  `;
  const params = [];

  // Los tutores/cocinera solo ven los suyos
  if (['tutor','cocinera','patrocinio'].includes(role)) {
    sql += ' AND p.solicitante_id = ?';
    params.push(req.user.id);
  }

  sql += ' ORDER BY p.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

// ── POST /api/permisos — crear permiso ────────────────────────────────────────
router.post('/', (req, res) => {
  uploadFirma(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const { nombre, puesto, dui, fecha_permiso, motivo } = req.body;

    if (!nombre || !fecha_permiso) {
      return res.status(400).json({ error: 'Nombre y fecha de permiso son requeridos.' });
    }

    // Validar 3 días de anticipación
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fechaP = new Date(fecha_permiso + 'T00:00:00');
    const diff = Math.floor((fechaP - hoy) / (1000 * 60 * 60 * 24));
    if (diff < 3) {
      return res.status(400).json({
        error: `El permiso debe solicitarse con al menos 3 días de anticipación. La fecha seleccionada está a ${diff < 0 ? 'en el pasado' : diff + ' día(s)'}.`,
      });
    }

    const firma_path = req.file
      ? `permisos_firmas/${req.file.filename}`
      : null;

    const result = db.prepare(`
      INSERT INTO permisos_empleados (solicitante_id, nombre, puesto, dui, fecha_permiso, motivo, firma_path)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.user.id,
      nombre, puesto || null, dui || null,
      fecha_permiso, motivo || null, firma_path,
    );

    const row = db.prepare('SELECT * FROM permisos_empleados WHERE id = ?').get(result.lastInsertRowid);
    res.json(row);
  });
});

// ── PUT /api/permisos/:id/estado — cambiar estado (admin/directora) ───────────
router.put('/:id/estado', requireRole('superadmin', 'directora'), (req, res) => {
  const { estado, observacion_director } = req.body;
  if (!['aprobado', 'rechazado'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  db.prepare(`
    UPDATE permisos_empleados SET estado = ?, observacion_director = ? WHERE id = ?
  `).run(estado, observacion_director || null, parseInt(req.params.id));
  res.json({ ok: true });
});

// ── DELETE /api/permisos/:id ──────────────────────────────────────────────────
router.delete('/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM permisos_empleados WHERE id = ?').get(parseInt(req.params.id));
  if (!row) return res.status(404).json({ error: 'Permiso no encontrado.' });

  // Solo el solicitante o admin puede eliminar
  if (req.user.role !== 'superadmin' && req.user.role !== 'directora' && row.solicitante_id !== req.user.id) {
    return res.status(403).json({ error: 'Sin permiso.' });
  }

  if (row.firma_path) {
    const full = path.join(basePath, row.firma_path);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  }

  db.prepare('DELETE FROM permisos_empleados WHERE id = ?').run(parseInt(req.params.id));
  res.json({ ok: true });
});

module.exports = router;
