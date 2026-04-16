const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { uploadPhoto, uploadEmployeeDoc } = require('../middleware/upload');

// ─────────────────────────────────────────────────────────────────────────────
// USUARIOS
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/users
router.get('/', authMiddleware, requireRole('superadmin', 'directora'), (req, res) => {
  const users = db.prepare(
    `SELECT id, name, email, username, role, photo_path, phone, dui,
            birth_date, address, work_start, work_end, entry_date, status,
            clases_virtuales_activo, created_at
     FROM users ORDER BY name`
  ).all();
  // Calcular edad y años trabajando
  const today = new Date();
  const result = users.map(u => ({
    ...u,
    age: u.birth_date
      ? Math.floor((today - new Date(u.birth_date)) / (365.25 * 24 * 3600 * 1000))
      : null,
    years_working: u.entry_date
      ? Math.floor((today - new Date(u.entry_date)) / (365.25 * 24 * 3600 * 1000))
      : null,
  }));
  res.json(result);
});

// GET /api/users/tutors
router.get('/tutors', authMiddleware, (req, res) => {
  const tutors = db.prepare(
    "SELECT id, name FROM users WHERE role = 'tutor' AND status = 'activo' ORDER BY name"
  ).all();
  res.json(tutors);
});

// GET /api/users/:id
router.get('/:id', authMiddleware, (req, res) => {
  const user = db.prepare(
    `SELECT id, name, email, username, role, photo_path, phone, dui,
            birth_date, address, work_start, work_end, entry_date, status, created_at
     FROM users WHERE id = ?`
  ).get(req.params.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });

  const today = new Date();
  user.age = user.birth_date
    ? Math.floor((today - new Date(user.birth_date)) / (365.25 * 24 * 3600 * 1000))
    : null;
  user.years_working = user.entry_date
    ? Math.floor((today - new Date(user.entry_date)) / (365.25 * 24 * 3600 * 1000))
    : null;
  res.json(user);
});

