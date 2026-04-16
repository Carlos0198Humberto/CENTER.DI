import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import toast from 'react-hot-toast';
import {
  FolderOpen, Ticket, Users, Wifi, RefreshCw,
  Clock, CheckCircle2, AlertCircle, CalendarDays,
  Baby, FileText, Activity, ClipboardList, TrendingUp,
  PartyPopper, BookOpen, Utensils, Brain, X,
  Gift, CreditCard,
} from 'lucide-react';
import Spinner from '../../components/ui/Spinner';

// ─── Tarjeta de IP / QR ──────────────────────────────────────────────────────
function IPCard() {
  const [info, setInfo] = useState(null);
  const [qr, setQr]   = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/system/info').then(setInfo).catch(() => {});
  }, []);

  const loadQr = async () => {
    setLoading(true);
    try { const d = await api.get('/system/qr'); setQr(d); }
    finally { setLoading(false); }
  };

  if (!info) return null;
  return (
    <div className="card border-l-4 border-l-accent-500 flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          <Wifi className="h-5 w-5 text-accent-500" />
          <span className="font-bold text-slate-700">Acceso desde celular</span>
        </div>
        <div className="bg-slate-800 text-green-400 font-mono text-sm px-4 py-2 rounded-lg inline-block">
          {info.url}
        </div>
        <p className="text-xs text-slate-500 mt-2">Escribe esta dirección en el navegador del celular (misma red WiFi)</p>
      </div>
      <div className="flex-shrink-0">
        {qr ? (
          <div className="text-center">
            <img src={qr.qr} alt="QR" className="h-28 w-28 rounded-lg border border-slate-200" />
            <p className="text-xs text-slate-400 mt-1">Escanear para conectar</p>
          </div>
        ) : (
          <button onClick={loadQr} disabled={loading}
            className="btn-secondary text-xs flex items-center gap-1.5">
            {loading
              ? <div className="h-3.5 w-3.5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
              : <RefreshCw className="h-3.5 w-3.5" />}
            Mostrar QR
          </button>
        )}
      </div>
    </div>
  );
}

// ─── StatCard ────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color, to }) {
  const inner = (
    <div className={`card flex items-center gap-4 hover:shadow-md transition-shadow ${to ? 'cursor-pointer' : ''}`}>
      <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 ${color}`}>
        <Icon className="h-6 w-6 text-white" />
      </div>
      <div>
        <div className="text-2xl font-extrabold text-slate-800">{value ?? '—'}</div>
        <div className="text-sm text-slate-500 leading-tight">{label}</div>
        {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
  return to ? <Link to={to}>{inner}</Link> : inner;
}

// ─── Bloque de horario ───────────────────────────────────────────────────────
const COLOR_MAP = {
  blue:   'bg-blue-100 text-blue-700 border-blue-300',
  green:  'bg-emerald-100 text-emerald-700 border-emerald-300',
  cyan:   'bg-cyan-100 text-cyan-700 border-cyan-300',
  purple: 'bg-purple-100 text-purple-700 border-purple-300',
  orange: 'bg-orange-100 text-orange-700 border-orange-300',
  red:    'bg-red-100 text-red-700 border-red-300',
  yellow: 'bg-yellow-100 text-yellow-700 border-yellow-300',
};

function HorarioBloque({ bloque }) {
  const cls = COLOR_MAP[bloque.color] || COLOR_MAP.blue;
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl border ${cls}`}>
      <div className="text-center min-w-[52px]">
        <div className="text-xs font-bold">{bloque.hora_inicio}</div>
        <div className="text-xs opacity-70">→ {bloque.hora_fin}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm truncate">{bloque.titulo}</div>
        <div className="text-xs opacity-80">{bloque.tutores_nombres || bloque.tutor_nombre}</div>
        {bloque.grupo && <div className="text-xs opacity-70 mt-0.5">{bloque.grupo}</div>}
      </div>
      <div className="shrink-0">
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-white/60">
          {bloque.tipo || 'Clase'}
        </span>
      </div>
    </div>
  );
}

