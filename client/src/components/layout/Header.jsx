import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, User, Clock, Bell, X, ChevronRight, CheckCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';

// ─── Reloj con hora El Salvador ───────────────────────────────────────────────
function SvClock({ loginAt }) {
  const [time, setTime] = useState('');
  const [elapsed, setElapsed] = useState('');

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(now.toLocaleString('es-SV', {
        timeZone: 'America/El_Salvador',
        weekday: 'short', day: '2-digit', month: 'short',
        hour: '2-digit', minute: '2-digit',
      }));

      if (loginAt) {
        const secs = Math.floor((now - loginAt) / 1000);
        const h = Math.floor(secs / 3600);
        const m = Math.floor((secs % 3600) / 60);
        setElapsed(h > 0 ? `${h}h ${m}m en sesión` : `${m}m en sesión`);
      }
    };
    update();
    const t = setInterval(update, 30000);
    return () => clearInterval(t);
  }, [loginAt]);

  return (
    <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
      <Clock className="h-3.5 w-3.5 flex-shrink-0" />
      <span className="capitalize">{time}</span>
      {elapsed && <span className="text-slate-400 border-l border-slate-300 pl-1.5 ml-0.5">{elapsed}</span>}
    </div>
  );
}

// ─── Clave de localStorage para notificaciones vistas ─────────────────────────
const NOTIS_SEEN_KEY = 'centerdi_notis_seen_v2';

function getSeenMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIS_SEEN_KEY) || '{}');
    const now = Date.now();
    // Filtrar entradas expiradas (más de 8 horas)
    const clean = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v > now) clean[k] = v;
    }
    return clean;
  } catch { return {}; }
}

function markAllSeen(notis) {
  try {
    const seen = getSeenMap();
    const expiresAt = Date.now() + 8 * 3600 * 1000;
    for (const n of notis) {
      seen[`${n.tipo}_${n.cantidad || 0}`] = expiresAt;
    }
    localStorage.setItem(NOTIS_SEEN_KEY, JSON.stringify(seen));
  } catch {}
}

function countUnseen(notis) {
  const seen = getSeenMap();
  return notis.filter(n => !seen[`${n.tipo}_${n.cantidad || 0}`]).length;
}

// ─── Panel de notificaciones ──────────────────────────────────────────────────
const NIVEL_COLOR = {
  warning: 'border-l-orange-400 bg-orange-50',
  info:    'border-l-blue-400 bg-blue-50',
  error:   'border-l-red-400 bg-red-50',
};
const NIVEL_DOT = {
  warning: 'bg-orange-400',
  info:    'bg-blue-400',
  error:   'bg-red-500',
};

function NotificacionesPanel({ onClose, onMarkAllSeen }) {
  const [notis, setNotis] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/notificaciones')
      .then(data => {
        setNotis(data);
        markAllSeen(data);   // ← marcar como vistas al abrirse
        onMarkAllSeen();     // ← limpiar el badge
      })
      .catch(() => setNotis([]))
      .finally(() => setLoading(false));
  }, []);

  const ir = (ruta) => { navigate(ruta); onClose(); };

  return (
    <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-primary-700 to-primary-600">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-white/80" />
          <span className="font-bold text-white text-sm">Notificaciones</span>
        </div>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/20 transition-colors">
          <X className="h-4 w-4 text-white/80" />
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
        {loading ? (
          <div className="text-center py-8 text-slate-400 text-sm">Cargando...</div>
        ) : notis.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <CheckCheck className="h-8 w-8 mx-auto mb-2 text-green-400" />
            <p className="text-sm font-medium text-slate-500">Todo al día</p>
            <p className="text-xs mt-0.5">Sin alertas pendientes</p>
          </div>
        ) : notis.map((n, i) => (
          <button
            key={i}
            onClick={() => ir(n.ruta)}
            className={`w-full text-left px-4 py-3 border-l-4 hover:bg-slate-50 transition-colors group ${NIVEL_COLOR[n.nivel]}`}
          >
            <div className="flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 rounded-full flex-shrink-0 ${NIVEL_DOT[n.nivel]}`} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 text-sm leading-tight">{n.titulo}</div>
                <div className="text-xs text-slate-500 mt-0.5 leading-snug">{n.mensaje}</div>
              </div>
              <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 mt-1 text-slate-300 group-hover:text-slate-500 transition-colors" />
            </div>
          </button>
        ))}
      </div>

      {notis.length > 0 && (
        <div className="px-4 py-2 bg-slate-50 border-t border-slate-100">
          <p className="text-[10px] text-slate-400 text-center">
            Vistas · No aparecerán en las próximas 8 horas
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Header principal ─────────────────────────────────────────────────────────
export default function Header({ onMenuClick, sidebarOpen }) {
  const { user } = useAuth();
  const [showNotis, setShowNotis] = useState(false);
  const [notisCount, setNotisCount] = useState(0);
  const [loginAt] = useState(() => new Date()); // ← registrar hora de entrada
  const bellRef = useRef();

  // Cargar conteo de notificaciones (solo las NO vistas)
  const refreshCount = async () => {
    try {
      const data = await api.get('/notificaciones');
      setNotisCount(countUnseen(data));
    } catch {}
  };

  useEffect(() => {
    refreshCount();
    const interval = setInterval(refreshCount, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Cerrar al click fuera
  useEffect(() => {
    if (!showNotis) return;
    const handler = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setShowNotis(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotis]);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-14 px-3 bg-white border-b border-slate-100 shadow-sm">
      {/* Hamburguesa — visible SIEMPRE (desktop y mobile) */}
      <button
        onClick={onMenuClick}
        title={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
        className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Logo CENTER.DI (visible cuando sidebar cerrado) */}
      <div className={`flex items-center gap-2 transition-all ${sidebarOpen ? 'lg:hidden' : ''}`}>
        <div className="h-7 w-7 rounded-lg bg-primary-700 flex items-center justify-center p-0.5">
          <img src="/logo-cdi.png" alt="Logo CDI" className="h-full w-full object-contain" onError={e => { e.target.style.display='none'; }} />
        </div>
        <div className="leading-none">
          <span className="font-black tracking-widest text-primary-700 text-sm">CENTER</span>
          <span className="font-black text-accent-500 text-sm">.</span>
          <span className="font-black tracking-widest text-primary-700 text-sm">DI</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <SvClock loginAt={loginAt} />

        {/* Campana de notificaciones */}
        <div ref={bellRef} className="relative">
          <button
            onClick={() => setShowNotis(v => !v)}
            className="relative p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
            title="Notificaciones"
          >
            <Bell className="h-5 w-5" />
            {notisCount > 0 && (
              <span className="absolute top-1 right-1 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {notisCount > 9 ? '9+' : notisCount}
              </span>
            )}
          </button>
          {showNotis && (
            <NotificacionesPanel
              onClose={() => setShowNotis(false)}
              onMarkAllSeen={() => setNotisCount(0)}
            />
          )}
        </div>

        {/* Avatar / Perfil */}
        <Link
          to="/perfil"
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl hover:bg-slate-100 transition-colors"
          title="Mi perfil"
        >
          <div className="h-7 w-7 rounded-full bg-primary-700 flex items-center justify-center text-white text-xs font-bold uppercase overflow-hidden flex-shrink-0">
            {user?.photo_path
              ? <img src={user.photo_path} alt="" className="h-full w-full object-cover" />
              : <User className="h-4 w-4" />}
          </div>
          <span className="hidden sm:block text-sm font-semibold text-slate-700 max-w-32 truncate">
            {user?.name?.split(' ')[0]}
          </span>
        </Link>
      </div>
    </header>
  );
}
