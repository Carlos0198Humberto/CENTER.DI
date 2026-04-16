const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');
const { uploadPhoto } = require('../middleware/upload');
const multer = require('multer');
const XLSX = require('xlsx');

// Multer en memoria para el archivo Excel de importación
const uploadExcel = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Generar código único de beneficiario
function generateCode() {
  const year = new Date().getFullYear().toString().slice(-2);
  const count = db.prepare('SELECT COUNT(*) as c FROM beneficiaries').get().c + 1;
  return `CDI-${year}-${String(count).padStart(4, '0')}`;
}

// Normalizar fecha desde Excel (puede venir como número serial o string)
function parseExcelDate(val) {
  if (!val) return null;
  if (typeof val === 'number') {
    const excelEpoch = new Date(1899, 11, 30);
    const d = new Date(excelEpoch.getTime() + val * 86400000);
    return d.toISOString().split('T')[0];
  }
  if (typeof val === 'string') {
    const s = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    if (/^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/.test(s)) {
      const [d, m, y] = s.split(/[\/\-]/);
      return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
    }
    const dt = new Date(s);
    if (!isNaN(dt)) return dt.toISOString().split('T')[0];
  }
  if (val instanceof Date) return val.toISOString().split('T')[0];
  return null;
}

// Normalizar género
function parseGenero(val) {
  if (!val) return null;
  const v = String(val).toLowerCase().trim();
  if (v === 'm' || v === 'masculino' || v === 'masc' || v === 'male') return 'masculino';
  if (v === 'f' || v === 'femenino' || v === 'fem' || v === 'female') return 'femenino';
  return null;
}

// ──────────────────────────────────────────────────
// IMPORTANTE: Las rutas estáticas DEBEN ir ANTES de /:id
// De lo contrario Express interpreta "cumpleanos", "stats" etc. como IDs
// ──────────────────────────────────────────────────

// GET /api/beneficiaries/stats/summary
router.get('/stats/summary', authMiddleware, (req, res) => {
  const total = db.prepare("SELECT COUNT(*) as c FROM beneficiaries WHERE status = 'activo'").get().c;
  const byStatus = db.prepare("SELECT status, COUNT(*) as c FROM beneficiaries GROUP BY status").all();
  res.json({ total_active: total, by_status: byStatus });
});

// GET /api/beneficiaries/cumpleanos?mes=N&periodo=mensual|trimestral
router.get('/cumpleanos', authMiddleware, (req, res) => {
  const { mes, periodo } = req.query;
  const role = req.user.role;
  const hoy = new Date();
  const mesActual = mes ? parseInt(mes) : hoy.getMonth() + 1;

  const meses = [];
  if (periodo === 'trimestral') {
    for (let i = 0; i < 3; i++) {
      meses.push(((mesActual - 1 + i) % 12) + 1);
    }
  } else {
    meses.push(mesActual);
  }

  let sql = `
    SELECT b.*, u.name as tutor_nombre,
           CAST(strftime('%m', b.birth_date) AS INTEGER) as mes_nac,
           CAST(strftime('%d', b.birth_date) AS INTEGER) as dia_nac
    FROM beneficiaries b
    LEFT JOIN users u ON u.id = b.tutor_id
    WHERE b.birth_date IS NOT NULL AND b.status = 'activo'
    AND CAST(strftime('%m', b.birth_date) AS INTEGER) IN (${meses.map(() => '?').join(',')})
  `;
  const params = [...meses];

  if (role === 'tutor') {
    sql += ' AND b.tutor_id = ?';
    params.push(req.user.id);
  }

  sql += ' ORDER BY mes_nac, dia_nac';

  const rows = db.prepare(sql).all(...params);

  const result = rows.map(r => {
    const nac = new Date(r.birth_date);
    let edad = hoy.getFullYear() - nac.getFullYear();
    const m = hoy.getMonth() - nac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
    return { ...r, edad };
  });

  res.json(result);
});