// ─── Cumpleaños próximos ─────────────────────────────────────────────────────
function CumpleCard({ cumple }) {
  const hoy = new Date();
  const [, m, d] = cumple.fecha_cumple?.split('-') ?? [];
  const fecha = new Date(hoy.getFullYear(), Number(m) - 1, Number(d));
  const diff  = Math.round((fecha - hoy) / 86400000);
  const label = diff === 0 ? '🎉 ¡Hoy!' : diff === 1 ? 'Mañana' : `En ${diff} días`;

  return (
    <div className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0">
      <div className="h-9 w-9 rounded-full bg-pink-100 flex items-center justify-center text-lg">
        {diff === 0 ? '🎂' : '🎈'}
      </div>
      <div className="flex-1">
        <div className="text-sm font-semibold text-slate-700">{cumple.nombre} {cumple.apellido}</div>
        <div className="text-xs text-slate-400 capitalize">{cumple.tipo || 'beneficiario'}</div>
      </div>
      <span className={`text-xs font-bold px-2 py-1 rounded-full ${diff === 0 ? 'bg-pink-500 text-white' : 'bg-pink-100 text-pink-600'}`}>
        {label}
      </span>
    </div>
  );
}

// ─── Actividad reciente ───────────────────────────────────────────────────────
function ActividadRow({ item }) {
  return (
    <div className="flex items-start gap-2 py-2 border-b border-slate-100 last:border-0">
      <div className="h-2 w-2 rounded-full bg-primary-400 mt-2 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="text-sm text-slate-700 truncate">{item.descripcion || item.action}</div>
        <div className="text-xs text-slate-400">{item.user_name || item.usuario} · {
          new Date(item.created_at || item.fecha).toLocaleString('es', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
          })
        }</div>
      </div>
    </div>
  );
}

// ─── Banner de notificación especial ─────────────────────────────────────────
const NIVEL_ESTILOS = {
  success: 'bg-green-50 border-green-400 text-green-800',
  warning: 'bg-amber-50 border-amber-400 text-amber-800',
  info:    'bg-blue-50  border-blue-400  text-blue-800',
  special: 'bg-gradient-to-r from-pink-500 to-rose-600 text-white border-pink-400',
};

function NotifBanner({ notif, onDismiss, onAccion }) {
  const estilo = NIVEL_ESTILOS[notif.nivel] || NIVEL_ESTILOS.info;
  const isSpecial = notif.nivel === 'special';

  return (
    <div className={`rounded-2xl border-2 px-5 py-4 flex items-start gap-4 shadow-md animate-fade-in ${estilo}`}>
      <div className="text-3xl shrink-0 mt-0.5">{notif.icono || '🔔'}</div>
      <div className="flex-1 min-w-0">
        <div className={`font-extrabold text-base ${isSpecial ? 'text-white' : ''}`}>
          {notif.titulo}
        </div>
        <p className={`text-sm mt-0.5 leading-relaxed ${isSpecial ? 'text-white/90' : 'opacity-85'}`}>
          {notif.mensaje}
        </p>
        {notif.accion === 'marcar-limpieza' && (
          <button onClick={() => onAccion(notif)}
            className="mt-2 text-xs font-bold px-3 py-1.5 bg-white/30 hover:bg-white/50 rounded-xl transition border border-white/40">
            ✅ Marcar limpieza completada
          </button>
        )}
        {notif.ruta && (
          <Link to={notif.ruta}
            className="inline-block mt-2 text-xs font-bold px-3 py-1.5 bg-white/20 hover:bg-white/40 rounded-xl transition">
            Ir al módulo →
          </Link>
        )}
      </div>
      <button onClick={() => onDismiss(notif.tipo)}
        className={`p-1.5 rounded-xl transition shrink-0 ${isSpecial ? 'hover:bg-white/20 text-white' : 'hover:bg-black/10 opacity-60 hover:opacity-100'}`}>
        <X className="h-4 w-4"/>
      </button>
    </div>
  );
}

