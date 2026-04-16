const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

// Multer setup para archivos de intervenciones profesionales
const multer = require('multer');
const uploadDir = path.join(__dirname, '..', 'uploads', 'interv_prof');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function multerSingle(field) {
  return (req, res) =>
    new Promise((resolve, reject) => {
      upload.single(field)(req, res, (err) => (err ? reject(err) : resolve()));
    });
}

router.use(authMiddleware);

const PROF_ROLES = ['superadmin', 'directora', 'psicologa', 'nutricionista'];

// ─── SESIONES ──────────────────────────────────────────────────────────────

// GET /api/interv-prof/sesiones
router.get('/sesiones', (req, res) => {
  try {
    const { tipo, anio, beneficiario_id } = req.query;
    let sql = `
      SELECT s.*,
             b.first_name || ' ' || b.last_name AS ben_nombre_completo,
             b.first_name  AS ben_nombre,
             b.last_name   AS ben_apellido,
             b.photo_path  AS ben_foto,
             u.name        AS prof_nombre
      FROM interv_prof_sesiones s
      LEFT JOIN beneficiaries b ON b.id = s.beneficiario_id
      LEFT JOIN users u ON u.id = s.profesional_id
      WHERE 1=1
    `;
    const params = [];

    if (['psicologa', 'nutricionista'].includes(req.user.role)) {
      sql += ' AND s.profesional_id = ?'; params.push(req.user.id);
    }
    if (tipo)            { sql += ' AND s.tipo = ?';              params.push(tipo); }
    if (anio)            { sql += ' AND s.anio = ?';              params.push(Number(anio)); }
    if (beneficiario_id) { sql += ' AND s.beneficiario_id = ?';   params.push(Number(beneficiario_id)); }

    sql += ' ORDER BY s.fecha DESC';
    const rows = db.prepare(sql).all(...params);
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener sesiones' });
  }
});

// GET /api/interv-prof/sesiones/:id
router.get('/sesiones/:id', (req, res) => {
  try {
    const sesion = db.prepare(`
      SELECT s.*,
             b.first_name || ' ' || b.last_name AS ben_nombre_completo,
             b.first_name AS ben_nombre, b.last_name AS ben_apellido,
             b.photo_path AS ben_foto,
             u.name       AS prof_nombre
      FROM interv_prof_sesiones s
      LEFT JOIN beneficiaries b ON b.id = s.beneficiario_id
      LEFT JOIN users u ON u.id = s.profesional_id
      WHERE s.id = ?
    `).get(req.params.id);

    if (!sesion) return res.status(404).json({ error: 'Sesión no encontrada' });

    const tickets = db.prepare(`
      SELECT * FROM interv_prof_tickets WHERE sesion_id = ? ORDER BY created_at DESC
    `).all(sesion.id);

    res.json({ ...sesion, tickets });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener sesión' });
  }
});