// GET /api/beneficiaries/plantilla-excel
router.get('/plantilla-excel', authMiddleware, (req, res) => {
  const wb = XLSX.utils.book_new();
  const wsData = [
    ['nombre', 'codigo', 'fecha_nacimiento', 'genero'],
    ['Juan Pérez García', 'CDI-25-0001', '2020-05-15', 'masculino'],
    ['María López Ramos', 'CDI-25-0002', '2019-11-03', 'femenino'],
    ['Carlos Martínez', '', '2021-02-20', 'M'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 30 }, { wch: 15 }, { wch: 20 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Beneficiarios');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="plantilla-beneficiarios.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buffer);
});

// ──────────────────────────────────────────────────
// GET /api/beneficiaries  (listado general)
// ──────────────────────────────────────────────────
router.get('/', authMiddleware, (req, res) => {
  const { search, tutor_id, status } = req.query;
  const role = req.user.role;

  let query = `
    SELECT b.*, u.name as tutor_name
    FROM beneficiaries b
    LEFT JOIN users u ON b.tutor_id = u.id
    WHERE 1=1
  `;
  const params = [];

  if (role === 'tutor') {
    query += ` AND b.tutor_id = ?`;
    params.push(req.user.id);
  } else {
    if (tutor_id) { query += ` AND b.tutor_id = ?`; params.push(tutor_id); }
  }

  if (search) {
    query += ` AND (b.first_name LIKE ? OR b.last_name LIKE ? OR b.code LIKE ?)`;
    const s = `%${search}%`;
    params.push(s, s, s);
  }
  if (status) { query += ` AND b.status = ?`; params.push(status); }

  query += ` ORDER BY b.code ASC`;

  const rows = db.prepare(query).all(...params);

  const today = new Date();
  const result = rows.map(r => ({
    ...r,
    age: r.birth_date ? Math.floor((today - new Date(r.birth_date)) / (365.25 * 24 * 3600 * 1000)) : null,
  }));

  res.json(result);
});

// ──────────────────────────────────────────────────
// GET /api/beneficiaries/:id  — DESPUÉS de todas las rutas estáticas
// ──────────────────────────────────────────────────
router.get('/:id', authMiddleware, (req, res) => {
  const row = db.prepare(`
    SELECT b.*, u.name as tutor_name
    FROM beneficiaries b
    LEFT JOIN users u ON b.tutor_id = u.id
    WHERE b.id = ?
  `).get(req.params.id);

  if (!row) return res.status(404).json({ error: 'Beneficiario no encontrado.' });

  const today = new Date();
  row.age = row.birth_date ? Math.floor((today - new Date(row.birth_date)) / (365.25 * 24 * 3600 * 1000)) : null;
  res.json(row);
});

// POST /api/beneficiaries
router.post('/', authMiddleware, (req, res) => {
  const {
    first_name, last_name, birth_date, gender, phone,
    guardian_name, guardian_relation, location, education_level,
    tutor_id, entry_date, status,
  } = req.body;

  if (!first_name || !last_name) {
    return res.status(400).json({ error: 'Nombre y apellido son requeridos.' });
  }

  const code = generateCode();
  const result = db.prepare(`
    INSERT INTO beneficiaries
    (code, first_name, last_name, birth_date, gender, phone, guardian_name,
     guardian_relation, location, education_level, tutor_id, entry_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(code, first_name, last_name, birth_date || null, gender || null, phone || null,
         guardian_name || null, guardian_relation || null, location || null,
         education_level || null, tutor_id || null, entry_date || null, status || 'activo');

  res.status(201).json({ id: result.lastInsertRowid, code, message: 'Beneficiario registrado.' });
});

// PUT /api/beneficiaries/:id
router.put('/:id', authMiddleware, (req, res) => {
  const fields = [
    'first_name', 'last_name', 'birth_date', 'gender', 'phone',
    'guardian_name', 'guardian_relation', 'location', 'education_level',
    'tutor_id', 'entry_date', 'status', 'whatsapp', 'grupo_edad',
    'regalo_navideno', 'regalo_talla', 'regalo_notas',
  ];
  const updates = [];
  const values = [];

  fields.forEach(f => {
    if (req.body[f] !== undefined) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  });

  if (updates.length === 0) return res.status(400).json({ error: 'Sin datos para actualizar.' });

  values.push(req.params.id);
  db.prepare(`UPDATE beneficiaries SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  res.json({ message: 'Beneficiario actualizado.' });
});

// POST /api/beneficiaries/:id/photo
router.post('/:id/photo', authMiddleware, uploadPhoto.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se subió ninguna foto.' });
  const photoPath = `/archivos/fotos/${req.file.filename}`;
  db.prepare('UPDATE beneficiaries SET photo_path = ? WHERE id = ?').run(photoPath, req.params.id);
  res.json({ photo_path: photoPath });
});

// DELETE /api/beneficiaries/:id
router.delete('/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM beneficiaries WHERE id = ?').run(req.params.id);
  res.json({ message: 'Beneficiario eliminado.' });
});

