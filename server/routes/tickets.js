const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware, requireRole } = require('../middleware/auth');

function isTicketPeriodOpen() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/El_Salvador' }));
  return now.getDate() >= 1 && now.getDate() <= 5;
}

// GET /api/tickets
router.get('/', authMiddleware, (req, res) => {
  const { month, year, status, tutor_id } = req.query;
  let query = `
    SELECT t.*, u.name as tutor_name
    FROM tickets t
    LEFT JOIN users u ON t.tutor_id = u.id
    WHERE 1=1
  `;
  const params = [];

  // Los tutores solo ven sus propios tickets
  if (req.user.role === 'tutor') {
    query += ' AND t.tutor_id = ?';
    params.push(req.user.id);
  } else if (tutor_id) {
    query += ' AND t.tutor_id = ?';
    params.push(tutor_id);
  }

  if (month) { query += ' AND t.month = ?'; params.push(month); }
  if (year) { query += ' AND t.year = ?'; params.push(year); }
  if (status) { query += ' AND t.status = ?'; params.push(status); }

  query += ' ORDER BY t.created_at DESC';
  const rows = db.prepare(query).all(...params);

  const result = rows.map(r => ({
    ...r,
    materials: (() => { try { return JSON.parse(r.materials_json); } catch { return []; } })(),
  }));
  res.json(result);
});

// GET /api/tickets/:id
router.get('/:id', authMiddleware, (req, res) => {
  const ticket = db.prepare(`
    SELECT t.*, u.name as tutor_name FROM tickets t
    LEFT JOIN users u ON t.tutor_id = u.id
    WHERE t.id = ?
  `).get(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado.' });
  res.json({ ...ticket, materials: JSON.parse(ticket.materials_json || '[]') });
});

// POST /api/tickets — crear ticket (solo tutores)
router.post('/', authMiddleware, requireRole('tutor', 'superadmin'), (req, res) => {
  if (req.user.role === 'tutor' && !isTicketPeriodOpen()) {
    return res.status(400).json({
      error: 'El período de solicitud cerró. Los tickets se reciben del 1 al 5 de cada mes.',
    });
  }

  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/El_Salvador' }));
  const month = req.body.month || (now.getMonth() + 1);
  const year = req.body.year || now.getFullYear();
  const tutor_id = req.user.role === 'tutor' ? req.user.id : req.body.tutor_id;

  // Verificar ticket duplicado del mes
  const existing = db.prepare(
    "SELECT id FROM tickets WHERE tutor_id = ? AND month = ? AND year = ? AND status NOT IN ('rechazado')"
  ).get(tutor_id, month, year);
  if (existing) {
    return res.status(400).json({ error: 'Ya tienes un ticket activo para este mes.' });
  }

  const { materials } = req.body;
  if (!materials || !materials.length) {
    return res.status(400).json({ error: 'Debes agregar al menos un material.' });
  }

  const result = db.prepare(`
    INSERT INTO tickets (tutor_id, month, year, materials_json, status)
    VALUES (?, ?, ?, ?, 'pendiente')
  `).run(tutor_id, month, year, JSON.stringify(materials));

  res.status(201).json({ id: result.lastInsertRowid, message: 'Solicitud enviada correctamente.' });
});

// PUT /api/tickets/:id/status — cambiar estado (directora/superadmin)
router.put('/:id/status', authMiddleware, requireRole('superadmin', 'directora'), (req, res) => {
  const { status, director_observations } = req.body;
  const validStatus = ['pendiente', 'en_revision', 'aprobado', 'rechazado'];
  if (!validStatus.includes(status)) {
    return res.status(400).json({ error: 'Estado inválido.' });
  }
  if (status === 'rechazado' && !director_observations) {
    return res.status(400).json({ error: 'Debes ingresar una observación al rechazar un ticket.' });
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE tickets SET status = ?, director_observations = ?, updated_at = ? WHERE id = ?
  `).run(status, director_observations || null, now, req.params.id);

  res.json({ message: 'Estado actualizado.' });
});

// GET /api/tickets/period/status — estado del período actual
router.get('/period/status', authMiddleware, (req, res) => {
  const open = isTicketPeriodOpen();
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/El_Salvador' }));
  res.json({
    open,
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    message: open
      ? `Período abierto — puedes enviar tu solicitud hasta el día 5`
      : `El período cerró. Los tickets se reciben del 1 al 5 de cada mes`,
  });
});

module.exports = router;
