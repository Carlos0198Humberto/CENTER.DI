/**
 * Módulo Cocina — Rutas API
 * Gestión de pedidos de insumos, menú semanal y fotos de entregas de alimentos.
 */
const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// ── Multer para fotos de entrega ──────────────────────────────────────────────
const uploadFoto = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      let base;
      try { const e = require('electron'); base = e.app?.getPath('userData'); } catch {}
      const dir = base
        ? path.join(base, 'datos/fotos_cocina')
        : path.join(__dirname, '../../datos/fotos_cocina');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      cb(null, `cocina_${Date.now()}${path.extname(file.originalname)}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Solo se permiten imágenes'));
  },
});

// ══════════════════════════════════════════════════════════════════════════════
// CATÁLOGO DE INSUMOS
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/cocina/insumos — lista completa del catálogo
router.get('/insumos', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT * FROM cocina_insumos ORDER BY categoria, nombre
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cocina/insumos — agregar nuevo insumo al catálogo
router.post('/insumos', authMiddleware, (req, res) => {
  const { nombre, categoria, unidad } = req.body;
  if (!nombre || !categoria) return res.status(400).json({ error: 'nombre y categoría requeridos' });
  try {
    const r = db.prepare(`
      INSERT INTO cocina_insumos (nombre, categoria, unidad) VALUES (?, ?, ?)
    `).run(nombre.trim(), categoria.trim(), unidad || 'unidades');
    res.status(201).json({ id: r.lastInsertRowid, message: 'Insumo agregado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/cocina/insumos/:id
router.delete('/insumos/:id', authMiddleware, (req, res) => {
  db.prepare('UPDATE cocina_insumos SET activo = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Insumo ocultado del catálogo' });
});

// ══════════════════════════════════════════════════════════════════════════════
// PEDIDOS DE INSUMOS
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/cocina/pedidos — lista de todos los pedidos
router.get('/pedidos', authMiddleware, (req, res) => {
  try {
    const pedidos = db.prepare(`
      SELECT p.*,
             u1.name as registrado_nombre,
             u2.name as aprobado_nombre
      FROM cocina_pedidos p
      LEFT JOIN users u1 ON u1.id = p.registrado_por
      LEFT JOIN users u2 ON u2.id = p.aprobado_por
      ORDER BY p.created_at DESC
    `).all();
    res.json(pedidos);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cocina/pedidos/:id — detalle de un pedido con sus ítems
router.get('/pedidos/:id', authMiddleware, (req, res) => {
  try {
    const pedido = db.prepare(`
      SELECT p.*,
             u1.name as registrado_nombre,
             u2.name as aprobado_nombre
      FROM cocina_pedidos p
      LEFT JOIN users u1 ON u1.id = p.registrado_por
      LEFT JOIN users u2 ON u2.id = p.aprobado_por
      WHERE p.id = ?
    `).get(req.params.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    const items = db.prepare(`
      SELECT * FROM cocina_pedido_items WHERE pedido_id = ? ORDER BY categoria, nombre
    `).all(req.params.id);

    const fotos = db.prepare(`
      SELECT f.*, u.name as registrado_nombre
      FROM cocina_fotos f
      LEFT JOIN users u ON u.id = f.registrado_por
      WHERE f.pedido_id = ?
      ORDER BY f.fecha DESC
    `).all(req.params.id);

    res.json({ ...pedido, items, fotos });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cocina/pedidos — crear nuevo pedido
router.post('/pedidos', authMiddleware, (req, res) => {
  const { titulo, fecha_pedido, fecha_compra, periodo, observaciones, items } = req.body;
  try {
    const r = db.prepare(`
      INSERT INTO cocina_pedidos (titulo, fecha_pedido, fecha_compra, periodo, observaciones, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      titulo || null,
      fecha_pedido || new Date().toISOString().split('T')[0],
      fecha_compra || null,
      periodo || null,
      observaciones || null,
      req.user.id
    );
    const pedidoId = r.lastInsertRowid;

    // Insertar ítems del pedido
    if (Array.isArray(items) && items.length > 0) {
      const insertItem = db.prepare(`
        INSERT INTO cocina_pedido_items (pedido_id, insumo_id, nombre, categoria, unidad, cantidad, observacion)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      db.exec('BEGIN TRANSACTION');
      try {
        items.forEach(it => {
          if (it.cantidad > 0) {
            insertItem.run(
              pedidoId,
              it.insumo_id || null,
              it.nombre,
              it.categoria || '',
              it.unidad || 'unidades',
              parseFloat(it.cantidad) || 0,
              it.observacion || null
            );
          }
        });
        db.exec('COMMIT');
      } catch (txErr) {
        db.exec('ROLLBACK');
        throw txErr;
      }
    }

    res.status(201).json({ id: pedidoId, message: 'Pedido creado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /api/cocina/pedidos/:id — actualizar estado o datos del pedido
router.put('/pedidos/:id', authMiddleware, (req, res) => {
  const { titulo, fecha_compra, periodo, estado, observaciones, aprobado_por } = req.body;
  try {
    db.prepare(`
      UPDATE cocina_pedidos
      SET titulo = COALESCE(?, titulo),
          fecha_compra = COALESCE(?, fecha_compra),
          periodo = COALESCE(?, periodo),
          estado = COALESCE(?, estado),
          observaciones = COALESCE(?, observaciones),
          aprobado_por = COALESCE(?, aprobado_por)
      WHERE id = ?
    `).run(titulo || null, fecha_compra || null, periodo || null,
           estado || null, observaciones || null,
           aprobado_por || null, req.params.id);
    res.json({ message: 'Pedido actualizado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/cocina/pedidos/:id
router.delete('/pedidos/:id', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM cocina_pedidos WHERE id = ?').run(req.params.id);
  res.json({ message: 'Pedido eliminado' });
});

// ══════════════════════════════════════════════════════════════════════════════
// MENÚ SEMANAL
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/cocina/menu?semana_inicio= — obtener menú de una semana
router.get('/menu', authMiddleware, (req, res) => {
  const { semana_inicio } = req.query;
  try {
    let sql = `
      SELECT m.*, u.name as registrado_nombre
      FROM cocina_menu m
      LEFT JOIN users u ON u.id = m.registrado_por
    `;
    const params = [];
    if (semana_inicio) { sql += ' WHERE m.semana_inicio = ?'; params.push(semana_inicio); }
    sql += ' ORDER BY m.semana_inicio DESC, m.dia, m.tiempo';
    res.json(db.prepare(sql).all(...params));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/cocina/menu/semanas — lista de semanas con menú registrado
router.get('/menu/semanas', authMiddleware, (req, res) => {
  try {
    const semanas = db.prepare(`
      SELECT DISTINCT semana_inicio, semana_fin, COUNT(*) as total_platos
      FROM cocina_menu
      GROUP BY semana_inicio
      ORDER BY semana_inicio DESC
      LIMIT 20
    `).all();
    res.json(semanas);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cocina/menu — guardar menú de una semana (reemplaza si ya existe)
router.post('/menu', authMiddleware, (req, res) => {
  const { semana_inicio, semana_fin, entradas } = req.body;
  if (!semana_inicio || !Array.isArray(entradas) || entradas.length === 0) {
    return res.status(400).json({ error: 'semana_inicio y entradas son requeridos' });
  }
  try {
    // Borrar entradas previas de esa semana
    db.prepare('DELETE FROM cocina_menu WHERE semana_inicio = ?').run(semana_inicio);

    // Insertar nuevas entradas
    const insert = db.prepare(`
      INSERT INTO cocina_menu (semana_inicio, semana_fin, dia, tiempo, descripcion, registrado_por)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    db.exec('BEGIN TRANSACTION');
    try {
      entradas.forEach(e => {
        if (e.descripcion?.trim()) {
          insert.run(semana_inicio, semana_fin || null, e.dia, e.tiempo, e.descripcion.trim(), req.user.id);
        }
      });
      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }
    res.status(201).json({ message: 'Menú guardado' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/cocina/menu/:semana_inicio — borrar menú de una semana
router.delete('/menu/:semana_inicio', authMiddleware, (req, res) => {
  db.prepare('DELETE FROM cocina_menu WHERE semana_inicio = ?').run(req.params.semana_inicio);
  res.json({ message: 'Menú eliminado' });
});

// ══════════════════════════════════════════════════════════════════════════════
// FOTOS DE ENTREGAS DE ALIMENTOS
// ══════════════════════════════════════════════════════════════════════════════

// GET /api/cocina/fotos — lista de fotos de entregas
router.get('/fotos', authMiddleware, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT f.*, u.name as registrado_nombre,
             p.titulo as pedido_titulo, p.fecha_compra
      FROM cocina_fotos f
      LEFT JOIN users u ON u.id = f.registrado_por
      LEFT JOIN cocina_pedidos p ON p.id = f.pedido_id
      ORDER BY f.fecha DESC, f.created_at DESC
    `).all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/cocina/fotos — subir foto de entrega
router.post('/fotos', authMiddleware, uploadFoto.single('foto'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Foto requerida' });
  const { pedido_id, fecha, observaciones } = req.body;
  try {
    const fotoPath = `/archivos/fotos_cocina/${req.file.filename}`;
    const r = db.prepare(`
      INSERT INTO cocina_fotos (pedido_id, foto_path, fecha, observaciones, registrado_por)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      pedido_id ? parseInt(pedido_id) : null,
      fotoPath,
      fecha || new Date().toISOString().split('T')[0],
      observaciones || null,
      req.user.id
    );

    // Si hay un pedido asociado, marcarlo como 'comprado'
    if (pedido_id) {
      db.prepare("UPDATE cocina_pedidos SET estado = 'comprado' WHERE id = ? AND estado = 'aprobado'")
        .run(parseInt(pedido_id));
    }

    res.status(201).json({ id: r.lastInsertRowid, foto_path: fotoPath, message: 'Foto guardada' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/cocina/fotos/:id
router.delete('/fotos/:id', authMiddleware, (req, res) => {
  const foto = db.prepare('SELECT foto_path FROM cocina_fotos WHERE id = ?').get(req.params.id);
  if (foto) {
    // Intentar borrar archivo físico
    try {
      let base;
      try { const e = require('electron'); base = e.app?.getPath('userData'); } catch {}
      const dir = base ? path.join(base, 'datos') : path.join(__dirname, '../../datos');
      const filePath = path.join(dir, foto.foto_path.replace('/archivos/', ''));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (_) {}
    db.prepare('DELETE FROM cocina_fotos WHERE id = ?').run(req.params.id);
  }
  res.json({ message: 'Foto eliminada' });
});

module.exports = router;