// POST /api/users
router.post('/', authMiddleware, requireRole('superadmin'), (req, res) => {
  const { name, email, username, password, role, phone, dui,
          birth_date, address, work_start, work_end, entry_date } = req.body;

  if (!name || !email || !username || !password || !role) {
    return res.status(400).json({ error: 'Nombre, email, usuario, contraseña y rol son requeridos.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
  if (existing) return res.status(400).json({ error: 'El usuario o email ya está registrado.' });

  const hash = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    `INSERT INTO users
     (name, email, username, password_hash, password_plain, role, phone, dui,
      birth_date, address, work_start, work_end, entry_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(name, email, username, hash, password, role,
        phone || null, dui || null, birth_date || null,
        address || null, work_start || '08:00', work_end || '17:00',
        entry_date || null);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Usuario creado correctamente.' });
});

// PUT /api/users/:id
router.put('/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  if (req.user.id !== parseInt(id) && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'No tienes permiso para editar este usuario.' });
  }

  const editable = ['name', 'email', 'phone', 'dui', 'birth_date', 'address',
                    'work_start', 'work_end', 'entry_date'];
  const adminOnly = ['status', 'role', 'clases_virtuales_activo'];
  const updates = [];
  const values = [];

  editable.forEach(f => {
    if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
  });
  if (req.user.role === 'superadmin') {
    adminOnly.forEach(f => {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    });
  }

  if (updates.length === 0) return res.status(400).json({ error: 'Sin datos para actualizar.' });

  values.push(id);
  db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ message: 'Usuario actualizado.' });
});

// PUT /api/users/:id/reset-password  — superadmin fuerza nueva contraseña
router.put('/:id/reset-password', authMiddleware, requireRole('superadmin'), (req, res) => {
  const { new_password } = req.body;
  if (!new_password || new_password.length < 4) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 4 caracteres.' });
  }
  const hash = bcrypt.hashSync(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ?, password_plain = ? WHERE id = ?')
    .run(hash, new_password, req.params.id);
  res.json({ message: 'Contraseña restablecida correctamente.' });
});

// POST /api/users/:id/photo
router.post('/:id/photo', authMiddleware, uploadPhoto.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió ninguna foto.' });
  const photoPath = `/archivos/fotos/${req.file.filename}`;
  db.prepare('UPDATE users SET photo_path = ? WHERE id = ?').run(photoPath, req.params.id);
  res.json({ photo_path: photoPath });
});

// ─────────────────────────────────────────────────────────────────────────────
// EXPEDIENTE — DOCUMENTOS PERSONALES (máx 15 por usuario)
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/users/:id/documents
router.get('/:id/documents', authMiddleware, (req, res) => {
  const docs = db.prepare(
    'SELECT * FROM employee_documents WHERE user_id = ? ORDER BY uploaded_at DESC'
  ).all(req.params.id);
  res.json(docs);
});

// POST /api/users/:id/documents
router.post('/:id/documents', authMiddleware, uploadEmployeeDoc.single('file'), (req, res) => {
  const { id } = req.params;
  const count = db.prepare('SELECT COUNT(*) as c FROM employee_documents WHERE user_id = ?').get(id).c;
  if (count >= 15) {
    return res.status(400).json({ error: 'El expediente ya tiene el máximo de 15 documentos.' });
  }
  if (!req.file) return res.status(400).json({ error: 'No se subió ningún archivo.' });

  const { name, doc_type, observations } = req.body;
  const filePath = `/archivos/empleados/${req.file.filename}`;
  const result = db.prepare(
    `INSERT INTO employee_documents (user_id, name, file_path, doc_type, observations)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, name || req.file.originalname, filePath, doc_type || null, observations || null);

  res.status(201).json({ id: result.lastInsertRowid, file_path: filePath });
});

// DELETE /api/users/documents/:docId
router.delete('/documents/:docId', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM employee_documents WHERE id = ?').run(req.params.docId);
  res.json({ message: 'Documento eliminado.' });
});

// ─────────────────────────────────────────────────────────────────────────────
// CURSOS REALIZADOS (máx 30 por usuario)
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/users/:id/courses
router.get('/:id/courses', authMiddleware, (req, res) => {
  const courses = db.prepare(
    'SELECT * FROM user_courses WHERE user_id = ? ORDER BY date_completed DESC, created_at DESC'
  ).all(req.params.id);
  res.json(courses);
});

// POST /api/users/:id/courses
router.post('/:id/courses', authMiddleware, uploadEmployeeDoc.single('certificate'), (req, res) => {
  const { id } = req.params;
  const count = db.prepare('SELECT COUNT(*) as c FROM user_courses WHERE user_id = ?').get(id).c;
  if (count >= 30) {
    return res.status(400).json({ error: 'Ya se registraron los 30 cursos máximos.' });
  }

  const { course_name, institution, date_completed, duration, observations } = req.body;
  if (!course_name) return res.status(400).json({ error: 'El nombre del curso es requerido.' });

  const certPath = req.file ? `/archivos/empleados/${req.file.filename}` : null;
  const result = db.prepare(
    `INSERT INTO user_courses
     (user_id, course_name, institution, date_completed, duration, certificate_path, observations)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, course_name, institution || null, date_completed || null,
        duration || null, certPath, observations || null);

  res.status(201).json({ id: result.lastInsertRowid });
});

// PUT /api/users/courses/:courseId
router.put('/courses/:courseId', authMiddleware, (req, res) => {
  const { course_name, institution, date_completed, duration, observations } = req.body;
  db.prepare(
    `UPDATE user_courses
     SET course_name=?, institution=?, date_completed=?, duration=?, observations=?
     WHERE id=?`
  ).run(course_name, institution || null, date_completed || null,
        duration || null, observations || null, req.params.courseId);
  res.json({ message: 'Curso actualizado.' });
});

// DELETE /api/users/courses/:courseId
router.delete('/courses/:courseId', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM user_courses WHERE id = ?').run(req.params.courseId);
  res.json({ message: 'Curso eliminado.' });
});

module.exports = router;
