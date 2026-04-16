import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import {
  BookOpen, Plus, Edit2, Trash2, X, Check,
  Printer, ChevronLeft, ChevronRight, Users,
} from 'lucide-react';

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const SEMANAS = ['1ra semana','2da semana','3ra semana','4ta semana'];

const emptyForm = {
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  week: '',
  theme: '',
  objective: '',
  activities: '',
  observations: '',
  status: 'borrador',
  materials: [],
};

export default function Planificacion() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const hoy = new Date();
  const anioDefault = Math.max(2027, hoy.getFullYear()); // mínimo 2027
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [anio, setAnio] = useState(anioDefault);
  const [tutores, setTutores] = useState([]);
  const [tutorSel, setTutorSel] = useState(null); // null = el propio usuario (tutor)
  const [plannings, setPlannings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [newMaterial, setNewMaterial] = useState('');
  const [saving, setSaving] = useState(false);
  const [expandido, setExpandido] = useState(null);

  const isAdmin = ['superadmin', 'directora'].includes(user?.role);

  // Cargar tutores (solo para admin)
  useEffect(() => {
    if (isAdmin) {
      api.get('/users').then(data => {
        const ts = data.filter(u => u.role === 'tutor' && u.status === 'activo');
        setTutores(ts);
        if (ts.length > 0 && tutorSel === null) setTutorSel(ts[0].id);
      }).catch(() => {});
    }
  }, [isAdmin]);

  const tutorId = isAdmin ? tutorSel : user?.id;
  const tutorNombre = isAdmin
    ? tutores.find(t => t.id === tutorSel)?.name || 'Tutor'
    : user?.name;

  const load = async () => {
    if (!tutorId) return;
    setLoading(true);
    try {
      const data = await api.get('/plannings', { tutor_id: tutorId, month: mes, year: anio });
      setPlannings(data);
    } catch {
      toast.error('Error al cargar planificaciones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [tutorId, mes, anio]);

  const prevMes = () => {
    if (mes === 1) {
      if (anio <= 2027) return; // no retroceder antes de 2027
      setMes(12); setAnio(a => a - 1);
    } else setMes(m => m - 1);
  };
  const nextMes = () => {
    if (mes === 12) { setMes(1); setAnio(a => a + 1); }
    else setMes(m => m + 1);
  };

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, month: mes, year: anio });
    setShowForm(true);
    setExpandido(null);
  };

  const openEdit = (p) => {
    setEditing(p.id);
    setForm({
      month: p.month, year: p.year, week: p.week || '',
      theme: p.theme || '', objective: p.objective || '',
      activities: p.activities || '', observations: p.observations || '',
      status: p.status, materials: p.materials || [],
    });
    setShowForm(true);
    setExpandido(null);
  };

  const addMaterial = () => {
    if (!newMaterial.trim()) return;
    setForm(f => ({ ...f, materials: [...f.materials, newMaterial.trim()] }));
    setNewMaterial('');
  };

  const removeMaterial = (i) => {
    setForm(f => ({ ...f, materials: f.materials.filter((_, idx) => idx !== i) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, tutor_id: tutorId };
      if (editing) {
        await api.put(`/plannings/${editing}`, payload);
        toast.success('Planificación actualizada.');
      } else {
        await api.post('/plannings', payload);
        toast.success('Planificación guardada.');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar planificación?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/plannings/${id}`); toast.success('Eliminada.'); load(); }
    catch { toast.error('Error al eliminar.'); }
  };

  // Agrupar por semana
  const porSemana = SEMANAS.reduce((acc, s) => {
    acc[s] = plannings.filter(p => p.week === s);
    return acc;
  }, {});
  const sinSemana = plannings.filter(p => !p.week || p.week === '');

  const imprimir = () => {
    const filas = plannings.map(p => `
      <tr>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;font-weight:600">${p.week || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${p.theme || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${p.objective || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${p.activities || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${(p.materials || []).join(', ') || '—'}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${p.observations || '—'}</td>
      </tr>`).join('');

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Planificación ${MESES[mes]} ${anio}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; color: #1e293b; }
        h2 { color: #1e3a5f; margin: 0; }
        h3 { color: #be185d; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
        th { background: #1e3a5f; color: white; padding: 8px 10px; text-align: left; }
        tr:hover { background: #f8fafc; }
        .meta { margin-top: 6px; font-size: 12px; color: #64748b; }
        @media print { button { display: none; } }
      </style>
    </head><body>
      <h2>Centro de Desarrollo Integral — CDI ES-0030</h2>
      <h3>Planificación de Actividades Grupales — ${MESES[mes]} ${anio}</h3>
      <p class="meta">Tutor/a: <strong>${tutorNombre}</strong> &nbsp;·&nbsp; Total de registros: ${plannings.length}</p>
      <button onclick="window.print()" style="margin:14px 0;padding:7px 18px;background:#1e3a5f;color:white;border:none;border-radius:4px;cursor:pointer">Imprimir</button>
      <table>
        <thead>
          <tr>
            <th>Semana</th><th>Eje Temático</th><th>Objetivo</th>
            <th>Actividades</th><th>Materiales</th><th>Observaciones</th>
          </tr>
        </thead>
        <tbody>${filas || '<tr><td colspan="6" style="text-align:center;padding:20px;color:#94a3b8">Sin planificaciones registradas</td></tr>'}</tbody>
      </table>
      <div style="margin-top:32px;display:flex;justify-content:space-between">
        <div style="text-align:center;border-top:1px solid #334155;padding-top:6px;width:220px">
          <div style="font-size:11px;color:#64748b">Firma Tutor/a</div>
        </div>
        <div style="text-align:center;border-top:1px solid #334155;padding-top:6px;width:220px">
          <div style="font-size:12px;font-weight:bold">Yessenia de los Ángeles Velásquez de Márquez</div>
          <div style="font-size:11px;color:#64748b">Directora — CDI ES-0030</div>
        </div>
      </div>
      <p style="margin-top:20px;font-size:10px;color:#94a3b8">Generado: ${new Date().toLocaleDateString('es-SV')}</p>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary-600" /> Planificación de Grupo
          </h1>
          <p className="text-slate-500 text-sm">{plannings.length} planificación(es) para {MESES[mes]} {anio}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" /> Imprimir
          </button>
          <button onClick={openNew} className="btn-primary flex items-center gap-2 text-sm">
            <Plus className="h-4 w-4" /> Nueva planificación
          </button>
        </div>
      </div>

      {/* Controles */}
      <div className="card p-4 space-y-3">
        {/* Selector de mes */}
        <div className="flex items-center gap-2">
          <button onClick={prevMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-lg font-bold text-slate-800 w-44 text-center">{MESES[mes]} {anio}</span>
          <button onClick={nextMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Selector de tutor (solo admin/directora) */}
        {isAdmin && tutores.length > 0 && (
          <div className="flex items-center gap-3">
            <Users className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <select
              value={tutorSel || ''}
              onChange={e => setTutorSel(parseInt(e.target.value))}
              className="input w-64"
            >
              {tutores.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Formulario */}
      {showForm && (
        <div className="card border-2 border-primary-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-primary-700 flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              {editing ? 'Editar planificación' : 'Nueva planificación'}
            </h4>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">Mes *</label>
                <select name="month" value={form.month} onChange={handle} className="input">
                  {MESES.slice(1).map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Año *</label>
                <input name="year" type="number" value={form.year} onChange={handle} className="input" min="2027" max="2037" />
              </div>
              <div>
                <label className="label">Semana</label>
                <select name="week" value={form.week} onChange={handle} className="input">
                  <option value="">— General —</option>
                  {SEMANAS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Estado</label>
                <select name="status" value={form.status} onChange={handle} className="input">
                  <option value="borrador">Borrador</option>
                  <option value="enviada">Enviada</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Eje temático / Tema</label>
                <input name="theme" value={form.theme} onChange={handle} className="input" placeholder="Ej: Nutrición saludable" />
              </div>
              <div>
                <label className="label">Objetivo de aprendizaje</label>
                <input name="objective" value={form.objective} onChange={handle} className="input" placeholder="Qué aprenderá el grupo" />
              </div>
            </div>

            <div>
              <label className="label">Actividades a desarrollar</label>
              <textarea name="activities" value={form.activities} onChange={handle}
                rows={4} className="input resize-none"
                placeholder="Describe las actividades planificadas para el grupo..." />
            </div>

            {/* Materiales */}
            <div>
              <label className="label">Materiales a utilizar</label>
              <div className="flex gap-2 mb-2">
                <input value={newMaterial} onChange={e => setNewMaterial(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addMaterial())}
                  className="input flex-1" placeholder="Agregar material y presionar Enter" />
                <button type="button" onClick={addMaterial} className="btn-secondary px-3">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {form.materials.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.materials.map((m, i) => (
                    <span key={i} className="flex items-center gap-1.5 bg-primary-50 text-primary-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                      {m}
                      <button type="button" onClick={() => removeMaterial(i)} className="hover:text-red-500">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="label">Observaciones</label>
              <textarea name="observations" value={form.observations} onChange={handle}
                rows={2} className="input resize-none" placeholder="Notas adicionales..." />
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
              <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="btn-secondary text-sm">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1.5">
                {saving
                  ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Check className="h-3.5 w-3.5" />}
                {editing ? 'Actualizar' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : plannings.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No hay planificaciones para {MESES[mes]} {anio}.</p>
          <p className="text-sm mt-1">Usa el botón "Nueva planificación" para comenzar.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Por semana */}
          {SEMANAS.map(s => porSemana[s].length > 0 && (
            <div key={s}>
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-primary-600 text-white rounded-xl px-4 py-2 text-sm font-black shadow-sm">{s}</div>
                <span className="text-sm text-slate-400">{porSemana[s].length} planificación(es)</span>
              </div>
              <div className="card overflow-hidden divide-y divide-slate-100">
                {porSemana[s].map(p => (
                  <PlanCard key={p.id} p={p} expandido={expandido} setExpandido={setExpandido} openEdit={openEdit} eliminar={eliminar} />
                ))}
              </div>
            </div>
          ))}

          {/* Sin semana asignada */}
          {sinSemana.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-slate-500 text-white rounded-xl px-4 py-2 text-sm font-black shadow-sm">General</div>
                <span className="text-sm text-slate-400">{sinSemana.length} planificación(es)</span>
              </div>
              <div className="card overflow-hidden divide-y divide-slate-100">
                {sinSemana.map(p => (
                  <PlanCard key={p.id} p={p} expandido={expandido} setExpandido={setExpandido} openEdit={openEdit} eliminar={eliminar} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PlanCard({ p, expandido, setExpandido, openEdit, eliminar }) {
  const isOpen = expandido === p.id;
  return (
    <div className="p-4 hover:bg-slate-50 transition-colors">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800">{p.theme || 'Sin tema'}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
              p.status === 'enviada' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
            }`}>
              {p.status === 'enviada' ? 'Enviada' : 'Borrador'}
            </span>
          </div>
          {p.objective && <p className="text-sm text-slate-500 mt-0.5 truncate">{p.objective}</p>}
          {p.materials?.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {p.materials.slice(0, 3).map((m, i) => (
                <span key={i} className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">{m}</span>
              ))}
              {p.materials.length > 3 && (
                <span className="bg-slate-100 text-slate-400 text-xs px-2 py-0.5 rounded-full">+{p.materials.length - 3} más</span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            onClick={() => setExpandido(isOpen ? null : p.id)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors text-xs font-semibold"
            title="Ver detalle"
          >
            {isOpen ? 'Cerrar' : 'Ver'}
          </button>
          <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors">
            <Edit2 className="h-4 w-4" />
          </button>
          <button onClick={() => eliminar(p.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Detalle expandido */}
      {isOpen && (
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          {p.activities && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Actividades</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{p.activities}</p>
            </div>
          )}
          {p.materials?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Materiales</p>
              <div className="flex flex-wrap gap-1.5">
                {p.materials.map((m, i) => (
                  <span key={i} className="bg-primary-50 text-primary-700 text-xs px-2.5 py-1 rounded-full font-medium">{m}</span>
                ))}
              </div>
            </div>
          )}
          {p.observations && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">Observaciones</p>
              <p className="text-sm text-slate-600 italic">{p.observations}</p>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
