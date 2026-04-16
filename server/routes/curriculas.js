const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { authMiddleware } = require('../middleware/auth');
const db = require('../database');

// Ruta raíz de las currículas — busca en varios lugares
function getCurriculasPath() {
  const candidates = [];

  // 1) En producción Electron: junto al ejecutable (más común)
  try {
    if (process.execPath) {
      const execDir = path.dirname(process.execPath);
      candidates.push(path.join(execDir, 'Curriculas'));
      candidates.push(path.join(execDir, 'resources', 'Curriculas'));
    }
  } catch {}

  // 2) userData de Electron
  try {
    const electron = require('electron');
    const userData = electron.app?.getPath('userData');
    if (userData) candidates.push(path.join(userData, 'Curriculas'));
    // junto a datos/
    const appPath = electron.app?.getAppPath?.();
    if (appPath) {
      candidates.push(path.join(appPath, '..', 'Curriculas'));
      candidates.push(path.join(appPath, '..', '..', 'Curriculas'));
    }
  } catch {}

  // 3) Relativo al código fuente (dev y fallback)
  candidates.push(path.join(__dirname, '../../Curriculas'));
  candidates.push(path.join(process.cwd(), 'Curriculas'));

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  // devolver el path dev aunque no exista (para el mensaje de error correcto)
  return path.join(__dirname, '../../Curriculas');
}

// Mapeo tutor → grupos permitidos
function getGruposPermitidos(user) {
  const role = user.role;
  // Roles con acceso total
  if (['superadmin', 'directora', 'doctora', 'laboratorista', 'psicologa', 'nutricionista'].includes(role)) return null;
  if (role === 'tutor') {
    const u = (user.username || '').toLowerCase();
    if (u === 'esperanza') return ['3-5', '6-8', '3'];
    if (u === 'william')   return ['9-11', '9'];
    if (u === 'alisson')   return ['12-14', '12'];
    if (u === 'eunice')    return ['15-18', '15', '19-22', '19'];
    return []; // tutor sin grupo asignado
  }
  return null; // cualquier otro rol ve todo
}

function carpetaPermitida(nombreCarpeta, grupos) {
  if (!grupos) return true;
  if (grupos.length === 0) return false;
  return grupos.some(g => nombreCarpeta.includes(g));
}

// Listar árbol de archivos recursivamente
function listarArbol(dirPath, grupos, relBase = '') {
  const result = [];
  if (!fs.existsSync(dirPath)) return result;
  let entries;
  try { entries = fs.readdirSync(dirPath, { withFileTypes: true }); }
  catch { return result; }

  for (const entry of entries) {
    // Separador siempre '/' para consistencia frontend↔backend
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      // Solo filtrar en el nivel raíz (grupos)
      if (relBase === '' && !carpetaPermitida(entry.name, grupos)) continue;
      const children = listarArbol(path.join(dirPath, entry.name), null, relPath);
      result.push({ type: 'folder', name: entry.name, path: relPath, children });
    } else {
      const ext = path.extname(entry.name).slice(1).toLowerCase();
      if (['pptx', 'pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg'].includes(ext)) {
        result.push({ type: 'file', name: entry.name, path: relPath, ext });
      }
    }
  }
  return result.sort((a, b) => {
    if (a.type === b.type) return a.name.localeCompare(b.name, 'es', { numeric: true });
    return a.type === 'folder' ? -1 : 1;
  });
}