// ─── Acceso rápido ────────────────────────────────────────────────────────────
const QUICK_LINKS = [
  { to: '/archivero',     icon: FolderOpen,   label: 'Expedientes',   color: 'bg-primary-700',   roles: ['superadmin','directora','tutor','patrocinio'] },
  { to: '/tickets',       icon: Ticket,       label: 'Tickets',       color: 'bg-accent-500',    roles: ['superadmin','directora','tutor','patrocinio','cocinera'] },
  { to: '/agenda',        icon: CalendarDays, label: 'Agenda',        color: 'bg-violet-500',    roles: ['superadmin','directora','tutor','patrocinio'] },
  { to: '/usuarios',      icon: Users,        label: 'Usuarios',      color: 'bg-success-500',   roles: ['superadmin'] },
  { to: '/directora',     icon: FileText,     label: 'Directora',     color: 'bg-rose-500',      roles: ['superadmin','directora'] },
  { to: '/contactos',     icon: ClipboardList,label: 'Contactos',     color: 'bg-teal-500',      roles: ['superadmin','directora','tutor','patrocinio','cocinera'] },
  { to: '/intervenciones',icon: Brain,        label: 'Intervenciones',color: 'bg-indigo-500',    roles: ['superadmin','directora','psicologa','nutricionista'] },
  { to: '/limpieza',      icon: ClipboardList,label: 'Limpieza',      color: 'bg-cyan-600',      roles: ['superadmin','directora','patrocinio'] },
  { to: '/tarjetas-regalo',icon: CreditCard,  label: 'Tarjetas',      color: 'bg-pink-500',      roles: ['superadmin','directora','patrocinio','tutor'] },
];

// ─── Frase motivacional ───────────────────────────────────────────────────────
const FRASES = [
  'Cada niño que aprendemos es un futuro que transformamos.',
  'El trabajo con amor siempre deja huella.',
  'Juntos construimos comunidad y esperanza.',
  'La dedicación de hoy es el cambio de mañana.',
  'Gracias por ser parte de esta misión.',
];

