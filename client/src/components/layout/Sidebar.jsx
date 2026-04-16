import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, FolderOpen, Ticket, Users,
  ChefHat, Briefcase, HeartPulse, LogOut, X,
  CheckSquare, Camera, Gift, PartyPopper,
  BookOpen, CalendarDays, Phone, Video, Brain, Sparkles, KeyRound,
  Stethoscope, BookMarked, ChevronDown, ClipboardList,
  MessageSquare, Settings,
} from 'lucide-react';

const TUTORES_CURRICULAS = ['esperanza', 'william', 'alisson', 'eunice'];

// All navigation categories — each has a list of items with their own role requirements
const ALL_CATEGORIES = [
  {
    key: 'control-tutores',
    label: 'Control Tutores',
    icon: ClipboardList,
    categoryRoles: ['superadmin', 'directora', 'tutor'],
    items: [
      { to: '/archivero',     label: 'Archivero',     icon: FolderOpen,  roles: ['superadmin','directora','tutor'] },
      { to: '/asistencia',    label: 'Asistencia',    icon: CheckSquare, roles: ['superadmin','directora','tutor'] },
      { to: '/cumpleanos',    label: 'Cumpleaños',    icon: PartyPopper, roles: ['superadmin','directora','tutor'] },
      { to: '/planificacion', label: 'Planificación', icon: BookOpen,    roles: ['superadmin','directora','tutor'] },
      { to: '/curriculas',    label: 'Currículas',    icon: BookMarked,  roles: ['superadmin','directora','tutor'], special: 'curriculas' },
    ],
  },
  {
    key: 'salud',
    label: 'Salud',
    icon: HeartPulse,
    categoryRoles: ['superadmin','directora','patrocinio','tutor','psicologa','nutricionista','doctora','laboratorista'],
    items: [
      { to: '/salud', label: 'Módulo Salud', icon: Stethoscope, roles: ['superadmin','directora','patrocinio','tutor','psicologa','nutricionista','doctora','laboratorista'] },
    ],
  },
  {
    key: 'beneficios',
    label: 'Beneficios',
    icon: Gift,
    categoryRoles: ['superadmin','directora','tutor','patrocinio'],
    items: [
      { to: '/beneficios',      label: 'Beneficios',        icon: Gift,   roles: ['superadmin','directora','tutor'] },
      { to: '/fotografias',     label: 'Fotografías',        icon: Camera, roles: ['superadmin','directora','tutor','patrocinio'] },
      { to: '/tarjetas-regalo', label: 'Tarjetas de Regalo', icon: Gift,   roles: ['superadmin','directora','patrocinio','tutor'] },
    ],
  },
  {
    key: 'agenda',
    label: 'Agenda',
    icon: CalendarDays,
    categoryRoles: ['superadmin','directora','tutor','patrocinio'],
    items: [
      { to: '/agenda', label: 'Agenda',          icon: CalendarDays, roles: ['superadmin','directora','tutor','patrocinio'] },
      { to: '/clases', label: 'Clases Virtuales', icon: Video,        roles: ['superadmin','directora','tutor'], special: 'clases_virtuales' },
    ],
  },
  {
    key: 'cocina',
    label: 'Cocina',
    icon: ChefHat,
    categoryRoles: ['superadmin','cocinera'],
    items: [
      { to: '/cocina', label: 'Cocina', icon: ChefHat, roles: ['superadmin','cocinera'] },
    ],
  },
  {
    key: 'limpieza',
    label: 'Limpieza',
    icon: Sparkles,
    categoryRoles: ['superadmin','directora','tutor','patrocinio','cocinera'],
    items: [
      { to: '/limpieza', label: 'Limpieza', icon: Sparkles, roles: ['superadmin','directora','tutor','patrocinio','cocinera'] },
    ],
  },
  {
    key: 'intervenciones',
    label: 'Intervenciones',
    icon: Brain,
    categoryRoles: ['superadmin','directora','psicologa','nutricionista'],
    items: [
      { to: '/intervenciones', label: 'Intervenciones Prof.', icon: Brain, roles: ['superadmin','directora','psicologa','nutricionista'] },
    ],
  },
  {
    key: 'comunicacion',
    label: 'Comunicación',
    icon: MessageSquare,
    categoryRoles: ['superadmin','directora','tutor','patrocinio','cocinera','doctora','laboratorista','psicologa','nutricionista'],
    items: [
      { to: '/tickets',   label: 'Tickets',   icon: Ticket, roles: ['superadmin','directora','tutor'] },
      { to: '/contactos', label: 'Contactos', icon: Phone,  roles: ['superadmin','directora','tutor','patrocinio','cocinera','doctora','laboratorista','psicologa','nutricionista'] },
    ],
  },
  {
    key: 'directora-mod',
    label: 'Módulo Directora',
    icon: Briefcase,
    categoryRoles: ['superadmin','directora','patrocinio'],
    items: [
      { to: '/directora', label: 'Directora', icon: Briefcase, roles: ['superadmin','directora','patrocinio'] },
    ],
  },
  {
    key: 'admin',
    label: 'Administración',
    icon: Settings,
    categoryRoles: ['superadmin','patrocinio'],
    items: [
      { to: '/usuarios',    label: 'Usuarios',    icon: Users,      roles: ['superadmin'] },
      { to: '/credenciales',label: 'Credenciales',icon: KeyRound,   roles: ['superadmin'] },
      { to: '/patrocinio',  label: 'Patrocinio',  icon: HeartPulse, roles: ['superadmin','patrocinio'] },
    ],
  },
];

