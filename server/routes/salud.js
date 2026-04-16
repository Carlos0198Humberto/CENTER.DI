const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer para fotos de consulta/comprobante
const uploadConsulta = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const isDev = process.env.NODE_ENV === 'development';
      let base;
      try { const e = require('electron'); base = e.app?.getPath('userData'); } catch {}
      const dir = base
        ? path.join(base, 'datos/fotos_salud')
        : path.join(__dirname, '../../datos/fotos_salud');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      cb(null, `salud_${Date.now()}${path.extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
});

// Helper: devuelve beneficiarios según rol
// SALUD: las 4 profesionales de salud (psicologa, nutricionista, doctora, laboratorista)
// ven TODOS los beneficiarios para gestión integral compartida.
function getBeneficiariosQuery(user) {
  const role = user.role;
  if (role === 'tutor') {
    return db.prepare(`
      SELECT b.id, b.code, b.first_name, b.last_name, b.birth_date, b.grupo_edad,
             u.name as tutor_name, u.id as tutor_id
      FROM beneficiaries b
      LEFT JOIN users u ON u.id = b.tutor_id
      WHERE b.tutor_id = ? AND b.status = 'activo'
      ORDER BY b.first_name
    `).all(user.id);
  }
  // Todas las profesionales de salud → ven TODOS los beneficiarios activos
  if (['psicologa','nutricionista','doctora','laboratorista'].includes(role)) {
    return db.prepare(`
      SELECT b.id, b.code, b.first_name, b.last_name, b.birth_date, b.grupo_edad,
             u.name as tutor_name, u.id as tutor_id
      FROM beneficiaries b
      LEFT JOIN users u ON u.id = b.tutor_id
      WHERE b.status = 'activo'
      ORDER BY b.grupo_edad, b.first_name
    `).all();
  }
  // admin, directora, patrocinio → todos
  return db.prepare(`
    SELECT b.id, b.code, b.first_name, b.last_name, b.birth_date, b.grupo_edad,
           u.name as tutor_name, u.id as tutor_id
    FROM beneficiaries b
    LEFT JOIN users u ON u.id = b.tutor_id
    WHERE b.status = 'activo'
    ORDER BY b.first_name
  `).all();
}

function calcEdad(birthDate) {
  if (!birthDate) return null;
  const today = new Date();
  const nac = new Date(birthDate);
  let edad = today.getFullYear() - nac.getFullYear();
  const m = today.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < nac.getDate())) edad--;
  return edad;
}

// ── GET /api/salud/beneficiarios ──────────────────────────────────────────────
router.get('/beneficiarios', authMiddleware, (req, res) => {
  try {
    const rows = getBeneficiariosQuery(req.user);
    const result = rows.map(r => ({ ...r, edad: calcEdad(r.birth_date) }));
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/salud/con-registros — IDs de beneficiarios con algún registro de salud ──
// Incluye chequeos, consultas, y sesiones de psicología/nutrición
router.get('/con-registros', authMiddleware, (req, res) => {
  try {
    const ids = db.prepare(`
      SELECT DISTINCT beneficiario_id as id FROM chequeos_medicos
      UNION
      SELECT DISTINCT beneficiario_id as id FROM consultas_medicas
      UNION
      SELECT DISTINCT beneficiario_id as id FROM interv_prof_sesiones
    `).all().map(r => r.id);
    res.json(ids);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── GET /api/salud/medallas — badges de servicios de salud por beneficiario ──────
// Retorna un objeto { [beneficiario_id]: { consulta, chequeo, psicologia, nutricion, laboratorio } }
router.get('/medallas', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT
        b.id,
        CASE WHEN EXISTS(SELECT 1 FROM consultas_medicas WHERE beneficiario_id = b.id) THEN 1 ELSE 0 END as consulta,
        CASE WHEN EXISTS(SELECT 1 FROM chequeos_medicos WHERE beneficiario_id = b.id) THEN 1 ELSE 0 END as chequeo,
        CASE WHEN EXISTS(SELECT 1 FROM interv_prof_sesiones WHERE beneficiario_id = b.id AND tipo = 'psicologia') THEN 1 ELSE 0 END as psicologia,
        CASE WHEN EXISTS(SELECT 1 FROM interv_prof_sesiones WHERE beneficiario_id = b.id AND tipo = 'nutricion') THEN 1 ELSE 0 END as nutricion,
        CASE WHEN EXISTS(
          SELECT 1 FROM chequeos_medicos
          WHERE beneficiario_id = b.id
            AND (examen_sangre=1 OR examen_orina=1 OR examen_hemoglobina=1
                 OR examen_heces=1 OR examen_colesterol=1 OR examen_glucosa=1)
        ) THEN 1 ELSE 0 END as laboratorio
      FROM beneficiaries b
      WHERE b.status = 'activo'
    `).all();
    const result = {};
    rows.forEach(r => { result[r.id] = r; });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CHEQUEOS MÉDICOS
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/salud/chequeos?beneficiario_id=&anio=&mes=
router.get('/chequeos', authMiddleware, (req, res) => {
  const { beneficiario_id, anio, mes } = req.query;
  let sql = 'SELECT c.*, u.name as registrado_nombre FROM chequeos_medicos c LEFT JOIN users u ON u.id = c.registrado_por WHERE 1=1';
  const params = [];
  if (beneficiario_id) { sql += ' AND c.beneficiario_id = ?'; params.push(beneficiario_id); }
  if (anio) { sql += ' AND c.anio = ?'; params.push(parseInt(anio)); }
  if (mes) { sql += ' AND c.mes = ?'; params.push(parseInt(mes)); }
  sql += ' ORDER BY c.created_at DESC';
  res.json(db.prepare(sql).all(...params));
});