// POST /api/interv-prof/sesiones
router.post('/sesiones', requireRole(...PROF_ROLES), async (req, res) => {
  try {
    await multerSingle('evidencia')(req, res);
    const {
      beneficiario_id, tipo, fecha, anio,
      motivo, observaciones, diagnostico, plan_siguiente
    } = req.body;

    if (!beneficiario_id || !tipo || !fecha) {
      return res.status(400).json({ error: 'beneficiario_id, tipo y fecha son requeridos' });
    }

    const evidencia = req.file ? `interv_prof/${req.file.filename}` : null;
    const profesional_id = req.user.id;
    const yearValue = anio ? Number(anio) : new Date(fecha).getFullYear();

    const result = db.prepare(`
      INSERT INTO interv_prof_sesiones
        (beneficiario_id, profesional_id, tipo, fecha, anio,
         motivo, observaciones, diagnostico, plan_siguiente, archivo_path)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      beneficiario_id, profesional_id, tipo, fecha, yearValue,
      motivo || '', observaciones || '', diagnostico || '', plan_siguiente || '',
      evidencia
    );

    const row = db.prepare(`
      SELECT s.*,
             b.first_name || ' ' || b.last_name AS ben_nombre_completo,
             b.first_name AS ben_nombre, b.last_name AS ben_apellido,
             u.name AS prof_nombre
      FROM interv_prof_sesiones s
      LEFT JOIN beneficiaries b ON b.id = s.beneficiario_id
      LEFT JOIN users u ON u.id = s.profesional_id
      WHERE s.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al crear sesión' });
  }
});

// PUT /api/interv-prof/sesiones/:id
router.put('/sesiones/:id', requireRole(...PROF_ROLES), async (req, res) => {
  try {
    await multerSingle('evidencia')(req, res);
    const { id } = req.params;
    const existing = db.prepare('SELECT * FROM interv_prof_sesiones WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Sesión no encontrada' });

    if (!['superadmin','directora'].includes(req.user.role) && existing.profesional_id !== req.user.id) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    const {
      beneficiario_id, tipo, fecha, anio,
      motivo, observaciones, diagnostico, plan_siguiente
    } = req.body;

    let archivo_path = existing.archivo_path;
    if (req.file) {
      if (existing.archivo_path) {
        const oldPath = path.join(__dirname, '..', 'uploads', existing.archivo_path);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      archivo_path = `interv_prof/${req.file.filename}`;
    }

    db.prepare(`
      UPDATE interv_prof_sesiones SET
        beneficiario_id = COALESCE(?, beneficiario_id),
        tipo = COALESCE(?, tipo),
        fecha = COALESCE(?, fecha),
        anio = COALESCE(?, anio),
        motivo = COALESCE(?, motivo),
        observaciones = COALESCE(?, observaciones),
        diagnostico = COALESCE(?, diagnostico),
        plan_siguiente = COALESCE(?, plan_siguiente),
        archivo_path = ?
      WHERE id = ?
    `).run(
      beneficiario_id || null, tipo || null, fecha || null,
      anio ? Number(anio) : null,
      motivo ?? null, observaciones ?? null, diagnostico ?? null, plan_siguiente ?? null,
      archivo_path, id
    );

    const row = db.prepare(`
      SELECT s.*,
             b.first_name || ' ' || b.last_name AS ben_nombre_completo,
             b.first_name AS ben_nombre, b.last_name AS ben_apellido,
             u.name AS prof_nombre
      FROM interv_prof_sesiones s
      LEFT JOIN beneficiaries b ON b.id = s.beneficiario_id
      LEFT JOIN users u ON u.id = s.profesional_id
      WHERE s.id = ?
    `).get(id);
    res.json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al actualizar sesión' });
  }
});

// DELETE /api/interv-prof/sesiones/:id
router.delete('/sesiones/:id', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM interv_prof_sesiones WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Sesión no encontrada' });

    if (!['superadmin','directora'].includes(req.user.role) && existing.profesional_id !== req.user.id) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    if (existing.archivo_path) {
      const p = path.join(__dirname, '..', 'uploads', existing.archivo_path);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }

    db.prepare('DELETE FROM interv_prof_tickets WHERE sesion_id = ?').run(existing.id);
    db.prepare('DELETE FROM interv_prof_sesiones WHERE id = ?').run(existing.id);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al eliminar sesión' });
  }
});

// ─── TICKETS / RECETAS ──────────────────────────────────────────────────────

