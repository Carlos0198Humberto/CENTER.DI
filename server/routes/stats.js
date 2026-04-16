const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/stats — estadísticas generales del dashboard
router.get('/', (req, res) => {
  try {
    const role = req.user.role;

    // Beneficiarios
    const benActivos = db.prepare("SELECT COUNT(*) as c FROM beneficiaries WHERE status='activo'").get()?.c || 0;
    const benTotal   = db.prepare("SELECT COUNT(*) as c FROM beneficiaries").get()?.c || 0;

    // Staff activo
    const staffActivo = db.prepare("SELECT COUNT(*) as c FROM users WHERE status='activo'").get()?.c || 0;
    const tutoresActivos = db.prepare("SELECT COUNT(*) as c FROM users WHERE status='activo' AND role='tutor'").get()?.c || 0;

    // Tickets pendientes
    const ticketsPendientes = db.prepare("SELECT COUNT(*) as c FROM tickets WHERE status='pendiente'").get()?.c || 0;

    // Permisos pendientes (para directora/admin)
    const permisosPendientes = db.prepare("SELECT COUNT(*) as c FROM permisos_empleados WHERE estado='pendiente'").get()?.c || 0;

    // Cumpleaños próximos (próximos 7 días)
    const hoy = new Date();
    const cumpleanos = [];
    for (let i = 0; i <= 7; i++) {
      const d = new Date(hoy);
      d.setDate(d.getDate() + i);
      const mes = String(d.getMonth() + 1).padStart(2, '0');
      const dia = String(d.getDate()).padStart(2, '0');
      const found = db.prepare(`
        SELECT first_name, last_name, birth_date FROM beneficiaries
        WHERE status='activo' AND birth_date IS NOT NULL
          AND strftime('%m-%d', birth_date) = ?
      `).all(`${mes}-${dia}`);
      found.forEach(b => cumpleanos.push({ ...b, dias: i }));
    }

    // Asistencia del mes actual
    const now = new Date();
    const asistMes = db.prepare(`
      SELECT COUNT(*) as c FROM asistencia WHERE anio=? AND mes=? AND estado='presente'
    `).get(now.getFullYear(), now.getMonth() + 1)?.c || 0;

    // Actividad reciente (últimas 5 acciones)
    const actividad = db.prepare(`
      SELECT al.*, u.name as user_name FROM activity_log al
      LEFT JOIN users u ON u.id = al.user_id
      ORDER BY al.timestamp DESC LIMIT 8
    `).all();

    // Horario de hoy
    const diaSemana = hoy.getDay() === 0 ? 7 : hoy.getDay(); // 1=Lunes...7=Dom
    const horarioHoy = db.prepare(
      "SELECT * FROM horario_semanal WHERE dia_semana=? AND activo=1 ORDER BY hora_inicio ASC"
    ).all(diaSemana);

    res.json({
      benActivos,
      benTotal,
      staffActivo,
      tutoresActivos,
      ticketsPendientes,
      permisosPendientes,
      cumpleanos,
      asistMes,
      actividad,
      horarioHoy,
    });
  } catch (e) {
    console.error('Stats error:', e.message);
    res.status(500).json({ error: 'Error al obtener estadísticas.' });
  }
});

module.exports = router;
