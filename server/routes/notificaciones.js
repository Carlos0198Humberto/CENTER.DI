const express = require('express');
const router = express.Router();
const db = require('../database');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// GET /api/notificaciones
// Retorna lista de alertas del sistema según el rol del usuario
router.get('/', (req, res) => {
  const user = req.user;
  const notificaciones = [];
  const hoy = new Date();
  const hace6Meses = new Date(hoy - 180 * 24 * 3600 * 1000).toISOString().split('T')[0];
  const hace3Meses = new Date(hoy - 90  * 24 * 3600 * 1000).toISOString().split('T')[0];
  const anioActual = hoy.getFullYear().toString();

  // Determinar si filtrar por tutor — nunca interpolar user.id en el SQL
  const isTutor = user.role === 'tutor';
  const tutorClause = isTutor ? 'AND b.tutor_id = ?' : '';

  // Helper: arma el array de parámetros opcionales para el filtro de tutor
  // seguido de los parámetros fijos de la query.
  function params(...fixed) {
    return isTutor ? [user.id, ...fixed] : [...fixed];
  }

  // 1. Beneficiarios sin chequeo médico en +6 meses
  try {
    const sinChequeo = db.prepare(`
      SELECT COUNT(*) as total FROM beneficiaries b
      LEFT JOIN (
        SELECT beneficiario_id, MAX(fecha_chequeo_medico) as ultimo
        FROM indicadores_salud GROUP BY beneficiario_id
      ) i ON i.beneficiario_id = b.id
      WHERE b.status = 'activo' ${tutorClause}
      AND (i.ultimo IS NULL OR i.ultimo < ?)
    `).get(...params(hace6Meses));

    if (sinChequeo.total > 0) {
      notificaciones.push({
        tipo: 'chequeo_medico',
        nivel: 'warning',
        titulo: 'Chequeos médicos pendientes',
        mensaje: `${sinChequeo.total} beneficiario(s) sin chequeo médico en los últimos 6 meses.`,
        cantidad: sinChequeo.total,
        ruta: '/archivero',
      });
    }
  } catch {}

  // 2. Beneficiarios sin indicadores de salud
  try {
    const sinIndicadores = db.prepare(`
      SELECT COUNT(*) as total FROM beneficiaries b
      LEFT JOIN indicadores_salud i ON i.beneficiario_id = b.id
      WHERE b.status = 'activo' ${tutorClause}
      AND i.id IS NULL
    `).get(...params());

    if (sinIndicadores.total > 0) {
      notificaciones.push({
        tipo: 'indicadores_vacios',
        nivel: 'info',
        titulo: 'Indicadores de salud sin llenar',
        mensaje: `${sinIndicadores.total} beneficiario(s) sin ningún registro de indicadores de salud.`,
        cantidad: sinIndicadores.total,
        ruta: '/archivero',
      });
    }
  } catch {}

  // 3. Beneficiarios sin regalo regular en +3 meses
  try {
    const sinRegalo = db.prepare(`
      SELECT COUNT(*) as total FROM beneficiaries b
      LEFT JOIN (
        SELECT beneficiario_id, MAX(fecha) as ultimo FROM beneficios
        WHERE tipo = 'regalo_regular' GROUP BY beneficiario_id
      ) bf ON bf.beneficiario_id = b.id
      WHERE b.status = 'activo' ${tutorClause}
      AND (bf.ultimo IS NULL OR bf.ultimo < ?)
    `).get(...params(hace3Meses));

    if (sinRegalo.total > 0) {
      notificaciones.push({
        tipo: 'regalo_pendiente',
        nivel: 'info',
        titulo: 'Regalos regulares pendientes',
        mensaje: `${sinRegalo.total} beneficiario(s) sin regalo regular en los últimos 3 meses.`,
        cantidad: sinRegalo.total,
        ruta: '/beneficios',
      });
    }
  } catch {}

  // 4. Beneficiarios sin foto de actualización en +6 meses
  try {
    const sinFoto = db.prepare(`
      SELECT COUNT(*) as total FROM beneficiaries b
      LEFT JOIN (
        SELECT beneficiario_id, MAX(fecha) as ultima FROM fotografias
        WHERE tipo = 'actualizacion' GROUP BY beneficiario_id
      ) f ON f.beneficiario_id = b.id
      WHERE b.status = 'activo' ${tutorClause}
      AND (f.ultima IS NULL OR f.ultima < ?)
    `).get(...params(hace6Meses));

    if (sinFoto.total > 0) {
      notificaciones.push({
        tipo: 'foto_pendiente',
        nivel: 'info',
        titulo: 'Fotos de actualización pendientes',
        mensaje: `${sinFoto.total} beneficiario(s) sin foto de actualización en los últimos 6 meses.`,
        cantidad: sinFoto.total,
        ruta: '/fotografias',
      });
    }
  } catch {}

  // 5. Beneficiarios sin escolaridad registrada este año
  try {
    const sinEscolaridad = db.prepare(`
      SELECT COUNT(*) as total FROM beneficiaries b
      LEFT JOIN escolaridad e ON e.beneficiario_id = b.id AND e.periodo = ?
      WHERE b.status = 'activo' ${tutorClause}
      AND e.id IS NULL
    `).get(...(isTutor ? [anioActual, user.id] : [anioActual]));

    if (sinEscolaridad.total > 0) {
      notificaciones.push({
        tipo: 'escolaridad_pendiente',
        nivel: 'info',
        titulo: 'Escolaridad sin registrar',
        mensaje: `${sinEscolaridad.total} beneficiario(s) sin registro de escolaridad para ${anioActual}.`,
        cantidad: sinEscolaridad.total,
        ruta: '/archivero',
      });
    }
  } catch {}

  // 6. Tickets pendientes (solo admin/directora)
  if (user.role === 'superadmin' || user.role === 'directora') {
    try {
      const ticketsPendientes = db.prepare(
        "SELECT COUNT(*) as total FROM tickets WHERE status = 'pendiente'"
      ).get();
      if (ticketsPendientes.total > 0) {
        notificaciones.push({
          tipo: 'tickets_pendientes',
          nivel: 'warning',
          titulo: 'Tickets de materiales pendientes',
          mensaje: `${ticketsPendientes.total} ticket(s) esperando revisión.`,
          cantidad: ticketsPendientes.total,
          ruta: '/tickets',
        });
      }
    } catch {}
  }

  // 7. Día 26 → notificación de pago de cheque
  try {
    if (hoy.getDate() === 26) {
      notificaciones.push({
        tipo: 'dia_pago',
        nivel: 'success',
        titulo: '💰 Hoy es tu fecha de pago',
        mensaje: 'Hoy es día 26 — se te entregará tu cheque de salario. ¡Gracias por tu dedicación!',
        icono: '💰',
        prioridad: true,
      });
    }
  } catch {}

  // 8. Cumpleaños del usuario logueado
  try {
    const userFull = db.prepare("SELECT birth_date, name FROM users WHERE id = ?").get(user.id);
    if (userFull?.birth_date) {
      const [, mes_nac, dia_nac] = userFull.birth_date.split('-');
      if (Number(mes_nac) === hoy.getMonth() + 1 && Number(dia_nac) === hoy.getDate()) {
        const nombreCorto = userFull.name?.split(' ')[0] || 'amigo/a';
        notificaciones.push({
          tipo: 'cumpleanos_usuario',
          nivel: 'special',
          titulo: `🎂 ¡Feliz cumpleaños, ${nombreCorto}!`,
          mensaje: `Hoy es tu día especial. El equipo del CDI "Sueño de Amor" te agradece profundamente tu dedicación y amor por los niños. ¡Que Dios te llene de bendiciones!`,
          icono: '🎂',
          prioridad: true,
        });
      }
    }
  } catch {}

  // 9. Día de limpieza asignado
  try {
    const hoyDow = hoy.getDay(); // 0=Dom, 1=Lun ... 6=Sab
    const asignacion = db.prepare(`
      SELECT la.*, u.name
      FROM limpieza_asignaciones la
      JOIN users u ON u.id = la.user_id
      WHERE la.user_id = ? AND la.dia_semana = ? AND la.activo = 1
    `).get(user.id, hoyDow);

    if (asignacion) {
      const fechaHoy = hoy.toISOString().split('T')[0];
      const yaCompletado = db.prepare(
        "SELECT id FROM limpieza_registro WHERE user_id = ? AND fecha = ? AND completado = 1"
      ).get(user.id, fechaHoy);

      if (!yaCompletado) {
        const DIAS_STR = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
        notificaciones.push({
          tipo: 'limpieza',
          nivel: 'info',
          titulo: '🧹 Hoy te toca limpieza',
          mensaje: `Hoy ${DIAS_STR[hoyDow]} es tu día de limpieza asignado en el CDI.${asignacion.notas ? ' Nota: ' + asignacion.notas : ''}`,
          icono: '🧹',
          prioridad: true,
          accion: 'marcar-limpieza',
        });
      }
    }
  } catch {}

  // 10. Inicio de semana → recordatorio de planificación (lunes)
  try {
    if (hoy.getDay() === 1 && ['tutor','superadmin','directora'].includes(user.role)) {
      notificaciones.push({
        tipo: 'planificacion_semana',
        nivel: 'info',
        titulo: '📋 ¡Inicio de semana!',
        mensaje: '¿Ya guardaste tu planificación semanal? Recuerda revisar tu agenda y actualizar los materiales que necesitas.',
        icono: '📋',
        ruta: '/planificacion',
      });
    }
  } catch {}

  res.json(notificaciones);
});

module.exports = router;