router.get('/tickets/:sesionId', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT t.*,
             u.name                               AS prof_nombre,
             b.first_name || ' ' || b.last_name   AS ben_nombre,
             b.first_name AS ben_first, b.last_name AS ben_last
      FROM interv_prof_tickets t
      LEFT JOIN users u ON u.id = t.profesional_id
      LEFT JOIN beneficiaries b ON b.id = t.beneficiario_id
      WHERE t.sesion_id = ?
      ORDER BY t.created_at DESC
    `).all(req.params.sesionId);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener tickets' });
  }
});

router.post('/tickets', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const {
      sesion_id, beneficiario_id, tipo_ticket,
      titulo, contenido, indicaciones, fecha_seguimiento
    } = req.body;

    if (!beneficiario_id || !tipo_ticket || !contenido) {
      return res.status(400).json({ error: 'beneficiario_id, tipo_ticket y contenido son requeridos' });
    }

    const result = db.prepare(`
      INSERT INTO interv_prof_tickets
        (sesion_id, beneficiario_id, profesional_id, tipo_ticket,
         titulo, contenido, indicaciones, fecha_seguimiento)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sesion_id || null, beneficiario_id, req.user.id, tipo_ticket,
      titulo || tipo_ticket, contenido,
      indicaciones || '', fecha_seguimiento || null
    );

    const row = db.prepare(`
      SELECT t.*,
             u.name                             AS prof_nombre,
             b.first_name || ' ' || b.last_name AS ben_nombre
      FROM interv_prof_tickets t
      LEFT JOIN users u ON u.id = t.profesional_id
      LEFT JOIN beneficiaries b ON b.id = t.beneficiario_id
      WHERE t.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al crear ticket' });
  }
});

router.delete('/tickets/:id', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM interv_prof_tickets WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Ticket no encontrado' });

    if (!['superadmin','directora'].includes(req.user.role) && existing.profesional_id !== req.user.id) {
      return res.status(403).json({ error: 'No autorizado' });
    }

    db.prepare('DELETE FROM interv_prof_tickets WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar ticket' });
  }
});

// ─── ACTIVIDADES (mensuales) ─────────────────────────────────────────────────

router.get('/actividades', (req, res) => {
  try {
    const { tipo, anio } = req.query;
    let sql = `
      SELECT a.*, u.name AS prof_nombre
      FROM interv_prof_actividades a
      LEFT JOIN users u ON u.id = a.profesional_id
      WHERE 1=1
    `;
    const params = [];
    if (['psicologa','nutricionista'].includes(req.user.role)) {
      sql += ' AND a.profesional_id = ?'; params.push(req.user.id);
    }
    if (tipo) { sql += ' AND a.tipo = ?'; params.push(tipo); }
    if (anio) { sql += ' AND a.anio = ?'; params.push(Number(anio)); }
    sql += ' ORDER BY a.anio DESC, a.mes DESC';
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener actividades' });
  }
});

router.post('/actividades', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const { tipo, anio, mes, titulo, descripcion, participantes } = req.body;
    if (!tipo || !anio || !mes || !titulo) {
      return res.status(400).json({ error: 'tipo, anio, mes y titulo son requeridos' });
    }
    const result = db.prepare(`
      INSERT INTO interv_prof_actividades
        (profesional_id, tipo, anio, mes, titulo, descripcion, participantes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, tipo, Number(anio), Number(mes), titulo, descripcion || '', participantes || 0);

    res.status(201).json(db.prepare('SELECT * FROM interv_prof_actividades WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) {
    res.status(500).json({ error: 'Error al crear actividad' });
  }
});

router.put('/actividades/:id', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const { titulo, descripcion, participantes } = req.body;
    const existing = db.prepare('SELECT * FROM interv_prof_actividades WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Actividad no encontrada' });

    db.prepare(`
      UPDATE interv_prof_actividades SET
        titulo = COALESCE(?, titulo),
        descripcion = COALESCE(?, descripcion),
        participantes = COALESCE(?, participantes)
      WHERE id = ?
    `).run(titulo ?? null, descripcion ?? null, participantes ?? null, req.params.id);

    res.json(db.prepare('SELECT * FROM interv_prof_actividades WHERE id = ?').get(req.params.id));
  } catch (e) {
    res.status(500).json({ error: 'Error al actualizar actividad' });
  }
});

router.delete('/actividades/:id', requireRole(...PROF_ROLES), (req, res) => {
  try {
    db.prepare('DELETE FROM interv_prof_actividades WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar actividad' });
  }
});

// ─── PROFESIONALES ────────────────────────────────────────────────────────────

// GET /api/interv-prof/profesionales — lista de profesionales activos
router.get('/profesionales', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT id, name, role, photo_path, phone, email, status
      FROM users
      WHERE role IN ('psicologa','nutricionista') AND status = 'activo'
      ORDER BY role, name
    `).all();
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener profesionales' });
  }
});

// ─── BENEFICIARIOS bajo seguimiento ─────────────────────────────────────────

router.get('/beneficiarios', (req, res) => {
  try {
    const { tipo } = req.query;
    let sql = `
      SELECT DISTINCT
             b.id,
             b.first_name AS nombre,
             b.last_name  AS apellido,
             b.first_name || ' ' || b.last_name AS nombre_completo,
             b.birth_date AS fecha_nacimiento,
             b.photo_path AS foto_path,
             COUNT(s.id)  AS total_sesiones,
             MAX(s.fecha) AS ultima_sesion
      FROM beneficiaries b
      LEFT JOIN interv_prof_sesiones s ON s.beneficiario_id = b.id
        ${tipo ? 'AND s.tipo = ?' : ''}
      GROUP BY b.id
      ORDER BY b.last_name, b.first_name
    `;
    const params = tipo ? [tipo] : [];
    res.json(db.prepare(sql).all(...params));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener beneficiarios' });
  }
});

// ─── TODOS LOS BENEFICIARIOS (para el buscador del formulario) ───────────────

router.get('/todos-beneficiarios', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT b.id,
             b.first_name AS nombre,
             b.last_name  AS apellido,
             b.first_name || ' ' || b.last_name AS nombre_completo,
             b.code,
             COALESCE(b.status,'activo') AS status,
             u.name AS tutor_nombre
      FROM beneficiaries b
      LEFT JOIN users u ON u.id = b.tutor_id
      WHERE COALESCE(b.status,'activo') != 'inactivo'
      ORDER BY b.last_name, b.first_name
    `).all();
    res.json(rows);
  } catch (e) {
    console.error('todos-beneficiarios error:', e.message);
    res.status(500).json({ error: 'Error al obtener beneficiarios: ' + e.message });
  }
});

