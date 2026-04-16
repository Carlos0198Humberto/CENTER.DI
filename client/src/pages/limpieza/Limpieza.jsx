import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { Sparkles, UserPlus, Trash2, Check, CalendarDays } from 'lucide-react';

const DIAS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const DIAS_LABORALES = [1, 2, 3, 4, 5, 6]; // lun-sáb

const ROL_LABEL = {
  superadmin: 'Administrador',
  directora:  'Directora',
  tutor:      'Tutor/a',
  patrocinio: 'Patrocinio',
  cocinera:   'Cocina',
};

export default function Limpieza() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const isAdmin = ['superadmin','directora','patrocinio'].includes(user?.role);

  const [asignaciones, setAsignaciones] = useState([]);
  const [sinAsignar, setSinAsignar]     = useState([]);
  const [loading, setLoading]           = useState(true);
  const [miDia, setMiDia]              = useState(null);
  const [marcando, setMarcando]         = useState(false);

  // Formulario de nueva asignación
  const [form, setForm] = useState({ user_id: '', dia_semana: '1', notas: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [asig, mi] = await Promise.all([
        api.get('/limpieza'),
        api.get('/limpieza/mi-dia'),
      ]);
      setAsignaciones(asig);
      setMiDia(mi);
      if (isAdmin) {
        const sin = await api.get('/limpieza/usuarios-sin-asignar');
        setSinAsignar(sin);
      }
    } catch {
      toast.error('Error al cargar datos de limpieza.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Agrupar asignaciones por día
  const porDia = DIAS_LABORALES.reduce((acc, d) => {
    acc[d] = asignaciones.filter(a => a.dia_semana === d);
    return acc;
  }, {});

  const handleAsignar = async (e) => {
    e.preventDefault();
    if (!form.user_id) { toast.error('Selecciona un usuario.'); return; }
    setSaving(true);
    try {
      await api.post('/limpieza', {
        user_id:    parseInt(form.user_id),
        dia_semana: parseInt(form.dia_semana),
        notas:      form.notas || null,
      });
      toast.success('Asignación guardada.');
      setForm({ user_id: '', dia_semana: '1', notas: '' });
      load();
    } catch (err) {
      toast.error(err?.message || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const handleEliminar = async (id) => {
    const ok = await confirm('¿Quitar esta asignación?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/limpieza/${id}`);
      toast.success('Asignación eliminada.');
      load();
    } catch {
      toast.error('Error al eliminar.');
    }
  };

  const handleCambiarDia = async (asig, nuevoDia) => {
    try {
      await api.put(`/limpieza/${asig.id}`, { dia_semana: parseInt(nuevoDia) });
      toast.success('Día actualizado.');
      load();
    } catch {
      toast.error('Error al actualizar.');
    }
  };

  const marcarCompletado = async () => {
    setMarcando(true);
    try {
      await api.post('/limpieza/marcar-completado', {});
      toast.success('¡Limpieza marcada como completada hoy! 🧹');
      load();
    } catch {
      toast.error('Error al marcar.');
    } finally {
      setMarcando(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner /></div>;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-primary-600" /> Limpieza del CDI
        </h1>
        <p className="text-slate-500 text-sm">Asignación de días de limpieza por personal</p>
      </div>

      {/* Banner personal: mi día */}
      {miDia && (
        <div className="card p-5 bg-blue-50 border border-blue-200 flex flex-wrap items-center gap-4">
          <CalendarDays className="h-8 w-8 text-blue-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-bold text-blue-800 text-base">Tu día de limpieza asignado</p>
            <p className="text-blue-600 text-sm">
              <strong>{DIAS[miDia.dia_semana]}</strong>
              {miDia.notas && <span className="ml-2 text-blue-500">— {miDia.notas}</span>}
            </p>
          </div>
          <button
            onClick={marcarCompletado}
            disabled={marcando}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            {marcando
              ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Check className="h-4 w-4" />}
            Marcar limpieza completada hoy
          </button>
        </div>
      )}
      {!miDia && !isAdmin && (
        <div className="card p-5 bg-amber-50 border border-amber-200 text-amber-700 text-sm">
          No tienes un día de limpieza asignado aún. Consulta con la administración.
        </div>
      )}

      {/* Horario semanal de limpieza */}
      <div className="card p-5">
        <h2 className="font-bold text-slate-700 mb-4 text-base">Horario semanal de limpieza</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {DIAS_LABORALES.map(d => (
            <div key={d} className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="bg-primary-700 text-white text-center text-sm font-bold py-2">
                {DIAS[d]}
              </div>
              <div className="p-2 space-y-2 min-h-[80px]">
                {porDia[d].length === 0 ? (
                  <p className="text-slate-300 text-xs text-center pt-2">Sin asignar</p>
                ) : porDia[d].map(a => (
                  <div key={a.id} className="flex items-center gap-1.5 bg-slate-50 rounded-lg px-2 py-1.5">
                    <div className="h-7 w-7 rounded-full bg-accent-100 text-accent-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                      {a.name?.[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-700 truncate">{a.name}</p>
                      <p className="text-[10px] text-slate-400">{ROL_LABEL[a.role] || a.role}</p>
                    </div>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <select
                          value={a.dia_semana}
                          onChange={e => handleCambiarDia(a, e.target.value)}
                          title="Cambiar día"
                          className="text-[10px] border border-slate-200 rounded px-1 py-0.5 bg-white"
                        >
                          {DIAS_LABORALES.map(dd => <option key={dd} value={dd}>{DIAS[dd].slice(0,3)}</option>)}
                        </select>
                        <button
                          onClick={() => handleEliminar(a.id)}
                          title="Quitar asignación"
                          className="text-red-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Formulario asignación (solo admin) */}
      {isAdmin && (
        <div className="card p-5">
          <h2 className="font-bold text-slate-700 mb-4 text-base flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary-600" /> Asignar día de limpieza
          </h2>
          {sinAsignar.length === 0 ? (
            <p className="text-slate-400 text-sm">Todo el personal tiene día asignado ✓</p>
          ) : (
            <form onSubmit={handleAsignar} className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="label">Personal</label>
                <select
                  value={form.user_id}
                  onChange={e => setForm(f => ({ ...f, user_id: e.target.value }))}
                  className="input w-52"
                  required
                >
                  <option value="">Seleccionar persona…</option>
                  {sinAsignar.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({ROL_LABEL[u.role] || u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Día de la semana</label>
                <select
                  value={form.dia_semana}
                  onChange={e => setForm(f => ({ ...f, dia_semana: e.target.value }))}
                  className="input w-40"
                >
                  {DIAS_LABORALES.map(d => <option key={d} value={d}>{DIAS[d]}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Notas (opcional)</label>
                <input
                  type="text"
                  value={form.notas}
                  onChange={e => setForm(f => ({ ...f, notas: e.target.value }))}
                  placeholder="Área asignada, etc."
                  className="input w-52"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="btn-primary flex items-center gap-2"
              >
                {saving
                  ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <UserPlus className="h-4 w-4" />}
                Asignar
              </button>
            </form>
          )}
        </div>
      )}

      {/* Lista completa de asignaciones (solo admin) */}
      {isAdmin && asignaciones.length > 0 && (
        <div className="card p-5">
          <h2 className="font-bold text-slate-700 mb-3 text-base">Todas las asignaciones</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-3 py-2 text-slate-600 font-semibold">Personal</th>
                  <th className="text-left px-3 py-2 text-slate-600 font-semibold">Rol</th>
                  <th className="text-left px-3 py-2 text-slate-600 font-semibold">Día asignado</th>
                  <th className="text-left px-3 py-2 text-slate-600 font-semibold">Notas</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {asignaciones.map(a => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-medium text-slate-800">{a.name}</td>
                    <td className="px-3 py-2 text-slate-500">{ROL_LABEL[a.role] || a.role}</td>
                    <td className="px-3 py-2">
                      <select
                        value={a.dia_semana}
                        onChange={e => handleCambiarDia(a, e.target.value)}
                        className="text-sm border border-slate-200 rounded-lg px-2 py-1 bg-white"
                      >
                        {DIAS_LABORALES.map(d => <option key={d} value={d}>{DIAS[d]}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-slate-400 text-xs">{a.notas || '—'}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        onClick={() => handleEliminar(a.id)}
                        className="text-red-400 hover:text-red-600 transition-colors"
                        title="Quitar asignación"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}