// ─── DASHBOARD PRINCIPAL ──────────────────────────────────────────────────────
export default function Dashboard() {
  const { user } = useAuth();
  const [stats,       setStats]       = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [notifs,      setNotifs]      = useState([]);
  const [descartadas, setDescartadas] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('notifs_descartadas') || '[]'); }
    catch { return []; }
  });
  const frase = FRASES[new Date().getDay() % FRASES.length];

  useEffect(() => {
    const load = async () => {
      try {
        const [s, n] = await Promise.all([
          api.get('/stats').catch(() => null),
          api.get('/notificaciones').catch(() => []),
        ]);
        setStats(s);
        setNotifs(Array.isArray(n) ? n : []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const descartar = (tipo) => {
    const nuevas = [...descartadas, tipo];
    setDescartadas(nuevas);
    try { sessionStorage.setItem('notifs_descartadas', JSON.stringify(nuevas)); } catch {}
  };

  const accionNotif = async (notif) => {
    if (notif.accion === 'marcar-limpieza') {
      try {
        await api.post('/limpieza/marcar-completado', {});
        toast.success('¡Limpieza marcada como completada! 🧹');
        descartar(notif.tipo);
      } catch { toast.error('Error al registrar.'); }
    }
  };

  // Filtrar: prioritarias primero, sin las descartadas en esta sesión
  const notifsPrioritarias = notifs.filter(n =>
    n.prioridad && !descartadas.includes(n.tipo)
  );
  const notifsNormales = notifs.filter(n =>
    !n.prioridad && !descartadas.includes(n.tipo)
  );

  const hora = new Date().getHours();
  const saludo = hora < 12 ? '¡Buenos días' : hora < 18 ? '¡Buenas tardes' : '¡Buenas noches';
  const nombreCorto = user?.name?.split(' ')[0] ?? 'amigo/a';

  const pendTotal = (stats?.ticketsPendientes ?? 0) + (stats?.permisosPendientes ?? 0);

  return (
    <div className="space-y-6 max-w-5xl">

      {/* ── Banner de bienvenida ─────────────────────────────────────────── */}
      <div className="rounded-2xl bg-gradient-to-br from-primary-700 to-primary-900 text-white px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-lg">
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{saludo}, {nombreCorto}! 👋</h1>
          <p className="text-primary-200 text-sm mt-1">{frase}</p>
          <p className="text-primary-300 text-xs mt-2">
            {new Date().toLocaleDateString('es-SV', {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            })}
          </p>
        </div>
        {pendTotal > 0 && (
          <div className="flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-xl px-4 py-2">
            <AlertCircle className="h-5 w-5 text-yellow-300" />
            <div>
              <div className="text-lg font-extrabold">{pendTotal}</div>
              <div className="text-xs text-primary-200">pendiente{pendTotal !== 1 ? 's' : ''}</div>
            </div>
          </div>
        )}
      </div>

      {/* ── Notificaciones prioritarias (cumpleaños, pago, limpieza) ─────── */}
      {notifsPrioritarias.map(n => (
        <NotifBanner key={n.tipo} notif={n} onDismiss={descartar} onAccion={accionNotif}/>
      ))}

      {/* ── IP Card ─────────────────────────────────────────────────────── */}
      {['superadmin', 'directora'].includes(user?.role) && <IPCard />}

      {/* ── Tarjetas de estadísticas ─────────────────────────────────────── */}
      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {['superadmin','directora','tutor'].includes(user?.role) && (
            <StatCard
              icon={Baby}
              label="Beneficiarios activos"
              sub={stats?.benTotal ? `de ${stats.benTotal} total` : ''}
              value={stats?.benActivos}
              color="bg-primary-700"
              to="/archivero"
            />
          )}
          {['superadmin','directora'].includes(user?.role) && (
            <StatCard
              icon={Users}
              label="Personal activo"
              value={stats?.staffActivo}
              color="bg-success-500"
              to="/usuarios"
            />
          )}
          <StatCard
            icon={Ticket}
            label="Tickets pendientes"
            value={stats?.ticketsPendientes}
            color="bg-accent-500"
            to="/tickets"
          />
          {['superadmin','directora'].includes(user?.role) && (
            <StatCard
              icon={Clock}
              label="Permisos pendientes"
              value={stats?.permisosPendientes}
              color="bg-rose-500"
              to="/directora"
            />
          )}
          {['superadmin','directora','tutor'].includes(user?.role) && (
            <StatCard
              icon={CheckCircle2}
              label="Asistencias este mes"
              value={stats?.asistMes}
              color="bg-teal-500"
              to="/asistencia"
            />
          )}
          {['superadmin','directora'].includes(user?.role) && (
            <StatCard
              icon={TrendingUp}
              label="Tutores activos"
              value={stats?.tutoresActivos}
              color="bg-violet-500"
            />
          )}
        </div>
      )}

      {/* ── Notificaciones del sistema (no prioritarias) ─────────────────── */}
      {notifsNormales.length > 0 && (
        <div className="space-y-2">
          {notifsNormales.map(n => (
            <NotifBanner key={n.tipo} notif={n} onDismiss={descartar} onAccion={accionNotif}/>
          ))}
        </div>
      )}

      {/* ── Contenido principal: horario + cumpleaños ─────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Horario de hoy */}
        {['superadmin','directora','tutor','patrocinio'].includes(user?.role) && (
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-primary-600" />
                <h2 className="font-bold text-slate-700">Horario de hoy</h2>
              </div>
              <Link to="/agenda" className="text-xs text-primary-600 font-semibold hover:underline">
                Ver semana →
              </Link>
            </div>
            {loading ? (
              <div className="flex justify-center py-6"><Spinner /></div>
            ) : (stats?.horarioHoy?.length ?? 0) === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <CalendarDays className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin actividades programadas hoy</p>
              </div>
            ) : (
              <div className="space-y-2">
                {stats.horarioHoy.map(b => <HorarioBloque key={b.id} bloque={b} />)}
              </div>
            )}
          </div>
        )}

        {/* Cumpleaños próximos */}
        {['superadmin','directora','tutor'].includes(user?.role) && (
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <PartyPopper className="h-5 w-5 text-pink-500" />
              <h2 className="font-bold text-slate-700">Cumpleaños próximos</h2>
              <span className="text-xs text-slate-400">(próximos 7 días)</span>
            </div>
            {loading ? (
              <div className="flex justify-center py-6"><Spinner /></div>
            ) : (stats?.cumpleanos?.length ?? 0) === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <PartyPopper className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sin cumpleaños en los próximos 7 días</p>
              </div>
            ) : (
              <div>
                {stats.cumpleanos.map((c, i) => <CumpleCard key={i} cumple={c} />)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Accesos rápidos ───────────────────────────────────────────────── */}
      <div>
        <h2 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-400" />
          Accesos rápidos
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {QUICK_LINKS.filter(l => l.roles.includes(user?.role)).map(l => (
            <Link
              key={l.to}
              to={l.to}
              className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white border border-slate-200
                         hover:shadow-md hover:border-slate-300 transition-all group"
            >
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${l.color} group-hover:scale-110 transition-transform`}>
                <l.icon className="h-5 w-5 text-white" />
              </div>
              <span className="text-xs font-semibold text-slate-600 text-center leading-tight">{l.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Actividad reciente ────────────────────────────────────────────── */}
      {['superadmin','directora'].includes(user?.role) && (
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="h-5 w-5 text-slate-400" />
            <h2 className="font-bold text-slate-700">Actividad reciente</h2>
          </div>
          {loading ? (
            <div className="flex justify-center py-4"><Spinner /></div>
          ) : (stats?.actividad?.length ?? 0) === 0 ? (
            <p className="text-sm text-slate-400 text-center py-4">Sin actividad registrada</p>
          ) : (
            <div>
              {stats.actividad.map((a, i) => <ActividadRow key={i} item={a} />)}
            </div>
          )}
        </div>
      )}

      {/* ── Módulos especializados (íconos decorativos) ───────────────────── */}
      {['superadmin','directora','psicologa','nutricionista'].includes(user?.role) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link to="/intervenciones?tipo=psicologia"
            className="card hover:shadow-md transition-shadow flex items-center gap-4 cursor-pointer group">
            <div className="h-12 w-12 rounded-2xl bg-indigo-100 flex items-center justify-center group-hover:bg-indigo-200 transition-colors">
              <Brain className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <div className="font-bold text-slate-700">Control Psicológico</div>
              <div className="text-xs text-slate-400">Sesiones, diagnósticos y recetas</div>
            </div>
          </Link>
          <Link to="/intervenciones?tipo=nutricion"
            className="card hover:shadow-md transition-shadow flex items-center gap-4 cursor-pointer group">
            <div className="h-12 w-12 rounded-2xl bg-emerald-100 flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
              <Utensils className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <div className="font-bold text-slate-700">Control Nutricional</div>
              <div className="text-xs text-slate-400">Seguimiento y planes alimentarios</div>
            </div>
          </Link>
        </div>
      )}

      {/* ── Tips del sistema (para roles base) ───────────────────────────── */}
      {['cocinera'].includes(user?.role) && (
        <div className="card border-l-4 border-l-teal-400">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-teal-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-700 mb-1">Recordatorio</div>
              <p className="text-sm text-slate-500">
                Puedes registrar asistencia, ver contactos del equipo y gestionar los tickets de solicitudes desde el menú lateral.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