// GET /api/curriculas/arbol
router.get('/arbol', authMiddleware, (req, res) => {
  try {
    const base = getCurriculasPath();
    const grupos = getGruposPermitidos(req.user);
    const arbol = listarArbol(base, grupos);
    res.json({ arbol, base_exists: fs.existsSync(base), base_path: base });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Función para obtener MIME type por extensión
function getMimeType(ext) {
  const map = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
  };
  return map[ext] || 'application/octet-stream';
}

// GET /api/curriculas/archivo?path=...  → descarga el archivo
// GET /api/curriculas/archivo?path=...&view=1  → vista inline (PDF/imagen)
router.get('/archivo', authMiddleware, (req, res) => {
  try {
    const filePath = req.query.path;
    const viewInline = req.query.view === '1';
    if (!filePath) return res.status(400).json({ error: 'path requerido' });

    const base = getCurriculasPath();

    // Normalizar separadores (el frontend siempre manda '/')
    const normalizedFile = filePath.split('/').join(path.sep);
    const fullPath = path.normalize(path.join(base, normalizedFile));
    const normalizedBase = path.normalize(base);

    // Seguridad: evitar path traversal
    if (!fullPath.startsWith(normalizedBase + path.sep) && fullPath !== normalizedBase) {
      return res.status(403).json({ error: 'Acceso denegado' });
    }

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: `Archivo no encontrado: ${fullPath}` });
    }

    // Verificar permiso del tutor (solo primer segmento = carpeta raíz)
    const grupos = getGruposPermitidos(req.user);
    if (grupos !== null) {
      const rootFolder = filePath.split('/')[0];
      if (!carpetaPermitida(rootFolder, grupos)) {
        return res.status(403).json({ error: 'Sin acceso a este grupo' });
      }
    }

    const fileName = path.basename(fullPath);
    const ext = path.extname(fileName).slice(1).toLowerCase();
    const mimeType = getMimeType(ext);

    if (viewInline) {
      // Vista inline: abrir en el navegador (PDFs e imágenes)
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(fileName)}"`);
      res.setHeader('Access-Control-Allow-Origin', '*');
      fs.createReadStream(fullPath).pipe(res);
    } else {
      // Descarga normal
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
      res.download(fullPath, fileName);
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Planificación de semanas: asignar archivo a semana 1-4 ─────────────────────
// Usa la tabla `curricula` existente (file_path se guarda en leccion_num)

// GET /api/curriculas/planificacion?anio=&mes=
router.get('/planificacion', authMiddleware, (req, res) => {
  const { anio, mes } = req.query;
  try {
    const rows = db.prepare(`
      SELECT id, tutor_id, anio, mes, semana, leccion_num as file_path, nombre_leccion
      FROM curricula
      WHERE tutor_id = ?
        ${anio ? 'AND anio = ?' : ''}
        ${mes  ? 'AND mes = ?' : ''}
        AND leccion_num IS NOT NULL
      ORDER BY semana, created_at
    `).all(...[req.user.id, ...(anio ? [parseInt(anio)] : []), ...(mes ? [parseInt(mes)] : [])]);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /api/curriculas/planificacion — asignar archivo a semana
router.post('/planificacion', authMiddleware, (req, res) => {
  const { file_path, nombre_leccion, semana, anio, mes } = req.body;
  if (!file_path || !semana || !anio || !mes) return res.status(400).json({ error: 'Faltan campos' });
  try {
    // Upsert: si ya existe para ese file_path+mes+anio+tutor, actualizar semana
    const existente = db.prepare(`
      SELECT id FROM curricula
      WHERE tutor_id = ? AND leccion_num = ? AND anio = ? AND mes = ?
    `).get(req.user.id, file_path, parseInt(anio), parseInt(mes));

    if (existente) {
      db.prepare(`UPDATE curricula SET semana = ? WHERE id = ?`).run(parseInt(semana), existente.id);
      res.json({ id: existente.id, updated: true });
    } else {
      const r = db.prepare(`
        INSERT INTO curricula (tutor_id, anio, mes, semana, leccion_num, nombre_leccion)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(req.user.id, parseInt(anio), parseInt(mes), parseInt(semana), file_path, nombre_leccion || file_path);
      res.status(201).json({ id: r.lastInsertRowid, created: true });
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// DELETE /api/curriculas/planificacion/:id — quitar asignación de semana
router.delete('/planificacion/:id', authMiddleware, (req, res) => {
  try {
    db.prepare(`DELETE FROM curricula WHERE id = ? AND tutor_id = ?`).run(parseInt(req.params.id), req.user.id);
    res.json({ message: 'Asignación eliminada' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