// GET /api/salud/chequeos/:id
router.get('/chequeos/:id', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM chequeos_medicos WHERE id=?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'No encontrado' });
  res.json(row);
});

// POST /api/salud/chequeos
router.post('/chequeos', authMiddleware, uploadConsulta.single('foto'), (req, res) => {
  const { beneficiario_id, anio, mes, examen_sangre, examen_orina, examen_hemoglobina,
          examen_heces, examen_colesterol, examen_glucosa, examen_otro, observaciones } = req.body;
  if (!beneficiario_id) return res.status(400).json({ error: 'beneficiario_id requerido' });
  const foto_path = req.file ? `/archivos/fotos_salud/${req.file.filename}` : null;
  const result = db.prepare(`
    INSERT INTO chequeos_medicos
    (beneficiario_id,anio,mes,examen_sangre,examen_orina,examen_hemoglobina,
     examen_heces,examen_colesterol,examen_glucosa,examen_otro,observaciones,foto_path,registrado_por)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    beneficiario_id,
    parseInt(anio) || new Date().getFullYear(),
    parseInt(mes) || new Date().getMonth() + 1,
    examen_sangre === '1' || examen_sangre === true ? 1 : 0,
    examen_orina === '1' || examen_orina === true ? 1 : 0,
    examen_hemoglobina === '1' || examen_hemoglobina === true ? 1 : 0,
    examen_heces === '1' || examen_heces === true ? 1 : 0,
    examen_colesterol === '1' || examen_colesterol === true ? 1 : 0,
    examen_glucosa === '1' || examen_glucosa === true ? 1 : 0,
    examen_otro || null, observaciones || null,
    foto_path, req.user.id
  );
  res.status(201).json({ id: result.lastInsertRowid, message: 'Chequeo registrado' });
});

// PUT /api/salud/chequeos/:id
router.put('/chequeos/:id', authMiddleware, uploadConsulta.single('foto'), (req, res) => {
  const fields = ['examen_sangre','examen_orina','examen_hemoglobina','examen_heces',
                  'examen_colesterol','examen_glucosa','examen_otro','observaciones'];
  const updates = [];
  const values = [];
  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(['examen_sangre','examen_orina','examen_hemoglobina','examen_heces',
                   'examen_colesterol','examen_glucosa'].includes(f)
        ? (req.body[f] === '1' || req.body[f] === true ? 1 : 0)
        : req.body[f]);
    }
  });
  if (req.file) { updates.push('foto_path = ?'); values.push(`/archivos/fotos_salud/${req.file.filename}`); }
  if (updates.length === 0) return res.status(400).json({ error: 'Sin datos' });
  values.push(req.params.id);
  db.prepare(`UPDATE chequeos_medicos SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ message: 'Chequeo actualizado' });
});

