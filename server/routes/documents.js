const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

const ROLES_ADMIN = ['superadmin', 'directora'];
const { uploadDoc } = require('../middleware/upload');
const fs = require('fs');
const path = require('path');

// GET /api/documents/:beneficiary_id
router.get('/:beneficiary_id', authMiddleware, (req, res) => {
  const docs = db.prepare(
    'SELECT * FROM documents WHERE beneficiary_id = ? ORDER BY uploaded_at DESC'
  ).all(req.params.beneficiary_id);
  res.json(docs);
});

// POST /api/documents/:beneficiary_id
router.post('/:beneficiary_id', authMiddleware, uploadDoc.single('file'), (req, res) => {
  const { beneficiary_id } = req.params;
  if (!req.file) return res.status(400).json({ error: 'No se subió ningún archivo.' });

  const { name } = req.body;
  const filePath = `/archivos/documentos/${req.file.filename}`;
  const type = req.file.mimetype.includes('pdf') ? 'pdf' : 'imagen';

  const result = db.prepare(`
    INSERT INTO documents (beneficiary_id, name, type, file_path, uploaded_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(beneficiary_id, name || req.file.originalname, type, filePath, req.user.id);

  res.status(201).json({
    id: result.lastInsertRowid,
    file_path: filePath,
    name: name || req.file.originalname,
    type,
  });
});

// DELETE /api/documents/:id
router.delete('/:id', authMiddleware, (req, res) => {
  try {
    const doc = db.prepare('SELECT id, uploaded_by FROM documents WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Documento no encontrado.' });

    if (!ROLES_ADMIN.includes(req.user.role) && doc.uploaded_by !== req.user.id) {
      return res.status(403).json({ error: 'Sin permiso para eliminar este documento.' });
    }

    db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
    res.json({ message: 'Documento eliminado.' });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar el documento.' });
  }
});

module.exports = router;