// ─── RESUMEN DE BENEFICIARIOS CON TIPOS DE CONTROL ───────────────────────────
// Devuelve todos los beneficiarios activos con flags indicando qué controles tienen

router.get('/beneficiarios-resumen', (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT b.id,
             b.first_name AS nombre,
             b.last_name  AS apellido,
             b.code,
             u.name AS tutor_nombre,
             CASE WHEN EXISTS(
               SELECT 1 FROM interv_prof_sesiones s
               WHERE s.beneficiario_id = b.id AND s.tipo = 'psicologia'
             ) THEN 1 ELSE 0 END AS has_psicologia,
             CASE WHEN EXISTS(
               SELECT 1 FROM interv_prof_sesiones s
               WHERE s.beneficiario_id = b.id AND s.tipo = 'nutricion'
             ) THEN 1 ELSE 0 END AS has_nutricion,
             CASE WHEN EXISTS(
               SELECT 1 FROM chequeos_medicos c
               WHERE c.beneficiario_id = b.id
             ) THEN 1 ELSE 0 END AS has_chequeos,
             CASE WHEN EXISTS(
               SELECT 1 FROM consultas_medicas cm
               WHERE cm.beneficiario_id = b.id
             ) THEN 1 ELSE 0 END AS has_consultas
      FROM beneficiaries b
      LEFT JOIN users u ON u.id = b.tutor_id
      WHERE b.status = 'activo'
      ORDER BY b.last_name, b.first_name
    `).all();
    res.json(rows);
  } catch (e) {
    console.error('beneficiarios-resumen error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── CARPETAS DE DOCUMENTOS PROFESIONALES ────────────────────────────────────

const uploadDocDir = path.join(__dirname, '..', 'uploads', 'prof_docs');
if (!fs.existsSync(uploadDocDir)) fs.mkdirSync(uploadDocDir, { recursive: true });
const uploadDoc = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDocDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
    }
  }),
  limits: { fileSize: 30 * 1024 * 1024 } // 30 MB
});

function multerDoc(field) {
  return (req, res) =>
    new Promise((resolve, reject) => {
      uploadDoc.single(field)(req, res, err => (err ? reject(err) : resolve()));
    });
}

const ADMIN_ROLES = ['superadmin', 'directora'];
const isAdminReq  = (req) => ADMIN_ROLES.includes(req.user.role);
const isProfOwner = (req, carpeta) =>
  carpeta.user_id === req.user.id || isAdminReq(req);

// GET /api/interv-prof/carpetas/:userId  — carpetas de un profesional
router.get('/carpetas/:userId', (req, res) => {
  try {
    const carpetas = db.prepare(`
      SELECT c.*,
             (SELECT COUNT(*) FROM prof_documentos d WHERE d.carpeta_id = c.id) AS total_docs
      FROM prof_carpetas c
      WHERE c.user_id = ?
      ORDER BY c.orden, c.nombre
    `).all(req.params.userId);
    res.json(carpetas);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al obtener carpetas' });
  }
});

// POST /api/interv-prof/carpetas  — crear carpeta
router.post('/carpetas', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const { user_id, nombre, color } = req.body;
    if (!user_id || !nombre) return res.status(400).json({ error: 'user_id y nombre requeridos' });
    // Solo el propio profesional o un admin puede crear carpetas para ese usuario
    if (req.user.id !== Number(user_id) && !isAdminReq(req))
      return res.status(403).json({ error: 'No autorizado' });
    const result = db.prepare(`
      INSERT INTO prof_carpetas (user_id, nombre, color, creado_por)
      VALUES (?, ?, ?, ?)
    `).run(Number(user_id), nombre.trim(), color || 'blue', req.user.id);
    res.status(201).json(db.prepare('SELECT * FROM prof_carpetas WHERE id = ?').get(result.lastInsertRowid));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al crear carpeta' });
  }
});

// PUT /api/interv-prof/carpetas/:id  — renombrar carpeta
router.put('/carpetas/:id', requireRole(...PROF_ROLES), (req, res) => {
  try {
    const carpeta = db.prepare('SELECT * FROM prof_carpetas WHERE id = ?').get(req.params.id);
    if (!carpeta) return res.status(404).json({ error: 'Carpeta no encontrada' });
    if (!isProfOwner(req, carpeta)) return res.status(403).json({ error: 'No autorizado' });
    const { nombre, color } = req.body;
    db.prepare(`
      UPDATE prof_carpetas SET
        nombre = COALESCE(?, nombre),
        color  = COALESCE(?, color)
      WHERE id = ?
    `).run(nombre ?? null, color ?? null, req.params.id);
    res.json(db.prepare('SELECT * FROM prof_carpetas WHERE id = ?').get(req.params.id));
  } catch (e) {
    res.status(500).json({ error: 'Error al renombrar carpeta' });
  }
});

// DELETE /api/interv-prof/carpetas/:id  — solo admins
router.delete('/carpetas/:id', requireRole(...ADMIN_ROLES), (req, res) => {
  try {
    const carpeta = db.prepare('SELECT * FROM prof_carpetas WHERE id = ?').get(req.params.id);
    if (!carpeta) return res.status(404).json({ error: 'Carpeta no encontrada' });
    // Eliminar archivos físicos de la carpeta
    const docs = db.prepare('SELECT archivo_path FROM prof_documentos WHERE carpeta_id = ?').all(carpeta.id);
    for (const doc of docs) {
      const p = path.join(__dirname, '..', 'uploads', 'prof_docs', path.basename(doc.archivo_path));
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    db.prepare('DELETE FROM prof_documentos WHERE carpeta_id = ?').run(carpeta.id);
    db.prepare('DELETE FROM prof_carpetas WHERE id = ?').run(carpeta.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar carpeta' });
  }
});

// GET /api/interv-prof/carpetas/:id/docs  — documentos en una carpeta
router.get('/carpetas/:id/docs', (req, res) => {
  try {
    const docs = db.prepare(`
      SELECT d.*, u.name AS subido_por_nombre
      FROM prof_documentos d
      LEFT JOIN users u ON u.id = d.subido_por
      WHERE d.carpeta_id = ?
      ORDER BY d.created_at DESC
    `).all(req.params.id);
    res.json(docs);
  } catch (e) {
    res.status(500).json({ error: 'Error al obtener documentos' });
  }
});

// POST /api/interv-prof/carpetas/:id/docs  — subir documento
router.post('/carpetas/:id/docs', requireRole(...PROF_ROLES), async (req, res) => {
  try {
    await multerDoc('documento')(req, res);
    const carpeta = db.prepare('SELECT * FROM prof_carpetas WHERE id = ?').get(req.params.id);
    if (!carpeta) return res.status(404).json({ error: 'Carpeta no encontrada' });
    if (!isProfOwner(req, carpeta)) return res.status(403).json({ error: 'No autorizado' });
    if (!req.file) return res.status(400).json({ error: 'No se recibió archivo' });

    const ext = path.extname(req.file.originalname).toLowerCase();
    const tipoMap = { '.pdf':'pdf','.doc':'word','.docx':'word','.xls':'excel','.xlsx':'excel','.png':'imagen','.jpg':'imagen','.jpeg':'imagen','.txt':'texto' };
    const tipo = tipoMap[ext] || 'otro';

    const result = db.prepare(`
      INSERT INTO prof_documentos (carpeta_id, nombre, archivo_path, tipo_archivo, tamano, subido_por)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      carpeta.id,
      req.body.nombre || req.file.originalname,
      req.file.filename,
      tipo,
      req.file.size,
      req.user.id
    );
    res.status(201).json(db.prepare(`
      SELECT d.*, u.name AS subido_por_nombre
      FROM prof_documentos d LEFT JOIN users u ON u.id = d.subido_por
      WHERE d.id = ?
    `).get(result.lastInsertRowid));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Error al subir documento' });
  }
});

// DELETE /api/interv-prof/docs/:id  — solo admins eliminan documentos
router.delete('/docs/:id', requireRole(...ADMIN_ROLES), (req, res) => {
  try {
    const doc = db.prepare('SELECT * FROM prof_documentos WHERE id = ?').get(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Documento no encontrado' });
    const p = path.join(__dirname, '..', 'uploads', 'prof_docs', path.basename(doc.archivo_path));
    if (fs.existsSync(p)) fs.unlinkSync(p);
    db.prepare('DELETE FROM prof_documentos WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: 'Error al eliminar documento' });
  }
});

module.exports = router;
