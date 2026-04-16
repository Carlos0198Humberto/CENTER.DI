/**
 * Intervenciones Profesionales – Control psicológico y nutricional
 * Roles: superadmin, directora, psicologa, nutricionista
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  Brain, Utensils, Plus, Trash2, Pencil, Check, X,
  FileText, ChevronDown, ChevronUp, Printer, Search,
  User, ClipboardList, Activity, BookOpen, Image,
  Upload, Eye, Folder, FolderOpen, File, Download,
  FolderPlus, RefreshCw, Lock, Stethoscope, FlaskConical,
  Apple, Users, UserCheck, UserX,
} from 'lucide-react';

// ─── Buscador de beneficiario (reemplaza el select) ──────────────────────────
function BenefBuscador({ allBens, value, onChange, onTutorChange }) {
  const [query, setQuery]     = useState('');
  const [open, setOpen]       = useState(false);
  const [selected, setSelected] = useState(null);
  const ref = useRef(null);

  // Sincronizar si se resetea desde afuera (value = '')
  useEffect(() => {
    if (!value) { setSelected(null); setQuery(''); }
  }, [value]);

  const filtered = query.length < 1 ? [] : allBens.filter(b => {
    const q = query.toLowerCase();
    return `${b.nombre} ${b.apellido}`.toLowerCase().includes(q)
        || b.code?.toLowerCase().includes(q);
  }).slice(0, 20);

  const select = (b) => {
    setSelected(b);
    setQuery(`${b.apellido}, ${b.nombre}`);
    setOpen(false);
    onChange(b.id);
    onTutorChange(b.tutor_nombre || null);
  };

  const clear = () => {
    setSelected(null);
    setQuery('');
    onChange('');
    onTutorChange(null);
  };

  // Cerrar al hacer clic fuera
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"/>
        <input
          className="input pl-9 pr-8"
          placeholder="Buscar por nombre o código…"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); onChange(''); onTutorChange(null); setSelected(null); }}
          onFocus={() => { if (query) setOpen(true); }}
          autoComplete="off"
        />
        {query && (
          <button type="button" onClick={clear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-slate-100 text-slate-400">
            <X className="h-3.5 w-3.5"/>
          </button>
        )}
      </div>
      {open && filtered.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
          {filtered.map(b => (
            <li key={b.id}>
              <button type="button" onMouseDown={() => select(b)}
                className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition text-sm">
                <span className="font-semibold text-slate-800">{b.apellido}, {b.nombre}</span>
                <span className="ml-2 text-xs text-slate-400">{b.code}</span>
                {b.tutor_nombre && (
                  <span className="ml-2 text-xs text-primary-500">· Tutor: {b.tutor_nombre}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && query.length >= 1 && filtered.length === 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow px-4 py-3 text-sm text-slate-400">
          Sin resultados para "{query}"
        </div>
      )}
    </div>
  );
}

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';

const MESES = [
  '', 'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'
];

// Años 2027–2037
const AÑOS = Array.from({ length: 11 }, (_, i) => 2027 + i);

const TIPO_CONFIG = {
  psicologia: {
    label: 'Psicología',
    icon: Brain,
    badge: 'bg-indigo-100 text-indigo-700',
    btn: 'bg-indigo-600 hover:bg-indigo-700 text-white',
    header: 'from-indigo-600 to-indigo-800',
    card: 'bg-indigo-50 border-indigo-200',
    dot: 'bg-indigo-500',
    ticketTypes: ['receta','indicacion','reporte','consulta'],
  },
  nutricion: {
    label: 'Nutrición',
    icon: Utensils,
    badge: 'bg-emerald-100 text-emerald-700',
    btn: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    header: 'from-emerald-600 to-emerald-800',
    card: 'bg-emerald-50 border-emerald-200',
    dot: 'bg-emerald-500',
    ticketTypes: ['receta','indicacion','actividad','reporte'],
  },
};

// ─── Impresión de ticket ──────────────────────────────────────────────────────
function imprimirTicket(ticket, tipo) {
  const cfg = TIPO_CONFIG[tipo] || TIPO_CONFIG.psicologia;
  const colorHex = tipo === 'psicologia' ? '#4f46e5' : '#059669';
  const win = window.open('', '_blank', 'width=720,height=650');
  win.document.write(`<!DOCTYPE html><html><head>
    <meta charset="UTF-8"/><title>Ticket · ${ticket.tipo_ticket}</title>
    <style>
      *{box-sizing:border-box;margin:0;padding:0}
      body{font-family:Arial,sans-serif;padding:30px;color:#1e293b;font-size:14px}
      .header{background:${colorHex};color:white;padding:20px 24px;border-radius:10px;margin-bottom:20px}
      .badge{background:rgba(255,255,255,0.2);padding:3px 10px;border-radius:20px;display:inline-block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px}
      .titulo{font-size:20px;font-weight:900}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:18px}
      .field{background:#f8fafc;padding:10px 14px;border-radius:8px;border:1px solid #e2e8f0}
      .label{font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;margin-bottom:3px}
      .value{font-size:14px;font-weight:600}
      .box{padding:14px;border-radius:8px;margin-bottom:14px}
      .box-green{background:#f0fdf4;border:1px solid #bbf7d0}
      .box-blue{background:#eff6ff;border:1px solid #bfdbfe}
      .box-title{font-weight:700;margin-bottom:6px;font-size:13px}
      .footer{text-align:center;color:#94a3b8;font-size:11px;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:14px}
      .firma{border-top:1px dashed #94a3b8;margin-top:50px;padding-top:10px;text-align:center;font-size:12px;color:#475569}
      .no-print{margin-bottom:14px}
      @media print{.no-print{display:none}}
    </style>
  </head><body>
    <button class="no-print" onclick="window.print()" style="padding:8px 18px;background:${colorHex};color:white;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700">🖨 Imprimir / Guardar PDF</button>
    <div class="header">
      <div class="badge">${cfg.label} · ${(ticket.tipo_ticket||'').toUpperCase()}</div>
      <div class="titulo">${ticket.titulo || ticket.tipo_ticket || 'Ticket'}</div>
    </div>
    <div class="grid">
      <div class="field"><div class="label">Beneficiario</div><div class="value">${ticket.ben_nombre || '—'}</div></div>
      <div class="field"><div class="label">Profesional</div><div class="value">${ticket.prof_nombre || '—'}</div></div>
      <div class="field"><div class="label">Fecha de emisión</div><div class="value">${new Date(ticket.created_at).toLocaleDateString('es-SV',{day:'2-digit',month:'long',year:'numeric'})}</div></div>
      ${ticket.fecha_seguimiento ? `<div class="field"><div class="label">Próxima cita</div><div class="value">${ticket.fecha_seguimiento}</div></div>` : ''}
    </div>
    <div class="box box-green"><div class="box-title">📋 Contenido / Prescripción</div>${(ticket.contenido||'').replace(/\n/g,'<br/>')}</div>
    ${ticket.indicaciones ? `<div class="box box-blue"><div class="box-title">📌 Indicaciones</div>${ticket.indicaciones.replace(/\n/g,'<br/>')}</div>` : ''}
    <div class="firma">
      <p>_____________________________</p>
      <p style="margin-top:6px"><strong>${ticket.prof_nombre || 'Profesional'}</strong> · ${cfg.label}</p>
      <p>Centro de Desarrollo Integral · CENTER.DI</p>
    </div>
    <div class="footer">CENTER.DI · ${new Date().getFullYear()}</div>
  </body></html>`);
  win.document.close();
}

// ─── Panel de profesionales ──────────────────────────────────────────────────
function ProfesionalCard({ prof, tipo, activo, onClick }) {
  const cfg = TIPO_CONFIG[tipo === 'psicologa' ? 'psicologia' : 'nutricion'];
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition w-full
        ${activo ? `border-current ${cfg.btn} scale-105 shadow-lg` : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md'}`}
    >
      <div className={`h-12 w-12 rounded-xl overflow-hidden flex items-center justify-center shrink-0 shadow
        ${activo ? 'bg-white/20' : cfg.badge}`}>
        {prof.photo_path
          ? <img src={`${BASE_URL}${prof.photo_path}`} alt={prof.name} className="h-full w-full object-cover"/>
          : <span className={`text-lg font-extrabold ${activo ? 'text-white' : ''}`}>{prof.name?.[0]}</span>}
      </div>
      <div className="flex-1 min-w-0">
        <div className={`font-bold text-sm truncate ${activo ? 'text-white' : 'text-slate-800'}`}>{prof.name}</div>
        <div className={`text-xs truncate ${activo ? 'text-white/75' : 'text-slate-400'}`}>
          {prof.role === 'psicologa' ? '🧠 Psicóloga' : '🥗 Nutricionista'}
        </div>
        {prof.phone && (
          <div className={`text-xs ${activo ? 'text-white/70' : 'text-slate-400'}`}>{prof.phone}</div>
        )}
      </div>
    </button>
  );
}

// ─── Tarjeta de sesión expandible ────────────────────────────────────────────
function SesionCard({ sesion, tipo, onEliminar, isAdmin }) {
  const cfg = TIPO_CONFIG[tipo];
  const [expanded, setExpanded]       = useState(false);
  const [tickets, setTickets]         = useState([]);
  const [loadingT, setLoadingT]       = useState(false);
  const [showTicketForm, setShowTicketForm] = useState(false);
  const [ticketForm, setTicketForm]   = useState({
    tipo_ticket: cfg.ticketTypes[0], titulo: '', contenido: '',
    indicaciones: '', fecha_seguimiento: ''
  });

  const loadTickets = async () => {
    setLoadingT(true);
    try { setTickets(await api.get(`/interv-prof/tickets/${sesion.id}`)); }
    catch { toast.error('Error al cargar tickets.'); }
    finally { setLoadingT(false); }
  };

  useEffect(() => { if (expanded) loadTickets(); }, [expanded]);

  const crearTicket = async (e) => {
    e.preventDefault();
    try {
      await api.post('/interv-prof/tickets', {
        ...ticketForm,
        sesion_id: sesion.id,
        beneficiario_id: sesion.beneficiario_id
      });
      toast.success('Ticket generado.');
      setShowTicketForm(false);
      setTicketForm({ tipo_ticket: cfg.ticketTypes[0], titulo:'', contenido:'', indicaciones:'', fecha_seguimiento:'' });
      loadTickets();
    } catch (e) { toast.error(e?.response?.data?.error || 'Error.'); }
  };

  const eliminarTicket = async (id) => {
    const ok = await confirm('¿Eliminar ticket?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/interv-prof/tickets/${id}`); } catch { toast.error('Error al eliminar.'); return; }
    loadTickets();
  };

  const evidenciaUrl = sesion.archivo_path
    ? `${BASE_URL}/archivos/${sesion.archivo_path}`
    : null;

  return (
    <div className={`rounded-2xl border ${cfg.card} overflow-hidden`}>
      <button
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-white/50 transition"
        onClick={() => setExpanded(v => !v)}
      >
        {/* Foto de evidencia o avatar */}
        <div className={`h-11 w-11 rounded-xl overflow-hidden flex items-center justify-center shrink-0 ${cfg.badge}`}>
          {evidenciaUrl
            ? <img src={evidenciaUrl} alt="evidencia" className="h-full w-full object-cover"/>
            : <cfg.icon className="h-5 w-5"/>}
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-slate-800 truncate">
            {sesion.ben_nombre} {sesion.ben_apellido}
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
            <span>📅 {sesion.fecha}</span>
            <span>👩‍⚕️ {sesion.prof_nombre}</span>
            {sesion.diagnostico && (
              <span className="hidden sm:block italic truncate max-w-xs">Dx: {sesion.diagnostico}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {evidenciaUrl && (
            <span className="text-xs bg-white/70 border border-slate-200 px-2 py-0.5 rounded-full text-slate-600">
              📎 evidencia
            </span>
          )}
          {isAdmin && (
            <button onClick={(e) => { e.stopPropagation(); onEliminar(sesion.id); }}
              className="p-1.5 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-500 transition">
              <Trash2 className="h-4 w-4"/>
            </button>
          )}
          {expanded ? <ChevronUp className="h-4 w-4 text-slate-400"/> : <ChevronDown className="h-4 w-4 text-slate-400"/>}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-white/50 space-y-3 bg-white/30">
          {/* Evidencia foto */}
          {evidenciaUrl && (
            <div className="pt-3">
              <p className="text-xs font-bold text-slate-500 mb-2">EVIDENCIA / FOTO DE VISITA</p>
              <img
                src={evidenciaUrl}
                alt="Evidencia de visita"
                className="rounded-xl max-h-48 object-cover border border-slate-200 cursor-pointer"
                onClick={() => window.open(evidenciaUrl, '_blank')}
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
            {sesion.motivo && (
              <div className="bg-white/80 rounded-xl p-3">
                <p className="text-xs font-bold text-slate-500 mb-1">MOTIVO</p>
                <p className="text-sm text-slate-700">{sesion.motivo}</p>
              </div>
            )}
            {sesion.diagnostico && (
              <div className="bg-white/80 rounded-xl p-3">
                <p className="text-xs font-bold text-slate-500 mb-1">DIAGNÓSTICO</p>
                <p className="text-sm text-slate-700">{sesion.diagnostico}</p>
              </div>
            )}
            {sesion.observaciones && (
              <div className="bg-white/80 rounded-xl p-3">
                <p className="text-xs font-bold text-slate-500 mb-1">OBSERVACIONES</p>
                <p className="text-sm text-slate-700">{sesion.observaciones}</p>
              </div>
            )}
            {sesion.plan_siguiente && (
              <div className="bg-white/80 rounded-xl p-3">
                <p className="text-xs font-bold text-slate-500 mb-1">PLAN SIGUIENTE VISITA</p>
                <p className="text-sm text-slate-700">{sesion.plan_siguiente}</p>
              </div>
            )}
          </div>

          {/* Tickets de la sesión */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">Tickets / Recetas</p>
              <button onClick={() => setShowTicketForm(v => !v)}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${cfg.btn}`}>
                <Plus className="h-3 w-3"/> Generar ticket
              </button>
            </div>

            {showTicketForm && (
              <form onSubmit={crearTicket} className="bg-white rounded-xl p-3 mb-3 space-y-2 border border-slate-200">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label text-xs">Tipo *</label>
                    <select className="input text-sm" value={ticketForm.tipo_ticket}
                      onChange={e => setTicketForm(f => ({ ...f, tipo_ticket: e.target.value }))}>
                      {cfg.ticketTypes.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs">Próxima cita</label>
                    <input type="date" className="input text-sm" value={ticketForm.fecha_seguimiento}
                      onChange={e => setTicketForm(f => ({ ...f, fecha_seguimiento: e.target.value }))}/>
                  </div>
                </div>
                <div>
                  <label className="label text-xs">Título del ticket</label>
                  <input className="input text-sm" placeholder="Ej: Terapia conductual"
                    value={ticketForm.titulo}
                    onChange={e => setTicketForm(f => ({ ...f, titulo: e.target.value }))}/>
                </div>
                <div>
                  <label className="label text-xs">Contenido / Prescripción *</label>
                  <textarea className="input text-sm resize-none" rows={3} required
                    placeholder="Descripción detallada de la prescripción o indicación..."
                    value={ticketForm.contenido}
                    onChange={e => setTicketForm(f => ({ ...f, contenido: e.target.value }))}/>
                </div>
                <div>
                  <label className="label text-xs">Indicaciones adicionales</label>
                  <textarea className="input text-sm resize-none" rows={2}
                    placeholder="Instrucciones de seguimiento..."
                    value={ticketForm.indicaciones}
                    onChange={e => setTicketForm(f => ({ ...f, indicaciones: e.target.value }))}/>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className={`text-sm px-3 py-1.5 rounded-lg font-semibold ${cfg.btn}`}>Generar</button>
                  <button type="button" onClick={() => setShowTicketForm(false)} className="btn-secondary text-sm">Cancelar</button>
                </div>
              </form>
            )}

            {loadingT ? (
              <div className="text-center py-3 text-slate-400 text-sm">Cargando tickets…</div>
            ) : tickets.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">Sin tickets generados.</p>
            ) : (
              <div className="space-y-2">
                {tickets.map(tk => (
                  <div key={tk.id} className="flex items-start gap-2 bg-white rounded-xl p-3 border border-slate-100">
                    <FileText className="h-4 w-4 text-slate-400 shrink-0 mt-0.5"/>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>{tk.tipo_ticket}</span>
                        <span className="text-sm font-semibold text-slate-700 truncate">{tk.titulo}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{tk.contenido}</p>
                      {tk.fecha_seguimiento && (
                        <p className="text-xs text-slate-400 mt-0.5">📅 Seguimiento: {tk.fecha_seguimiento}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => imprimirTicket(
                          { ...tk, ben_nombre: `${sesion.ben_nombre} ${sesion.ben_apellido}`, prof_nombre: sesion.prof_nombre },
                          tipo
                        )}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition" title="Imprimir">
                        <Printer className="h-3.5 w-3.5"/>
                      </button>
                      <button onClick={() => eliminarTicket(tk.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition">
                        <Trash2 className="h-3.5 w-3.5"/>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Utilidades de documentos ─────────────────────────────────────────────────
const COLOR_FOLDER = {
  blue:    { bg: 'bg-blue-50',    border: 'border-blue-200',   icon: 'text-blue-500',   badge: 'bg-blue-100 text-blue-700'   },
  indigo:  { bg: 'bg-indigo-50',  border: 'border-indigo-200', icon: 'text-indigo-500', badge: 'bg-indigo-100 text-indigo-700' },
  purple:  { bg: 'bg-purple-50',  border: 'border-purple-200', icon: 'text-purple-500', badge: 'bg-purple-100 text-purple-700' },
  emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200',icon: 'text-emerald-500',badge: 'bg-emerald-100 text-emerald-700'},
  cyan:    { bg: 'bg-cyan-50',    border: 'border-cyan-200',   icon: 'text-cyan-500',   badge: 'bg-cyan-100 text-cyan-700'   },
  orange:  { bg: 'bg-orange-50',  border: 'border-orange-200', icon: 'text-orange-500', badge: 'bg-orange-100 text-orange-700' },
  red:     { bg: 'bg-red-50',     border: 'border-red-200',    icon: 'text-red-500',    badge: 'bg-red-100 text-red-700'     },
};
const COLOR_OPTS = Object.keys(COLOR_FOLDER);

function tipoIcono(tipo) {
  if (tipo === 'pdf')    return '📄';
  if (tipo === 'word')   return '📝';
  if (tipo === 'excel')  return '📊';
  if (tipo === 'imagen') return '🖼️';
  return '📎';
}

function tamanoLegible(bytes) {
  if (!bytes) return '';
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1024*1024)  return `${(bytes/1024).toFixed(1)} KB`;
  return `${(bytes/1024/1024).toFixed(1)} MB`;
}

// ─── Panel de documentos por profesional ─────────────────────────────────────
function DocumentosPanel({ profesional, isAdmin }) {
  const [carpetas,    setCarpetas]    = useState([]);
  const [carpetaAct,  setCarpetaAct] = useState(null); // {id,nombre,color,...}
  const [docs,        setDocs]        = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Renombrar
  const [editandoId,  setEditandoId]  = useState(null);
  const [editNombre,  setEditNombre]  = useState('');
  const [editColor,   setEditColor]   = useState('blue');

  // Nueva carpeta
  const [showNueva,   setShowNueva]   = useState(false);
  const [nuevaNombre, setNuevaNombre] = useState('');
  const [nuevaColor,  setNuevaColor]  = useState('blue');

  const docRef = useRef(null);
  const token  = localStorage.getItem('cdi_token');

  const cargarCarpetas = useCallback(async () => {
    if (!profesional) return;
    setLoading(true);
    try {
      const data = await api.get(`/interv-prof/carpetas/${profesional.id}`);
      setCarpetas(Array.isArray(data) ? data : []);
    } catch { toast.error('Error al cargar carpetas.'); }
    finally { setLoading(false); }
  }, [profesional]);

  const cargarDocs = useCallback(async (carpeta) => {
    if (!carpeta) { setDocs([]); return; }
    setLoadingDocs(true);
    try {
      const data = await api.get(`/interv-prof/carpetas/${carpeta.id}/docs`);
      setDocs(Array.isArray(data) ? data : []);
    } catch { toast.error('Error al cargar documentos.'); }
    finally { setLoadingDocs(false); }
  }, []);

  useEffect(() => { cargarCarpetas(); }, [cargarCarpetas]);
  useEffect(() => { cargarDocs(carpetaAct); }, [carpetaAct, cargarDocs]);

  const abrirCarpeta = (c) => {
    setCarpetaAct(prev => prev?.id === c.id ? null : c);
    setDocs([]);
  };

  // Crear nueva carpeta
  const crearCarpeta = async (e) => {
    e.preventDefault();
    if (!nuevaNombre.trim()) return;
    try {
      await api.post('/interv-prof/carpetas', {
        user_id: profesional.id, nombre: nuevaNombre.trim(), color: nuevaColor
      });
      toast.success('Carpeta creada.');
      setShowNueva(false); setNuevaNombre(''); setNuevaColor('blue');
      cargarCarpetas();
    } catch { toast.error('Error al crear carpeta.'); }
  };

  // Guardar renombre
  const guardarRenombre = async (id) => {
    if (!editNombre.trim()) { setEditandoId(null); return; }
    try {
      await api.put(`/interv-prof/carpetas/${id}`, { nombre: editNombre.trim(), color: editColor });
      toast.success('Carpeta renombrada.');
      setEditandoId(null);
      cargarCarpetas();
      if (carpetaAct?.id === id) setCarpetaAct(prev => ({ ...prev, nombre: editNombre.trim(), color: editColor }));
    } catch { toast.error('Error al renombrar.'); }
  };

  // Eliminar carpeta (solo admin)
  const eliminarCarpeta = async (id) => {
    const ok = await confirm('¿Eliminar carpeta?', 'Se eliminarán todos sus documentos. Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/interv-prof/carpetas/${id}`);
      toast.success('Carpeta eliminada.');
      if (carpetaAct?.id === id) { setCarpetaAct(null); setDocs([]); }
      cargarCarpetas();
    } catch { toast.error('Error al eliminar carpeta.'); }
  };

  // Subir documento
  const subirDoc = async (e) => {
    const file = e.target.files[0];
    if (!file || !carpetaAct) return;
    const fd = new FormData();
    fd.append('documento', file);
    fd.append('nombre', file.name);
    try {
      const res = await fetch(`${BASE_URL}/api/interv-prof/carpetas/${carpetaAct.id}/docs`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error();
      toast.success('Documento subido.');
      cargarDocs(carpetaAct);
      cargarCarpetas();
    } catch { toast.error('Error al subir documento.'); }
    e.target.value = '';
  };

  // Eliminar documento (solo admin)
  const eliminarDoc = async (id) => {
    const ok = await confirm('¿Eliminar documento?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/interv-prof/docs/${id}`);
      toast.success('Documento eliminado.');
      cargarDocs(carpetaAct);
      cargarCarpetas();
    } catch { toast.error('Error al eliminar.'); }
  };

  if (!profesional) return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
      <Folder className="h-14 w-14 mb-3 opacity-20"/>
      <p className="text-sm">Selecciona un profesional para ver sus carpetas.</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header del panel */}
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-indigo-100 flex items-center justify-center shrink-0 overflow-hidden">
          {profesional.photo_path
            ? <img src={`${BASE_URL}${profesional.photo_path}`} className="h-full w-full object-cover" alt=""/>
            : <span className="font-bold text-indigo-700">{profesional.name?.[0]}</span>}
        </div>
        <div>
          <div className="font-bold text-slate-800">{profesional.name}</div>
          <div className="text-xs text-slate-400">
            {profesional.role === 'psicologa' ? '🧠 Psicóloga' : '🥗 Nutricionista'}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => setShowNueva(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition">
            <FolderPlus className="h-3.5 w-3.5"/> Nueva carpeta
          </button>
          <button onClick={cargarCarpetas} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition" title="Actualizar">
            <RefreshCw className="h-4 w-4"/>
          </button>
        </div>
      </div>

      {/* Formulario nueva carpeta */}
      {showNueva && (
        <form onSubmit={crearCarpeta} className="bg-white border border-indigo-200 rounded-2xl p-4 space-y-3">
          <h4 className="font-bold text-indigo-700 text-sm flex items-center gap-2">
            <FolderPlus className="h-4 w-4"/> Nueva carpeta
          </h4>
          <div className="flex gap-3">
            <input className="input flex-1 text-sm" placeholder="Nombre de la carpeta…"
              value={nuevaNombre} onChange={e => setNuevaNombre(e.target.value)} required/>
            <select className="input w-36 text-sm" value={nuevaColor}
              onChange={e => setNuevaColor(e.target.value)}>
              {COLOR_OPTS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="text-sm px-4 py-1.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700">Crear</button>
            <button type="button" onClick={() => setShowNueva(false)} className="btn-secondary text-sm">Cancelar</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="h-7 w-7 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"/>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {carpetas.length === 0 && (
            <p className="text-sm text-slate-400 italic text-center py-8">Sin carpetas registradas.</p>
          )}

          {carpetas.map(c => {
            const cfg  = COLOR_FOLDER[c.color] || COLOR_FOLDER.blue;
            const open = carpetaAct?.id === c.id;

            return (
              <div key={c.id} className={`rounded-2xl border ${cfg.border} overflow-hidden`}>
                {/* Cabecera de carpeta */}
                <div className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-white/60 transition ${cfg.bg}`}
                  onClick={() => {
                    if (editandoId === c.id) return;
                    abrirCarpeta(c);
                  }}>
                  {open
                    ? <FolderOpen className={`h-5 w-5 shrink-0 ${cfg.icon}`}/>
                    : <Folder className={`h-5 w-5 shrink-0 ${cfg.icon}`}/>}

                  {/* Editar nombre inline */}
                  {editandoId === c.id ? (
                    <div className="flex items-center gap-2 flex-1" onClick={e => e.stopPropagation()}>
                      <input className="input text-sm flex-1 py-1"
                        value={editNombre} onChange={e => setEditNombre(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') guardarRenombre(c.id); if (e.key === 'Escape') setEditandoId(null); }}
                        autoFocus/>
                      <select className="input text-xs py-1 w-28" value={editColor}
                        onChange={e => setEditColor(e.target.value)}>
                        {COLOR_OPTS.map(col => <option key={col} value={col}>{col}</option>)}
                      </select>
                      <button onClick={() => guardarRenombre(c.id)}
                        className="p-1 rounded-lg bg-green-100 text-green-600 hover:bg-green-200">
                        <Check className="h-4 w-4"/>
                      </button>
                      <button onClick={() => setEditandoId(null)}
                        className="p-1 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200">
                        <X className="h-4 w-4"/>
                      </button>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0">
                      <span className="font-semibold text-slate-800 text-sm">{c.nombre}</span>
                      {c.total_docs > 0 && (
                        <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full font-bold ${cfg.badge}`}>
                          {c.total_docs}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Acciones */}
                  <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                    {/* Renombrar — cualquier profesional puede renombrar su propia carpeta */}
                    {editandoId !== c.id && (
                      <button title="Renombrar" onClick={() => {
                        setEditandoId(c.id); setEditNombre(c.nombre); setEditColor(c.color || 'blue');
                      }} className="p-1.5 rounded-lg hover:bg-white text-slate-400 hover:text-indigo-600 transition">
                        <Pencil className="h-3.5 w-3.5"/>
                      </button>
                    )}
                    {/* Eliminar — solo admins */}
                    {isAdmin ? (
                      <button title="Eliminar carpeta" onClick={() => eliminarCarpeta(c.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition">
                        <Trash2 className="h-3.5 w-3.5"/>
                      </button>
                    ) : (
                      <span title="Solo el administrador puede eliminar" className="p-1.5 text-slate-200">
                        <Lock className="h-3.5 w-3.5"/>
                      </span>
                    )}
                    {open ? <ChevronUp className="h-4 w-4 text-slate-400"/> : <ChevronDown className="h-4 w-4 text-slate-400"/>}
                  </div>
                </div>

                {/* Contenido de la carpeta abierta */}
                {open && (
                  <div className="bg-white px-4 pb-4 border-t border-slate-100">
                    {/* Barra subir documento */}
                    <div className="flex items-center gap-3 py-3 border-b border-slate-100 mb-3">
                      <label className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl text-xs font-bold text-indigo-700 transition">
                        <Upload className="h-3.5 w-3.5"/> Subir documento
                        <input ref={docRef} type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt"
                          className="hidden" onChange={subirDoc}/>
                      </label>
                      <span className="text-xs text-slate-400">PDF, Word, Excel, Imagen — máx 30 MB</span>
                    </div>

                    {/* Lista de documentos */}
                    {loadingDocs ? (
                      <div className="flex justify-center py-5">
                        <div className="h-5 w-5 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"/>
                      </div>
                    ) : docs.length === 0 ? (
                      <p className="text-sm text-slate-400 italic text-center py-5">
                        Carpeta vacía. Sube el primer documento.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {docs.map(doc => (
                          <div key={doc.id}
                            className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 transition border border-slate-100">
                            <span className="text-xl shrink-0">{tipoIcono(doc.tipo_archivo)}</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-semibold text-slate-700 truncate">{doc.nombre}</div>
                              <div className="text-xs text-slate-400 flex items-center gap-2">
                                {tamanoLegible(doc.tamano)}
                                {doc.subido_por_nombre && <span>· {doc.subido_por_nombre}</span>}
                                <span>· {new Date(doc.created_at).toLocaleDateString('es-SV')}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <a
                                href={`${BASE_URL}/uploads/prof_docs/${doc.archivo_path}`}
                                target="_blank" rel="noopener noreferrer"
                                title="Ver / Descargar"
                                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-indigo-600 transition">
                                <Eye className="h-4 w-4"/>
                              </a>
                              <a
                                href={`${BASE_URL}/uploads/prof_docs/${doc.archivo_path}`}
                                download={doc.nombre}
                                title="Descargar"
                                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-400 hover:text-indigo-600 transition">
                                <Download className="h-4 w-4"/>
                              </a>
                              {isAdmin && (
                                <button onClick={() => eliminarDoc(doc.id)}
                                  title="Eliminar documento"
                                  className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition">
                                  <Trash2 className="h-4 w-4"/>
                                </button>
                              )}
                              {!isAdmin && (
                                <span title="Solo el administrador puede eliminar" className="p-1.5 text-slate-200">
                                  <Lock className="h-3.5 w-3.5"/>
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────
export default function IntervencionesProfesionales() {
  const { confirm, dialogProps } = useConfirm();
  const { user }       = useAuth();
  const [searchParams] = useSearchParams();
  const isAdmin = ['superadmin','directora'].includes(user?.role);

  const initTipo = () => {
    const p = searchParams.get('tipo');
    if (p === 'psicologia' || p === 'nutricion') return p;
    if (user?.role === 'psicologa')     return 'psicologia';
    if (user?.role === 'nutricionista') return 'nutricion';
    return 'psicologia';
  };

  const [tipo,          setTipo]         = useState(initTipo);
  const [tab,           setTab]          = useState('sesiones');
  const [anio,          setAnio]         = useState(2027);
  const [sesiones,      setSesiones]     = useState([]);
  const [beneficiarios, setBeneficiarios]= useState([]);
  const [benFiltro,     setBenFiltro]    = useState(null);
  const [busqueda,      setBusqueda]     = useState('');
  const [loading,       setLoading]      = useState(true);
  const [showForm,      setShowForm]     = useState(false);
  const [allBens,       setAllBens]      = useState([]);
  const [profesionales, setProfesionales]= useState([]);
  const [actividades,   setActividades]  = useState([]);
  const [showActForm,   setShowActForm]  = useState(false);
  const [actForm,       setActForm]      = useState({
    tipo: 'psicologia', anio: 2027, mes: new Date().getMonth() + 1,
    titulo: '', descripcion: '', participantes: 0
  });
  const [profDocs,      setProfDocs]     = useState(null); // profesional seleccionado en tab documentos
  const [resumen,       setResumen]      = useState([]);   // todos los bens con flags de control
  const [tutorSel,      setTutorSel]     = useState(null); // tutor del beneficiario seleccionado en form
  const [sidebarOpen,   setSidebarOpen]  = useState({ control: true, sinControl: false });
  const evidenciaRef = useRef(null);

  const cfg = TIPO_CONFIG[tipo];

  const FORM_BLANK = {
    beneficiario_id: '', tipo, fecha: new Date().toISOString().split('T')[0],
    anio, motivo:'', observaciones:'', diagnostico:'', plan_siguiente:''
  };
  const [form, setForm] = useState(FORM_BLANK);

  // ── Carga de datos ─────────────────────────────────────────────────────────
  const loadSesiones = useCallback(async () => {
    setLoading(true);
    try {
      const params = { tipo, anio };
      if (benFiltro) params.beneficiario_id = benFiltro;
      setSesiones(await api.get('/interv-prof/sesiones', params));
    } catch { toast.error('Error al cargar sesiones.'); }
    finally { setLoading(false); }
  }, [tipo, anio, benFiltro]);

  const loadBeneficiarios = useCallback(async () => {
    try { setBeneficiarios(await api.get('/interv-prof/beneficiarios', { tipo })); }
    catch {}
  }, [tipo]);

  const loadAllBens = useCallback(async () => {
    try {
      const data = await api.get('/interv-prof/todos-beneficiarios');
      setAllBens(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Error cargando beneficiarios:', e);
      toast.error('No se pudieron cargar los beneficiarios. Verifica la conexión.');
      setAllBens([]);
    }
  }, []);

  const loadProfesionales = useCallback(async () => {
    try { setProfesionales(await api.get('/interv-prof/profesionales')); }
    catch {}
  }, []);

  const loadResumen = useCallback(async () => {
    try { setResumen(await api.get('/interv-prof/beneficiarios-resumen')); }
    catch {}
  }, []);

  const loadActividades = useCallback(async () => {
    try { setActividades(await api.get('/interv-prof/actividades', { tipo, anio })); }
    catch {}
  }, [tipo, anio]);

  useEffect(() => {
    loadSesiones();
    loadBeneficiarios();
    loadAllBens();
    loadProfesionales();
    loadResumen();
  }, [loadSesiones, loadBeneficiarios, loadAllBens, loadProfesionales, loadResumen]);

  useEffect(() => { if (tab === 'actividades') loadActividades(); }, [tab, loadActividades]);

  const cambiarTipo = (t) => {
    setTipo(t);
    setBenFiltro(null);
    setForm(f => ({ ...f, tipo: t }));
  };

  // ── Crear sesión con evidencia ─────────────────────────────────────────────
  const crearSesion = async (e) => {
    e.preventDefault();
    if (!form.beneficiario_id) { toast.error('Selecciona un beneficiario'); return; }
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      fd.append('tipo', tipo);
      fd.append('anio', anio);
      if (evidenciaRef.current?.files[0]) fd.append('evidencia', evidenciaRef.current.files[0]);

      const token = localStorage.getItem(TOKEN_KEY);
      const res = await fetch(`${BASE_URL}/api/interv-prof/sesiones`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Error'); }

      toast.success('Sesión registrada con éxito.');
      setShowForm(false);
      setForm(FORM_BLANK);
      setTutorSel(null);
      if (evidenciaRef.current) evidenciaRef.current.value = '';
      loadSesiones();
      loadBeneficiarios();
    } catch (err) { toast.error(err.message || 'Error al guardar.'); }
  };

  const eliminarSesion = async (id) => {
    const ok = await confirm('¿Eliminar sesión?', 'Se eliminarán todos sus tickets. Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/interv-prof/sesiones/${id}`); toast.success('Sesión eliminada.'); }
    catch { toast.error('Error al eliminar.'); return; }
    loadSesiones();
    loadBeneficiarios();
  };

  const crearActividad = async (e) => {
    e.preventDefault();
    try {
      await api.post('/interv-prof/actividades', { ...actForm, tipo, anio });
      toast.success('Actividad registrada.');
      setShowActForm(false);
      loadActividades();
    } catch { toast.error('Error al registrar actividad.'); }
  };

  const eliminarActividad = async (id) => {
    const ok = await confirm('¿Eliminar actividad?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/interv-prof/actividades/${id}`); } catch { toast.error('Error al eliminar.'); return; }
    loadActividades();
  };

  const sesionesFiltradas = sesiones.filter(s => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return `${s.ben_nombre} ${s.ben_apellido}`.toLowerCase().includes(q)
        || s.motivo?.toLowerCase().includes(q)
        || s.diagnostico?.toLowerCase().includes(q);
  });

  const psicologas     = profesionales.filter(p => p.role === 'psicologa');
  const nutricionistas = profesionales.filter(p => p.role === 'nutricionista');

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 max-w-6xl">

      {/* Header */}
      <div className={`rounded-2xl bg-gradient-to-br ${cfg.header} text-white px-6 py-5`}>
        <div className="flex items-center gap-3 mb-1">
          <cfg.icon className="h-7 w-7"/>
          <h1 className="text-2xl font-extrabold">Intervenciones Profesionales</h1>
        </div>
        <p className="text-white/70 text-sm">Control de sesiones, diagnósticos, recetas y actividades</p>
      </div>

      {/* Panel de profesionales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Psicólogas */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Brain className="h-4 w-4 text-indigo-600"/>
            <h3 className="font-bold text-slate-700 text-sm">Psicólogas del CDI</h3>
          </div>
          <div className="space-y-2">
            {psicologas.length === 0
              ? <p className="text-xs text-slate-400 italic">Sin psicólogas registradas</p>
              : psicologas.map(p => (
                <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl bg-indigo-50 border border-indigo-100">
                  <div className="h-9 w-9 rounded-xl bg-indigo-200 flex items-center justify-center overflow-hidden shrink-0">
                    {p.photo_path
                      ? <img src={`${BASE_URL}${p.photo_path}`} alt={p.name} className="h-full w-full object-cover"/>
                      : <span className="font-bold text-indigo-700 text-sm">{p.name?.[0]}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-slate-700 truncate">{p.name}</div>
                    <div className="text-xs text-slate-400">{p.phone || p.email || 'psicologa@cdi'}</div>
                  </div>
                  <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-semibold">
                    usuario: {p.username || 'psicologa'}
                  </span>
                </div>
              ))
            }
          </div>
        </div>

        {/* Nutricionistas */}
        <div className="card">
          <div className="flex items-center gap-2 mb-3">
            <Utensils className="h-4 w-4 text-emerald-600"/>
            <h3 className="font-bold text-slate-700 text-sm">Nutricionistas del CDI</h3>
          </div>
          <div className="space-y-2">
            {nutricionistas.length === 0
              ? <p className="text-xs text-slate-400 italic">Sin nutricionistas registradas</p>
              : nutricionistas.map(p => (
                <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl bg-emerald-50 border border-emerald-100">
                  <div className="h-9 w-9 rounded-xl bg-emerald-200 flex items-center justify-center overflow-hidden shrink-0">
                    {p.photo_path
                      ? <img src={`${BASE_URL}${p.photo_path}`} alt={p.name} className="h-full w-full object-cover"/>
                      : <span className="font-bold text-emerald-700 text-sm">{p.name?.[0]}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold text-slate-700 truncate">{p.name}</div>
                    <div className="text-xs text-slate-400">{p.phone || p.email || 'nutricionista@cdi'}</div>
                  </div>
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">
                    usuario: {p.username || 'nutricionista'}
                  </span>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* Toggle tipo + año */}
      <div className="flex items-center gap-3 flex-wrap">
        {(isAdmin || ['psicologa','nutricionista'].includes(user?.role)) && (
          <>
            {['psicologia','nutricion'].map(t => {
              const c = TIPO_CONFIG[t];
              const active = tipo === t;
              return (
                <button key={t} onClick={() => cambiarTipo(t)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition border
                    ${active ? c.btn + ' border-transparent' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                  <c.icon className="h-4 w-4"/> {c.label}
                </button>
              );
            })}
          </>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-slate-500">Año:</span>
          <select className="input text-sm py-1.5 w-28" value={anio}
            onChange={e => setAnio(Number(e.target.value))}>
            {AÑOS.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex gap-1">
          {[
            { id: 'sesiones',    label: 'Sesiones',             icon: ClipboardList },
            { id: 'actividades', label: 'Actividades Mensuales', icon: Activity },
            { id: 'documentos',  label: 'Documentos',            icon: Folder },
          ].map(t => {
            const TIcon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all -mb-px
                  ${active ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                <TIcon className="h-4 w-4"/> {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ── SESIONES ──────────────────────────────────────────────────────── */}
      {tab === 'sesiones' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">

          {/* Sidebar: En control / Sin control */}
          {(() => {
            const enControl    = resumen.filter(b => b.has_psicologia || b.has_nutricion || b.has_chequeos || b.has_consultas);
            const sinControl   = resumen.filter(b => !b.has_psicologia && !b.has_nutricion && !b.has_chequeos && !b.has_consultas);
            const BADGES = [
              { key: 'has_chequeos',   label: 'Chequeo',  icon: FlaskConical, color: 'bg-green-100 text-green-700' },
              { key: 'has_consultas',  label: 'Consulta', icon: Stethoscope,  color: 'bg-blue-100 text-blue-700' },
              { key: 'has_nutricion',  label: 'Nutrición',icon: Apple,        color: 'bg-emerald-100 text-emerald-700' },
              { key: 'has_psicologia', label: 'Psicología',icon: Brain,       color: 'bg-indigo-100 text-indigo-700' },
            ];
            return (
              <div className="space-y-2">
                {/* Todos */}
                <button onClick={() => setBenFiltro(null)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold border transition
                    ${!benFiltro ? 'bg-white shadow border-slate-200 text-slate-800' : 'border-transparent text-slate-500 hover:bg-slate-100'}`}>
                  <Users className="h-4 w-4 text-slate-400"/>
                  <span>Todos</span>
                  <span className="ml-auto text-xs text-slate-400 font-normal">{resumen.length}</span>
                </button>

                {/* EN CONTROL */}
                <div className="rounded-2xl border border-green-200 overflow-hidden">
                  <button
                    onClick={() => setSidebarOpen(s => ({ ...s, control: !s.control }))}
                    className="w-full flex items-center gap-2 px-3 py-2.5 bg-green-50 hover:bg-green-100 transition">
                    <UserCheck className="h-4 w-4 text-green-600 shrink-0"/>
                    <span className="font-bold text-green-800 text-sm flex-1 text-left">En control</span>
                    <span className="text-xs bg-green-500 text-white rounded-full px-2 py-0.5 font-bold">{enControl.length}</span>
                    {sidebarOpen.control ? <ChevronUp className="h-3.5 w-3.5 text-green-600"/> : <ChevronDown className="h-3.5 w-3.5 text-green-600"/>}
                  </button>
                  {sidebarOpen.control && (
                    <div className="bg-white divide-y divide-slate-50 max-h-72 overflow-y-auto">
                      {enControl.length === 0 && (
                        <p className="text-xs text-slate-400 italic text-center py-4">Sin registros aún</p>
                      )}
                      {enControl.map(b => (
                        <button key={b.id}
                          onClick={() => setBenFiltro(b.id === benFiltro ? null : b.id)}
                          className={`w-full text-left px-3 py-2.5 hover:bg-slate-50 transition ${benFiltro === b.id ? 'bg-slate-100' : ''}`}>
                          <p className="text-xs font-semibold text-slate-800 truncate">{b.apellido}, {b.nombre}</p>
                          {b.tutor_nombre && <p className="text-[10px] text-slate-400 truncate">{b.tutor_nombre}</p>}
                          <div className="flex flex-wrap gap-1 mt-1">
                            {BADGES.filter(bg => b[bg.key]).map(bg => (
                              <span key={bg.key} className={`inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${bg.color}`}>
                                <bg.icon className="h-2.5 w-2.5"/>
                                {bg.label}
                              </span>
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* SIN CONTROL */}
                <div className="rounded-2xl border border-amber-200 overflow-hidden">
                  <button
                    onClick={() => setSidebarOpen(s => ({ ...s, sinControl: !s.sinControl }))}
                    className="w-full flex items-center gap-2 px-3 py-2.5 bg-amber-50 hover:bg-amber-100 transition">
                    <UserX className="h-4 w-4 text-amber-600 shrink-0"/>
                    <span className="font-bold text-amber-800 text-sm flex-1 text-left">Sin control</span>
                    <span className="text-xs bg-amber-500 text-white rounded-full px-2 py-0.5 font-bold">{sinControl.length}</span>
                    {sidebarOpen.sinControl ? <ChevronUp className="h-3.5 w-3.5 text-amber-600"/> : <ChevronDown className="h-3.5 w-3.5 text-amber-600"/>}
                  </button>
                  {sidebarOpen.sinControl && (
                    <div className="bg-white divide-y divide-slate-50 max-h-72 overflow-y-auto">
                      {sinControl.length === 0 && (
                        <p className="text-xs text-slate-400 italic text-center py-4">Todos tienen algún registro</p>
                      )}
                      {sinControl.map(b => (
                        <div key={b.id} className="px-3 py-2.5">
                          <p className="text-xs font-semibold text-slate-700 truncate">{b.apellido}, {b.nombre}</p>
                          {b.tutor_nombre && <p className="text-[10px] text-slate-400 truncate">{b.tutor_nombre}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Panel principal */}
          <div className="lg:col-span-3 space-y-4">
            {/* Toolbar */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
                <input
                  className="input pl-9"
                  placeholder="Buscar por nombre, motivo o diagnóstico…"
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                />
              </div>
              <button onClick={() => setShowForm(v => !v)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${cfg.btn}`}>
                <Plus className="h-4 w-4"/> Nueva sesión
              </button>
            </div>

            {/* Formulario nueva sesión */}
            {showForm && (
              <form onSubmit={crearSesion} className="card border-2 border-indigo-200 space-y-3">
                <h4 className={`font-bold flex items-center gap-2 ${tipo === 'psicologia' ? 'text-indigo-700' : 'text-emerald-700'}`}>
                  <cfg.icon className="h-4 w-4"/> Nueva sesión de {cfg.label}
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label text-xs">Beneficiario *</label>
                    <BenefBuscador
                      allBens={allBens}
                      value={form.beneficiario_id}
                      onChange={id => setForm(f => ({ ...f, beneficiario_id: id }))}
                      onTutorChange={t => setTutorSel(t)}
                    />
                    {tutorSel && (
                      <p className="text-xs text-primary-600 mt-1 flex items-center gap-1">
                        <User className="h-3 w-3"/> Tutor/a: <strong>{tutorSel}</strong>
                      </p>
                    )}
                    {allBens.length === 0 && (
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-xs text-orange-500">Sin beneficiarios.</p>
                        <button type="button" onClick={loadAllBens} className="text-xs text-primary-600 underline">Reintentar</button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="label text-xs">Fecha de la sesión *</label>
                    <input type="date" className="input" required value={form.fecha}
                      onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}/>
                  </div>
                </div>

                <div>
                  <label className="label text-xs">Motivo de la consulta</label>
                  <textarea className="input resize-none" rows={2}
                    placeholder="¿Por qué asistió el beneficiario?"
                    value={form.motivo}
                    onChange={e => setForm(f => ({ ...f, motivo: e.target.value }))}/>
                </div>
                <div>
                  <label className="label text-xs">Diagnóstico / Evaluación</label>
                  <textarea className="input resize-none" rows={2}
                    placeholder="Hallazgos clínicos o evaluación realizada…"
                    value={form.diagnostico}
                    onChange={e => setForm(f => ({ ...f, diagnostico: e.target.value }))}/>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label text-xs">Observaciones</label>
                    <textarea className="input resize-none" rows={2}
                      placeholder="Observaciones generales…"
                      value={form.observaciones}
                      onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}/>
                  </div>
                  <div>
                    <label className="label text-xs">Plan siguiente visita</label>
                    <textarea className="input resize-none" rows={2}
                      placeholder="Qué se trabajará en la próxima cita…"
                      value={form.plan_siguiente}
                      onChange={e => setForm(f => ({ ...f, plan_siguiente: e.target.value }))}/>
                  </div>
                </div>

                {/* Evidencia / Foto de visita */}
                <div>
                  <label className="label text-xs flex items-center gap-1.5">
                    <Image className="h-3.5 w-3.5"/> Foto de evidencia de la visita
                  </label>
                  <div className="flex items-center gap-3 mt-1">
                    <label className="cursor-pointer flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-semibold text-slate-600 transition border border-slate-200">
                      <Upload className="h-4 w-4"/> Subir foto
                      <input
                        ref={evidenciaRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => {
                          const f = e.target.files[0];
                          // preview si quieres: puedes agregar un estado para preview
                        }}
                      />
                    </label>
                    <span className="text-xs text-slate-400">JPG, PNG — máx 10 MB</span>
                  </div>
                </div>

                <div className="flex gap-2 pt-1 border-t border-slate-100">
                  <button type="submit" className={`text-sm px-4 py-2 rounded-xl font-bold ${cfg.btn}`}>
                    Registrar sesión
                  </button>
                  <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {/* Lista de sesiones */}
            {loading ? (
              <div className="flex justify-center py-10">
                <div className="h-8 w-8 border-4 border-slate-300 border-t-indigo-600 rounded-full animate-spin"/>
              </div>
            ) : sesionesFiltradas.length === 0 ? (
              <div className="text-center py-14 text-slate-400">
                <cfg.icon className="h-14 w-14 mx-auto mb-3 opacity-15"/>
                <p className="font-semibold text-slate-500">Sin sesiones registradas</p>
                <p className="text-sm mt-1">
                  {benFiltro
                    ? 'Este beneficiario no tiene sesiones de este tipo.'
                    : `Registra la primera sesión de ${cfg.label.toLowerCase()} para el año ${anio}.`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {sesionesFiltradas.map(s => (
                  <SesionCard
                    key={s.id}
                    sesion={s}
                    tipo={tipo}
                    isAdmin={isAdmin}
                    onEliminar={eliminarSesion}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── ACTIVIDADES MENSUALES ──────────────────────────────────────────── */}
      {tab === 'actividades' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Actividades grupales de {cfg.label} — {anio}</p>
            <button onClick={() => setShowActForm(v => !v)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${cfg.btn}`}>
              <Plus className="h-4 w-4"/> Registrar actividad
            </button>
          </div>

          {showActForm && (
            <form onSubmit={crearActividad} className="card border-2 border-indigo-200 space-y-3">
              <h4 className={`font-bold ${tipo === 'psicologia' ? 'text-indigo-700' : 'text-emerald-700'}`}>
                Nueva actividad mensual — {cfg.label} {anio}
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">Mes *</label>
                  <select className="input" required value={actForm.mes}
                    onChange={e => setActForm(f => ({ ...f, mes: Number(e.target.value) }))}>
                    {MESES.slice(1).map((m,i) => <option key={i+1} value={i+1}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label text-xs">Nº de participantes</label>
                  <input type="number" min="0" className="input" value={actForm.participantes}
                    onChange={e => setActForm(f => ({ ...f, participantes: Number(e.target.value) }))}/>
                </div>
              </div>
              <div>
                <label className="label text-xs">Título de la actividad *</label>
                <input className="input" required placeholder="Ej: Taller de manejo emocional"
                  value={actForm.titulo}
                  onChange={e => setActForm(f => ({ ...f, titulo: e.target.value }))}/>
              </div>
              <div>
                <label className="label text-xs">Descripción</label>
                <textarea className="input resize-none" rows={3} placeholder="Detalle de la actividad, objetivos…"
                  value={actForm.descripcion}
                  onChange={e => setActForm(f => ({ ...f, descripcion: e.target.value }))}/>
              </div>
              <div className="flex gap-2">
                <button type="submit" className={`text-sm px-4 py-2 rounded-xl font-bold ${cfg.btn}`}>Guardar actividad</button>
                <button type="button" onClick={() => setShowActForm(false)} className="btn-secondary text-sm">Cancelar</button>
              </div>
            </form>
          )}

          {actividades.length === 0 ? (
            <div className="text-center py-14 text-slate-400">
              <BookOpen className="h-14 w-14 mx-auto mb-3 opacity-15"/>
              <p className="font-semibold">Sin actividades para {cfg.label} en {anio}</p>
              <p className="text-sm mt-1">Registra la primera actividad mensual.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {actividades.map(act => (
                <div key={act.id} className={`rounded-2xl border p-4 ${cfg.card}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                        {MESES[act.mes]} {act.anio}
                      </span>
                      <p className="font-bold text-slate-700 mt-2 leading-tight">{act.titulo}</p>
                    </div>
                    <button onClick={() => eliminarActividad(act.id)}
                      className="p-1.5 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-500 transition shrink-0">
                      <Trash2 className="h-3.5 w-3.5"/>
                    </button>
                  </div>
                  {act.descripcion && <p className="text-sm text-slate-500 mt-2">{act.descripcion}</p>}
                  <div className="flex items-center gap-1 mt-3 text-xs text-slate-400 border-t border-white pt-2">
                    <User className="h-3 w-3"/>
                    <span>{act.participantes > 0 ? `${act.participantes} participantes` : 'Sin registro'}</span>
                    <span className="ml-auto">{act.prof_nombre}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── DOCUMENTOS ────────────────────────────────────────────────────── */}
      {tab === 'documentos' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">

          {/* Sidebar: selector de profesional */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2 mb-3">
              <Folder className="h-4 w-4 text-indigo-500"/> Profesional
            </h3>

            {['psicologa','nutricionista'].includes(user?.role) ? (
              <div className="text-xs text-slate-400 italic px-2">
                Mostrando tus carpetas personales.
              </div>
            ) : (
              <>
                <button
                  onClick={() => setProfDocs(null)}
                  className={`w-full text-left text-sm px-3 py-2 rounded-xl font-semibold transition
                    ${!profDocs ? 'bg-indigo-50 text-indigo-700 shadow-sm' : 'hover:bg-slate-50 text-slate-600'}`}>
                  — Seleccionar —
                </button>
                {profesionales.map(p => (
                  <button key={p.id}
                    onClick={() => setProfDocs(p)}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left transition
                      ${profDocs?.id === p.id ? 'bg-indigo-50 shadow-sm' : 'hover:bg-slate-50'}`}>
                    <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 overflow-hidden
                      ${p.role === 'psicologa' ? 'bg-indigo-100' : 'bg-emerald-100'}`}>
                      {p.photo_path
                        ? <img src={`${BASE_URL}${p.photo_path}`} className="h-full w-full object-cover" alt=""/>
                        : <span className={`text-xs font-bold ${p.role === 'psicologa' ? 'text-indigo-700' : 'text-emerald-700'}`}>{p.name?.[0]}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-slate-700 truncate">{p.name}</div>
                      <div className="text-xs text-slate-400">{p.role === 'psicologa' ? '🧠 Psicóloga' : '🥗 Nutricionista'}</div>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>

          {/* Panel principal de carpetas */}
          <div className="lg:col-span-3">
            <DocumentosPanel
              profesional={
                ['psicologa','nutricionista'].includes(user?.role)
                  ? (profesionales.find(p => p.id === user.id) || { id: user.id, name: user.name, role: user.role })
                  : profDocs
              }
              isAdmin={isAdmin}
            />
          </div>
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
