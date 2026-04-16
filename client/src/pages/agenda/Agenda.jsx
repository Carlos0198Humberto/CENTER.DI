/**
 * Agenda – Horario semanal editable, intervenciones CDI y tareas.
 */
import { useState, useEffect, useCallback } from 'react';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import {
  CalendarDays, BookOpen, CheckSquare, Plus, Trash2,
  Pencil, Check, X, ChevronLeft, ChevronRight, Settings,
} from 'lucide-react';

// ── Años / eje por año ────────────────────────────────────────────────────────
const AÑOS_INTERV = [2025, 2026, 2027];
const EJE_POR_ANIO = {
  2025: 'Alfabetismo',
  2026: 'Salud Sexual y Reproductiva',
  2027: 'Salud General',
};

// ── Días de semana (0=Dom no se usa, 1=Lun…7=Dom) ────────────────────────────
const DIAS_NOMBRE = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// ── Colores de tarjeta ────────────────────────────────────────────────────────
const COLOR_OPT = ['blue','green','cyan','purple','orange','red','yellow','pink'];
const COLOR_MAP = {
  blue:   { card: 'bg-blue-50 border-blue-200',   badge: 'bg-blue-100 text-blue-700',   dot: 'bg-blue-500' },
  green:  { card: 'bg-emerald-50 border-emerald-200', badge: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
  cyan:   { card: 'bg-cyan-50 border-cyan-200',   badge: 'bg-cyan-100 text-cyan-700',   dot: 'bg-cyan-500' },
  purple: { card: 'bg-purple-50 border-purple-200', badge: 'bg-purple-100 text-purple-700', dot: 'bg-purple-500' },
  orange: { card: 'bg-orange-50 border-orange-200', badge: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  red:    { card: 'bg-red-50 border-red-200',     badge: 'bg-red-100 text-red-700',     dot: 'bg-red-500' },
  yellow: { card: 'bg-yellow-50 border-yellow-200', badge: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
  pink:   { card: 'bg-pink-50 border-pink-200',   badge: 'bg-pink-100 text-pink-700',   dot: 'bg-pink-500' },
};

// ── Semana ISO ────────────────────────────────────────────────────────────────
function getISOWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return `${d.getUTCFullYear()}-W${String(Math.ceil(((d - yearStart) / 86400000 + 1) / 7)).padStart(2,'0')}`;
}

function isoWeekDates(isoWeek) {
  const [year, weekPart] = isoWeek.split('-W');
  const week = parseInt(weekPart);
  const jan4 = new Date(Date.UTC(parseInt(year), 0, 4));
  const start = new Date(jan4);
  start.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (week - 1) * 7);
  const end = new Date(start.getTime() + 6 * 86400000);
  return `${start.toLocaleDateString('es-SV',{month:'short',day:'numeric'})} – ${end.toLocaleDateString('es-SV',{month:'short',day:'numeric'})}`;
}

const CAT_COLORS = {
  tarea:    'bg-slate-100 text-slate-700',
  reunion:  'bg-purple-100 text-purple-700',
  actividad:'bg-green-100 text-green-700',
  aviso:    'bg-amber-100 text-amber-700',
};

const BLANK_BLOQUE = { dia_semana: 1, hora_inicio: '08:00', hora_fin: '10:30', tutores_nombres: '', titulo: '', grupo: '', tipo: 'Clase presencial', color: 'blue' };

// ─────────────────────────────────────────────────────────────────────────────
export default function Agenda() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const isAdmin = ['superadmin','directora'].includes(user?.role);
  const [tab, setTab] = useState('horario');

  // ── Horario semanal ─────────────────────────────────────────────────────────
  const [horario,       setHorario]       = useState([]);
  const [loadingHorario,setLoadingHorario]= useState(true);
  const [editingBloque, setEditingBloque] = useState(null); // bloque en edición
  const [showFormBloque,setShowFormBloque]= useState(false);
  const [newBloque,     setNewBloque]     = useState(BLANK_BLOQUE);

  // ── Intervenciones ─────────────────────────────────────────────────────────
  const [intervenciones, setIntervenciones] = useState([]);
  const [anioInterv,     setAnioInterv]     = useState(new Date().getFullYear());
  const [editingInterv,  setEditingInterv]  = useState(null);
  const [newInterv,      setNewInterv]      = useState({ eje:'', intervencion:'', dias_sugeridos:'', notas:'' });
  const [showFormInterv, setShowFormInterv] = useState(false);

  // ── Tareas ─────────────────────────────────────────────────────────────────
  const [tareas,      setTareas]      = useState([]);
  const [semana,      setSemana]      = useState(getISOWeek());
  const [newTarea,    setNewTarea]    = useState({ titulo:'', descripcion:'', dia_semana:'', hora_inicio:'', categoria:'tarea' });
  const [showFormTarea, setShowFormTarea] = useState(false);

  // ── Carga horario ──────────────────────────────────────────────────────────
  const loadHorario = useCallback(async () => {
    setLoadingHorario(true);
    try {
      const data = await api.get('/horario');
      setHorario(data);
    } catch { toast.error('Error al cargar horario.'); }
    finally { setLoadingHorario(false); }
  }, []);

  useEffect(() => { loadHorario(); }, [loadHorario]);

  // ── CRUD horario ───────────────────────────────────────────────────────────
  const crearBloque = async (e) => {
    e.preventDefault();
    try {
      await api.post('/horario', newBloque);
      toast.success('Bloque agregado.');
      setShowFormBloque(false);
      setNewBloque(BLANK_BLOQUE);
      loadHorario();
    } catch (err) { toast.error(err?.response?.data?.error || 'Error.'); }
  };

  const guardarBloque = async () => {
    try {
      await api.put(`/horario/${editingBloque.id}`, editingBloque);
      toast.success('Bloque actualizado.');
      setEditingBloque(null);
      loadHorario();
    } catch { toast.error('Error al actualizar.'); }
  };

  const eliminarBloque = async (id) => {
    const ok = await confirm('¿Eliminar bloque del horario?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/horario/${id}`);
      toast.success('Eliminado.');
      loadHorario();
    } catch { toast.error('Error al eliminar.'); }
  };

  // ── Agrupar horario por día ────────────────────────────────────────────────
  const horarioPorDia = [1,2,3,4,5].reduce((acc, dia) => {
    const bloques = horario.filter(b => b.dia_semana === dia).sort((a,b) => a.hora_inicio.localeCompare(b.hora_inicio));
    if (bloques.length) acc[dia] = bloques;
    return acc;
  }, {});

  // ── Carga intervenciones ───────────────────────────────────────────────────
  const loadIntervenciones = useCallback(async () => {
    try {
      const data = await api.get('/agenda/intervenciones', { anio: anioInterv });
      setIntervenciones(data);
    } catch { toast.error('Error al cargar intervenciones.'); }
  }, [anioInterv]);

  useEffect(() => { loadIntervenciones(); }, [loadIntervenciones]);

  const crearInterv = async (e) => {
    e.preventDefault();
    const eje = newInterv.eje || EJE_POR_ANIO[anioInterv] || '';
    try {
      await api.post('/agenda/intervenciones', { ...newInterv, eje, anio: anioInterv });
      toast.success('Intervención agregada.');
      setShowFormInterv(false);
      setNewInterv({ eje:'', intervencion:'', dias_sugeridos:'', notas:'' });
      loadIntervenciones();
    } catch (e) { toast.error(e?.response?.data?.error || 'Error.'); }
  };

  const guardarInterv = async (interv) => {
    try {
      await api.put(`/agenda/intervenciones/${interv.id}`, interv);
      toast.success('Actualizado.');
      setEditingInterv(null);
      loadIntervenciones();
    } catch { toast.error('Error.'); }
  };

  const eliminarInterv = async (id) => {
    const ok = await confirm('¿Eliminar intervención?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/agenda/intervenciones/${id}`); } catch { toast.error('Error al eliminar.'); return; }
    loadIntervenciones();
  };

  // ── Tareas ─────────────────────────────────────────────────────────────────
  const loadTareas = useCallback(async () => {
    try {
      const data = await api.get('/agenda/tareas', { semana });
      setTareas(data);
    } catch { toast.error('Error al cargar tareas.'); }
  }, [semana]);

  useEffect(() => { loadTareas(); }, [loadTareas]);

  const crearTarea = async (e) => {
    e.preventDefault();
    try {
      await api.post('/agenda/tareas', { ...newTarea, semana_iso: semana });
      toast.success('Tarea agregada.');
      setShowFormTarea(false);
      setNewTarea({ titulo:'', descripcion:'', dia_semana:'', hora_inicio:'', categoria:'tarea' });
      loadTareas();
    } catch (e) { toast.error(e?.response?.data?.error || 'Error.'); }
  };

  const toggleTarea = async (id) => {
    await api.put(`/agenda/tareas/${id}/toggle`, {});
    loadTareas();
  };

  const eliminarTarea = async (id) => {
    await api.delete(`/agenda/tareas/${id}`);
    loadTareas();
  };

  const navSemana = (dir) => {
    const [y, w] = semana.split('-W').map(Number);
    let nw = w + dir, ny = y;
    if (nw > 52) { nw = 1; ny += 1; }
    if (nw < 1)  { nw = 52; ny -= 1; }
    setSemana(`${ny}-W${String(nw).padStart(2,'00')}`);
  };

  // ── Helpers UI ─────────────────────────────────────────────────────────────
  const BloqueForm = ({ val, setVal, onSave, onCancel, submitLabel = 'Guardar' }) => (
    <div className="space-y-3 p-4 bg-slate-50 rounded-xl border border-slate-200 mt-2">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label text-xs">Día *</label>
          <select className="input" value={val.dia_semana}
            onChange={e => setVal(v => ({ ...v, dia_semana: Number(e.target.value) }))}>
            {[1,2,3,4,5].map(d => <option key={d} value={d}>{DIAS_NOMBRE[d]}</option>)}
          </select>
        </div>
        <div>
          <label className="label text-xs">Color</label>
          <select className="input" value={val.color}
            onChange={e => setVal(v => ({ ...v, color: e.target.value }))}>
            {COLOR_OPT.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label text-xs">Hora inicio *</label>
          <input type="time" className="input" value={val.hora_inicio}
            onChange={e => setVal(v => ({ ...v, hora_inicio: e.target.value }))}/>
        </div>
        <div>
          <label className="label text-xs">Hora fin</label>
          <input type="time" className="input" value={val.hora_fin || ''}
            onChange={e => setVal(v => ({ ...v, hora_fin: e.target.value }))}/>
        </div>
      </div>
      <div>
        <label className="label text-xs">Título *</label>
        <input className="input" placeholder="Ej: Clases Lunes AM" value={val.titulo}
          onChange={e => setVal(v => ({ ...v, titulo: e.target.value }))}/>
      </div>
      <div>
        <label className="label text-xs">Tutores / Responsables *</label>
        <input className="input" placeholder="Ej: Alisson & William" value={val.tutores_nombres}
          onChange={e => setVal(v => ({ ...v, tutores_nombres: e.target.value }))}/>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label text-xs">Grupo / Rango de edad</label>
          <input className="input" placeholder="Ej: 12–14 años" value={val.grupo || ''}
            onChange={e => setVal(v => ({ ...v, grupo: e.target.value }))}/>
        </div>
        <div>
          <label className="label text-xs">Tipo de actividad</label>
          <input className="input" placeholder="Ej: Clase presencial" value={val.tipo || ''}
            onChange={e => setVal(v => ({ ...v, tipo: e.target.value }))}/>
        </div>
      </div>
      <div className="flex gap-2">
        <button onClick={onSave} className="btn-primary text-sm flex items-center gap-1.5">
          <Check className="h-3.5 w-3.5"/> {submitLabel}
        </button>
        <button onClick={onCancel} className="btn-secondary text-sm">Cancelar</button>
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <CalendarDays className="h-6 w-6 text-primary-600"/> Agenda CDI
        </h1>
        <p className="text-slate-500 text-sm">Horario semanal, intervenciones y tareas pendientes</p>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex gap-1">
          {[
            { id: 'horario',        label: 'Horario Semanal', icon: CalendarDays },
            { id: 'intervenciones', label: 'Intervenciones',  icon: BookOpen },
            { id: 'tareas',         label: 'Tareas / Avisos', icon: CheckSquare },
          ].map(t => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold border-b-2 transition-all -mb-px
                  ${active ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-400 hover:text-slate-600'}`}>
                <Icon className="h-4 w-4"/> {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ── HORARIO SEMANAL ─────────────────────────────────────────────────── */}
      {tab === 'horario' && (
        <div className="space-y-5">
          {isAdmin && (
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Settings className="h-3.5 w-3.5"/> Como administrador puedes agregar, editar o eliminar bloques.
              </p>
              {!showFormBloque && (
                <button onClick={() => setShowFormBloque(true)}
                  className="btn-primary text-sm flex items-center gap-2">
                  <Plus className="h-4 w-4"/> Nuevo bloque
                </button>
              )}
            </div>
          )}

          {/* Formulario nuevo bloque */}
          {isAdmin && showFormBloque && (
            <div className="card border-2 border-primary-200">
              <h4 className="font-bold text-primary-700 mb-2 flex items-center gap-2">
                <Plus className="h-4 w-4"/> Agregar bloque al horario
              </h4>
              <BloqueForm
                val={newBloque}
                setVal={setNewBloque}
                onSave={crearBloque}
                onCancel={() => { setShowFormBloque(false); setNewBloque(BLANK_BLOQUE); }}
                submitLabel="Agregar"
              />
            </div>
          )}

          {loadingHorario ? (
            <div className="flex justify-center py-10">
              <div className="h-8 w-8 border-4 border-primary-300 border-t-primary-700 rounded-full animate-spin"/>
            </div>
          ) : Object.keys(horarioPorDia).length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <CalendarDays className="h-12 w-12 mx-auto mb-3 opacity-20"/>
              <p className="font-semibold">Sin bloques en el horario</p>
              {isAdmin && <p className="text-sm mt-1">Usa el botón "Nuevo bloque" para comenzar.</p>}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Object.entries(horarioPorDia).map(([dia, bloques]) => {
                const diaNum = Number(dia);
                return (
                  <div key={dia} className="card">
                    <h3 className="font-extrabold text-slate-800 text-base mb-3 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-primary-500 inline-block flex-shrink-0"/>
                      {DIAS_NOMBRE[diaNum]}
                    </h3>
                    <div className="space-y-2">
                      {bloques.map(bloque => {
                        const cmap = COLOR_MAP[bloque.color] || COLOR_MAP.blue;
                        if (editingBloque?.id === bloque.id) {
                          return (
                            <BloqueForm
                              key={bloque.id}
                              val={editingBloque}
                              setVal={setEditingBloque}
                              onSave={guardarBloque}
                              onCancel={() => setEditingBloque(null)}
                              submitLabel="Guardar cambios"
                            />
                          );
                        }
                        return (
                          <div key={bloque.id}
                            className={`rounded-xl p-3 border ${cmap.card} relative group`}>
                            <div className="flex items-start gap-3">
                              <div className={`w-1.5 rounded-full self-stretch ${cmap.dot}`}/>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-bold text-slate-700 text-sm truncate">{bloque.titulo}</p>
                                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${cmap.badge}`}>
                                    {bloque.tipo || 'Clase'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  🕐 {bloque.hora_inicio}{bloque.hora_fin ? ` – ${bloque.hora_fin}` : ''}
                                </p>
                                <p className="text-xs text-slate-500">👩‍🏫 {bloque.tutores_nombres}</p>
                                {bloque.grupo && <p className="text-xs text-slate-400">👥 {bloque.grupo}</p>}
                              </div>
                            </div>
                            {isAdmin && (
                              <div className="absolute top-2 right-2 hidden group-hover:flex gap-1">
                                <button onClick={() => setEditingBloque({ ...bloque })}
                                  className="p-1 rounded-lg bg-white shadow text-slate-400 hover:text-primary-600 transition">
                                  <Pencil className="h-3.5 w-3.5"/>
                                </button>
                                <button onClick={() => eliminarBloque(bloque.id)}
                                  className="p-1 rounded-lg bg-white shadow text-slate-400 hover:text-red-500 transition">
                                  <Trash2 className="h-3.5 w-3.5"/>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── INTERVENCIONES ──────────────────────────────────────────────────── */}
      {tab === 'intervenciones' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            {AÑOS_INTERV.map(a => (
              <button key={a} onClick={() => setAnioInterv(a)}
                className={`px-4 py-2 rounded-xl font-bold text-sm transition border
                  ${anioInterv === a
                    ? 'bg-primary-700 text-white border-primary-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
                {a} {a === new Date().getFullYear() ? '(actual)' : a < new Date().getFullYear() ? '(pasado)' : '(próximo)'}
              </button>
            ))}
          </div>

          <div className="bg-primary-50 border border-primary-200 rounded-xl p-4">
            <p className="text-xs font-bold text-primary-600 uppercase tracking-wide mb-1">Eje {anioInterv}</p>
            <p className="font-extrabold text-primary-800 text-lg">{EJE_POR_ANIO[anioInterv] || 'Sin definir'}</p>
          </div>

          <div className="space-y-2">
            {intervenciones.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <BookOpen className="h-10 w-10 mx-auto mb-2 opacity-30"/>
                <p>No hay intervenciones registradas para {anioInterv}.</p>
              </div>
            ) : intervenciones.map((interv, idx) => (
              <div key={interv.id} className="card border border-slate-200 flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center font-bold text-primary-700 text-sm">
                  {idx + 1}
                </div>
                <div className="flex-1 min-w-0">
                  {editingInterv?.id === interv.id ? (
                    <div className="space-y-2">
                      <input className="input text-sm" placeholder="Nombre de la intervención"
                        value={editingInterv.intervencion}
                        onChange={e => setEditingInterv(v => ({ ...v, intervencion: e.target.value }))}/>
                      <input className="input text-sm" placeholder="Eje"
                        value={editingInterv.eje}
                        onChange={e => setEditingInterv(v => ({ ...v, eje: e.target.value }))}/>
                      <input className="input text-sm" placeholder="Días sugeridos"
                        value={editingInterv.dias_sugeridos || ''}
                        onChange={e => setEditingInterv(v => ({ ...v, dias_sugeridos: e.target.value }))}/>
                      <textarea className="input text-sm resize-none" rows={2} placeholder="Notas"
                        value={editingInterv.notas || ''}
                        onChange={e => setEditingInterv(v => ({ ...v, notas: e.target.value }))}/>
                      <div className="flex gap-2">
                        <button onClick={() => guardarInterv(editingInterv)} className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1"><Check className="h-3 w-3"/> Guardar</button>
                        <button onClick={() => setEditingInterv(null)} className="btn-secondary text-xs px-3 py-1.5"><X className="h-3 w-3"/></button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="font-bold text-slate-800">
                        {interv.intervencion || <span className="text-slate-400 italic">Sin nombre (personalizar)</span>}
                      </p>
                      {interv.dias_sugeridos && <p className="text-xs text-slate-500 mt-0.5">📅 {interv.dias_sugeridos}</p>}
                      {interv.notas && <p className="text-xs text-slate-400 mt-0.5 italic">{interv.notas}</p>}
                    </>
                  )}
                </div>
                {editingInterv?.id !== interv.id && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => setEditingInterv({ ...interv })}
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition">
                      <Pencil className="h-4 w-4"/>
                    </button>
                    <button onClick={() => eliminarInterv(interv.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition">
                      <Trash2 className="h-4 w-4"/>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {!showFormInterv ? (
            <button onClick={() => setShowFormInterv(true)}
              className="btn-secondary flex items-center gap-2 text-sm">
              <Plus className="h-4 w-4"/> Agregar intervención {anioInterv}
            </button>
          ) : (
            <form onSubmit={crearInterv} className="card border-2 border-primary-200 space-y-3">
              <h4 className="font-bold text-primary-700">Nueva intervención — {anioInterv}</h4>
              <input className="input" placeholder="Nombre de la intervención *" required
                value={newInterv.intervencion}
                onChange={e => setNewInterv(v => ({ ...v, intervencion: e.target.value }))}/>
              <input className="input" placeholder={`Eje (por defecto: ${EJE_POR_ANIO[anioInterv] || ''})`}
                value={newInterv.eje}
                onChange={e => setNewInterv(v => ({ ...v, eje: e.target.value }))}/>
              <input className="input" placeholder="Días sugeridos (ej: Martes y Jueves)"
                value={newInterv.dias_sugeridos}
                onChange={e => setNewInterv(v => ({ ...v, dias_sugeridos: e.target.value }))}/>
              <textarea className="input resize-none" rows={2} placeholder="Notas..."
                value={newInterv.notas}
                onChange={e => setNewInterv(v => ({ ...v, notas: e.target.value }))}/>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary text-sm">Agregar</button>
                <button type="button" onClick={() => setShowFormInterv(false)} className="btn-secondary text-sm">Cancelar</button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ── TAREAS / AVISOS ─────────────────────────────────────────────────── */}
      {tab === 'tareas' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <button onClick={() => navSemana(-1)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition">
              <ChevronLeft size={18}/>
            </button>
            <div className="text-center">
              <p className="font-bold text-slate-700">{semana}</p>
              <p className="text-xs text-slate-400">{isoWeekDates(semana)}</p>
            </div>
            <button onClick={() => navSemana(1)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition">
              <ChevronRight size={18}/>
            </button>
            <button onClick={() => setSemana(getISOWeek())} className="btn-secondary text-xs px-3 py-1.5 ml-2">Hoy</button>
          </div>

          {tareas.length === 0 ? (
            <div className="text-center py-8 text-slate-400">
              <CheckSquare className="h-10 w-10 mx-auto mb-2 opacity-30"/>
              <p>Sin tareas para esta semana.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tareas.map(t => (
                <div key={t.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border transition
                    ${t.completada ? 'bg-slate-50 border-slate-100 opacity-60' : 'bg-white border-slate-200'}`}>
                  <button onClick={() => toggleTarea(t.id)}
                    className={`flex-shrink-0 w-6 h-6 rounded-lg border-2 flex items-center justify-center transition
                      ${t.completada ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300 hover:border-green-400'}`}>
                    {t.completada && <Check size={12}/>}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={`font-semibold text-sm ${t.completada ? 'line-through text-slate-400' : 'text-slate-800'}`}>{t.titulo}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      {t.dia_semana && <span>{DIAS_NOMBRE[t.dia_semana] || `Día ${t.dia_semana}`}</span>}
                      {t.hora_inicio && <span>{t.hora_inicio}</span>}
                      <span className={`px-2 py-0.5 rounded-full font-bold ${CAT_COLORS[t.categoria] || CAT_COLORS.tarea}`}>{t.categoria}</span>
                    </div>
                    {t.descripcion && <p className="text-xs text-slate-400 mt-0.5 italic">{t.descripcion}</p>}
                  </div>
                  <button onClick={() => eliminarTarea(t.id)}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition flex-shrink-0">
                    <Trash2 size={15}/>
                  </button>
                </div>
              ))}
            </div>
          )}

          {!showFormTarea ? (
            <button onClick={() => setShowFormTarea(true)} className="btn-secondary flex items-center gap-2 text-sm">
              <Plus className="h-4 w-4"/> Agregar tarea / aviso
            </button>
          ) : (
            <form onSubmit={crearTarea} className="card border-2 border-primary-200 space-y-3">
              <h4 className="font-bold text-primary-700">Nueva tarea / aviso</h4>
              <input className="input" placeholder="Título *" required
                value={newTarea.titulo}
                onChange={e => setNewTarea(v => ({ ...v, titulo: e.target.value }))}/>
              <textarea className="input resize-none" rows={2} placeholder="Descripción..."
                value={newTarea.descripcion}
                onChange={e => setNewTarea(v => ({ ...v, descripcion: e.target.value }))}/>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label text-xs">Día</label>
                  <select className="input" value={newTarea.dia_semana}
                    onChange={e => setNewTarea(v => ({ ...v, dia_semana: e.target.value }))}>
                    <option value="">General</option>
                    {[1,2,3,4,5].map(d => <option key={d} value={d}>{DIAS_NOMBRE[d]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label text-xs">Hora</label>
                  <input type="time" className="input" value={newTarea.hora_inicio}
                    onChange={e => setNewTarea(v => ({ ...v, hora_inicio: e.target.value }))}/>
                </div>
                <div>
                  <label className="label text-xs">Categoría</label>
                  <select className="input" value={newTarea.categoria}
                    onChange={e => setNewTarea(v => ({ ...v, categoria: e.target.value }))}>
                    <option value="tarea">Tarea</option>
                    <option value="aviso">Aviso</option>
                    <option value="reunion">Reunión</option>
                    <option value="actividad">Actividad</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary text-sm">Agregar</button>
                <button type="button" onClick={() => setShowFormTarea(false)} className="btn-secondary text-sm">Cancelar</button>
              </div>
            </form>
          )}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