// POST /api/beneficiaries/importar-excel
router.post('/importar-excel', authMiddleware, requireRole('superadmin', 'directora'), uploadExcel.single('excel'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Se requiere un archivo Excel.' });

  let workbook;
  try {
    workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
  } catch (e) {
    return res.status(400).json({ error: 'No se pudo leer el archivo Excel.' });
  }

  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: false });

  if (rows.length === 0) return res.status(400).json({ error: 'El archivo está vacío o sin datos.' });

  const { tutor_id } = req.body;
  const tutorId = tutor_id ? parseInt(tutor_id) : null;

  function findCol(row, candidates) {
    for (const k of Object.keys(row)) {
      if (candidates.some(c => k.toLowerCase().trim().includes(c))) return row[k];
    }
    return null;
  }

  const creados = [];
  const errores = [];
  const omitidos = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;

    const rawNombre = findCol(row, ['nombre', 'name', 'apellido']);
    const rawCodigo = findCol(row, ['codigo', 'code', 'cod']);
    const rawFecha = findCol(row, ['nacimiento', 'birth', 'fecha']);
    const rawGenero = findCol(row, ['genero', 'sexo', 'gender', 'sex']);

    if (!rawNombre) {
      omitidos.push({ fila: rowNum, razon: 'Sin nombre' });
      continue;
    }

    const nombreCompleto = String(rawNombre).trim();
    const partes = nombreCompleto.split(/\s+/);
    const first_name = partes.slice(0, Math.ceil(partes.length / 2)).join(' ');
    const last_name = partes.slice(Math.ceil(partes.length / 2)).join(' ') || first_name;

    const birth_date = parseExcelDate(rawFecha);
    const gender = parseGenero(rawGenero);

    if (rawCodigo) {
      const codigoStr = String(rawCodigo).trim();
      const existing = db.prepare('SELECT id FROM beneficiaries WHERE code = ?').get(codigoStr);
      if (existing) {
        omitidos.push({ fila: rowNum, nombre: nombreCompleto, razon: `Código ${codigoStr} ya existe` });
        continue;
      }
    }

    try {
      const code = rawCodigo ? String(rawCodigo).trim() : generateCode();
      db.prepare(`
        INSERT INTO beneficiaries (code, first_name, last_name, birth_date, gender, tutor_id, status)
        VALUES (?, ?, ?, ?, ?, ?, 'activo')
      `).run(code, first_name, last_name, birth_date || null, gender, tutorId);
      creados.push({ nombre: nombreCompleto, code, birth_date, gender });
    } catch (e) {
      errores.push({ fila: rowNum, nombre: nombreCompleto, razon: e.message });
    }
  }

  res.json({
    total_filas: rows.length,
    creados: creados.length,
    omitidos: omitidos.length,
    errores: errores.length,
    detalle_creados: creados,
    detalle_errores: errores,
    detalle_omitidos: omitidos,
  });
});

module.exports = router;