// DELETE /api/salud/chequeos/:id
router.delete('/chequeos/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM chequeos_medicos WHERE id=?').run(req.params.id);
  res.json({ message: 'Eliminado' });
});

// ─────────────────────────────────────────────────────────────────────────────
// CONSULTAS MÉDICAS
// ─────────────────────────────────────────────────────────────────────────────

// GET /api/salud/consultas?beneficiario_id=&search=&tutor_id=
router.get('/consultas', authMiddleware, (req, res) => {
  const { beneficiario_id, search, tutor_id } = req.query;
  // birth_date incluido en el SELECT para calcular edad en JS sin queries adicionales
  let sql = `
    SELECT c.*, b.code, b.first_name, b.last_name, b.birth_date, b.grupo_edad,
           u_t.name as tutor_name, u_r.name as registrado_nombre
    FROM consultas_medicas c
    JOIN beneficiaries b ON b.id = c.beneficiario_id
    LEFT JOIN users u_t ON u_t.id = b.tutor_id
    LEFT JOIN users u_r ON u_r.id = c.registrado_por
    WHERE 1=1
  `;
  const params = [];
  if (beneficiario_id) { sql += ' AND c.beneficiario_id = ?'; params.push(beneficiario_id); }
  if (tutor_id) { sql += ' AND b.tutor_id = ?'; params.push(tutor_id); }
  if (search) {
    sql += ' AND (b.first_name LIKE ? OR b.last_name LIKE ? OR b.code LIKE ?)';
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  sql += ' ORDER BY c.fecha DESC, c.created_at DESC';
  const rows = db.prepare(sql).all(...params);
  const today = new Date();
  const result = rows.map(r => {
    let edad = null;
    if (r.birth_date) {
      const nac = new Date(r.birth_date);
      edad = today.getFullYear() - nac.getFullYear();
      const m = today.getMonth() - nac.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < nac.getDate())) edad--;
    }
    return { ...r, edad };
  });
  res.json(result);
});

// GET /api/salud/consultas/:id
router.get('/consultas/:id', authMiddleware, (req, res) => {
  const row = db.prepare(`
    SELECT c.*, b.code, b.first_name, b.last_name, b.birth_date, b.grupo_edad,
           u_t.name as tutor_name
    FROM consultas_medicas c
    JOIN beneficiaries b ON b.id = c.beneficiario_id
    LEFT JOIN users u_t ON u_t.id = b.tutor_id
    WHERE c.id = ?
  `).get(req.params.id);
  if (!row) return res.status(404).json({ error: 'No encontrado' });
  res.json(row);
});