export default function Sidebar({ mobile = false, onClose }) {
  const { user, logout } = useAuth();
  const navigate    = useNavigate();
  const location    = useLocation();

  // Filter items the current user can see (role + special rules)
  const filterItems = (items) =>
    items.filter(item => {
      if (!item.roles.includes(user?.role)) return false;

      if (item.special === 'clases_virtuales') {
        if (['superadmin','directora'].includes(user?.role)) return true;
        if (user?.role === 'tutor') return !!user?.clases_virtuales_activo;
        return false;
      }

      if (item.special === 'curriculas' && user?.role === 'tutor') {
        return TUTORES_CURRICULAS.includes((user?.username || '').toLowerCase());
      }

      return true;
    });

  // Build visible categories for current user
  const visibleCats = ALL_CATEGORIES
    .map(cat => ({ ...cat, visibleItems: filterItems(cat.items) }))
    .filter(cat => cat.categoryRoles.includes(user?.role) && cat.visibleItems.length > 0);

  // Which category key contains the active route?
  const getActiveCatKey = (pathname) => {
    for (const cat of visibleCats) {
      for (const item of cat.visibleItems) {
        const active = item.end
          ? pathname === item.to
          : pathname === item.to || pathname.startsWith(item.to + '/');
        if (active) return cat.key;
      }
    }
    return null;
  };

  // Todas las categorías abiertas por defecto — el usuario puede colapsar las que no use
  const [openCats, setOpenCats] = useState(() => {
    const initial = {};
    ALL_CATEGORIES.forEach(cat => { initial[cat.key] = true; });
    return initial;
  });

  // Al navegar, asegurarse de que la categoría activa esté abierta
  useEffect(() => {
    const active = getActiveCatKey(location.pathname);
    if (active) setOpenCats(prev => ({ ...prev, [active]: true }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggleCat = (key) =>
    setOpenCats(prev => ({ ...prev, [key]: !prev[key] }));

  const handleLogout = () => { logout(); navigate('/login'); };

  const rolLabel = {
    superadmin:    'Administrador',
    directora:     'Directora',
    tutor:         'Tutor/a',
    patrocinio:    'Patrocinio',
    cocinera:      'Cocina',
    psicologa:     'Psicóloga',
    nutricionista: 'Nutricionista',
    doctora:       'Doctora',
    laboratorista: 'Laboratorista',
  };

  return (
    <aside className={`flex flex-col h-full bg-primary-700 text-white ${mobile ? 'w-72' : 'w-64'}`}>

      {/* ── Encabezado / Logo ─────────────────────────────────────── */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-primary-600">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-white flex items-center justify-center flex-shrink-0 p-1 shadow-md">
            <img src="/logo-cdi.png" alt="CDI" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="leading-tight">
              <span className="text-base font-black tracking-widest text-white">CENTER</span>
              <span className="text-base font-black text-accent-400">.</span>
              <span className="text-base font-black tracking-widest text-white">DI</span>
            </div>
            <div className="text-[10px] text-primary-300 font-medium tracking-wide uppercase">
              Centro de Desarrollo Integral
            </div>
          </div>
        </div>
        {mobile && (
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-primary-600 transition-colors">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* ── Usuario activo ────────────────────────────────────────── */}
      <div className="px-5 py-3 border-b border-primary-600">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-full bg-accent-500 flex items-center justify-center font-bold text-white text-sm uppercase overflow-hidden flex-shrink-0 shadow">
            {user?.photo_path
              ? <img src={user.photo_path} alt={user.name} className="h-full w-full object-cover" />
              : user?.name?.[0]}
          </div>
          <div className="overflow-hidden">
            <div className="font-semibold text-sm truncate leading-tight">{user?.name}</div>
            <div className="text-[11px] text-primary-300">{rolLabel[user?.role] || user?.role}</div>
          </div>
        </div>
      </div>

      {/* ── Navegación ───────────────────────────────────────────── */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">

        {/* Inicio — enlace directo, siempre visible */}
        <NavLink
          to="/"
          end
          onClick={mobile ? onClose : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all
            ${isActive
              ? 'bg-white text-primary-700 shadow-sm'
              : 'text-primary-100 hover:bg-primary-600 hover:text-white'}`
          }
        >
          <LayoutDashboard className="h-4 w-4 flex-shrink-0" />
          Inicio
        </NavLink>

        {/* Categorías colapsables */}
        {visibleCats.map(({ key, label, icon: CatIcon, visibleItems }) => {
          const isOpen = !!openCats[key];
          const hasActive = visibleItems.some(item => {
            const p = location.pathname;
            if (item.end) return p === item.to;
            return p === item.to || p.startsWith(item.to + '/');
          });

          return (
            <div key={key}>
              {/* Encabezado de categoría */}
              <button
                onClick={() => toggleCat(key)}
                className={`flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-sm font-semibold transition-all
                  ${hasActive && !isOpen
                    ? 'bg-primary-600 text-white'
                    : isOpen
                      ? 'text-primary-100 bg-primary-600/40'
                      : 'text-primary-200 hover:bg-primary-600 hover:text-white'}`}
              >
                <div className="flex items-center gap-3">
                  <CatIcon className="h-4 w-4 flex-shrink-0" />
                  <span>{label}</span>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 flex-shrink-0 transition-transform duration-200 opacity-60
                    ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Sub-ítems */}
              {isOpen && (
                <div className="mt-0.5 ml-3 pl-3 border-l border-primary-500 space-y-0.5 pb-1">
                  {visibleItems.map(({ to, label: itemLabel, icon: ItemIcon, end }) => (
                    <NavLink
                      key={to}
                      to={to}
                      end={end}
                      onClick={mobile ? onClose : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all
                        ${isActive
                          ? 'bg-white text-primary-700 shadow-sm'
                          : 'text-primary-200 hover:bg-primary-600 hover:text-white'}`
                      }
                    >
                      <ItemIcon className="h-4 w-4 flex-shrink-0" />
                      {itemLabel}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* ── Cerrar sesión ────────────────────────────────────────── */}
      <div className="px-3 py-4 border-t border-primary-600">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-semibold text-primary-300 hover:bg-primary-600 hover:text-white transition-all"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