// POST /api/salud/consultas
router.post('/consultas', authMiddleware, uploadConsulta.single('foto_comprobante'), (req, res) => {
  try {
    const { beneficiario_id, fecha, peso_kg, talla_cm, temperatura, presion_arterial,
            diagnostico, medicamentos, recomendaciones, proxima_consulta } = req.body;
    if (!beneficiario_id || !fecha) return res.status(400).json({ error: 'beneficiario_id y fecha requeridos' });

    // Validaciones de rangos para datos médicos
    if (peso_kg !== undefined && peso_kg !== '') {
      const p = parseFloat(peso_kg);
      if (isNaN(p) || p <= 0 || p > 250) {
        return res.status(400).json({ error: 'Peso inválido (debe estar entre 1 y 250 kg).' });
      }
    }
    if (talla_cm !== undefined && talla_cm !== '') {
      const t = parseFloat(talla_cm);
      if (isNaN(t) || t <= 0 || t > 250) {
        return res.status(400).json({ error: 'Talla inválida (debe estar entre 1 y 250 cm).' });
      }
    }
    if (temperatura !== undefined && temperatura !== '') {
      const temp = parseFloat(temperatura);
      if (isNaN(temp) || temp < 34 || temp > 43) {
        return res.status(400).json({ error: 'Temperatura inválida (debe estar entre 34 y 43 °C).' });
      }
    }

    const foto_path = req.file ? `/archivos/fotos_salud/${req.file.filename}` : null;
    const result = db.prepare(`
      INSERT INTO consultas_medicas
      (beneficiario_id,fecha,peso_kg,talla_cm,temperatura,presion_arterial,
       diagnostico,medicamentos,recomendaciones,proxima_consulta,foto_comprobante_path,registrado_por)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(
      beneficiario_id, fecha,
      peso_kg ? parseFloat(peso_kg) : null,
      talla_cm ? parseFloat(talla_cm) : null,
      temperatura ? parseFloat(temperatura) : null,
      presion_arterial || null, diagnostico || null,
      medicamentos || null, recomendaciones || null,
      proxima_consulta || null, foto_path, req.user.id
    );
    res.status(201).json({ id: result.lastInsertRowid, message: 'Consulta registrada' });
  } catch (e) {
    res.status(500).json({ error: 'Error al registrar la consulta.' });
  }
});

// PUT /api/salud/consultas/:id
router.put('/consultas/:id', authMiddleware, uploadConsulta.single('foto_comprobante'), (req, res) => {
  const fields = ['fecha','peso_kg','talla_cm','temperatura','presion_arterial',
                  'diagnostico','medicamentos','recomendaciones','proxima_consulta'];
  const updates = [];
  const values = [];
  fields.forEach(f => {
    if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
  });
  if (req.file) { updates.push('foto_comprobante_path = ?'); values.push(`/archivos/fotos_salud/${req.file.filename}`); }
  if (updates.length === 0) return res.status(400).json({ error: 'Sin datos' });
  values.push(req.params.id);
  db.prepare(`UPDATE consultas_medicas SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ message: 'Consulta actualizada' });
});

// DELETE /api/salud/consultas/:id
router.delete('/consultas/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM consultas_medicas WHERE id=?').run(req.params.id);
  res.json({ message: 'Eliminado' });
});

// ── GET /api/salud/historial/:beneficiario_id — historial completo ────────────
router.get('/historial/:beneficiario_id', authMiddleware, (req, res) => {
  const bid = parseInt(req.params.beneficiario_id);
  try {
    // Chequeos médicos
    const chequeos = db.prepare(`
      SELECT c.*, u.name as registrado_nombre
      FROM chequeos_medicos c LEFT JOIN users u ON u.id = c.registrado_por
      WHERE c.beneficiario_id = ?
      ORDER BY c.anio DESC, c.mes DESC
    `).all(bid);

    // Consultas médicas
    const consultas = db.prepare(`
      SELECT c.*, u.name as registrado_nombre
      FROM consultas_medicas c LEFT JOIN users u ON u.id = c.registrado_por
      WHERE c.beneficiario_id = ?
      ORDER BY c.fecha DESC
    `).all(bid);

    // Sesiones de psicología
    const psicologia = db.prepare(`
      SELECT s.*, u.name as profesional_nombre
      FROM interv_prof_sesiones s LEFT JOIN users u ON u.id = s.profesional_id
      WHERE s.beneficiario_id = ? AND s.tipo = 'psicologia'
      ORDER BY s.fecha DESC
    `).all(bid);

    // Sesiones de nutrición
    const nutricion = db.prepare(`
      SELECT s.*, u.name as profesional_nombre
      FROM interv_prof_sesiones s LEFT JOIN users u ON u.id = s.profesional_id
      WHERE s.beneficiario_id = ? AND s.tipo = 'nutricion'
      ORDER BY s.fecha DESC
    `).all(bid);

    res.json({ chequeos, consultas, psicologia, nutricion });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
