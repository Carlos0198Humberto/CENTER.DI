import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Edit2, Trash2, GraduationCap } from 'lucide-react';

const TURNOS = [
  { value: 'manana', label: 'Mañana' },
  { value: 'tarde', label: 'Tarde' },
  { value: 'completo', label: 'Día completo' },
  { value: 'ninguno', label: 'No aplica' },
];

const GRADOS = [
  { group: 'Inicial', items: ['Parvularia', 'Kínder'] },
  { group: 'Primaria', items: ['1° grado', '2° grado', '3° grado', '4° grado', '5° grado', '6° grado'] },
  { group: 'Secundaria', items: ['7° grado', '8° grado', '9° grado'] },
  { group: 'Bachillerato', items: ['1° Bachillerato', '2° Bachillerato', '3° Bachillerato'] },
  { group: 'Universidad', items: ['Universidad 1° año', 'Universidad 2° año', 'Universidad 3° año', 'Universidad 4° año', 'Universidad 5° año', 'Universidad 6° año'] },
  { group: 'Otro', items: ['No escolarizado'] },
];

export default function TabEscolaridad({ beneficiarioId }) {
  const { confirm, dialogProps } = useConfirm();
  const [lista, setLista] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ periodo: new Date().getFullYear().toString(), escuela: '', grado: '', turno: 'manana', observaciones: '' });

  const load = async () => {
    const data = await api.get(`/escolaridad/${beneficiarioId}`);
    setLista(data);
  };
  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const openEdit = (r) => {
    setEditing(r.id);
    setForm({ periodo: r.periodo, escuela: r.escuela || '', grado: r.grado || '', turno: r.turno || 'manana', observaciones: r.observaciones || '' });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await api.put(`/escolaridad/${editing}`, form);
      else await api.post(`/escolaridad/${beneficiarioId}`, form);
      toast.success(editing ? 'Actualizado.' : 'Registro guardado.');
      setShowForm(false);
      setEditing(null);
      load();
    } catch { toast.error('Error al guardar.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar registro educativo?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/escolaridad/${id}`);
      toast.success('Eliminado.');
      load();
    } catch { toast.error('Error al eliminar.'); }
  };

  const turnoLabel = (t) => TURNOS.find(x => x.value === t)?.label || t;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-primary-600" /> Situación Educativa
        </h3>
        <button onClick={() => { setEditing(null); setShowForm(v => !v); }} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> Agregar período
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card p-5 space-y-4 border-2 border-primary-200">
          <h4 className="font-bold text-slate-700">{editing ? 'Editar' : 'Nuevo'} registro educativo</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Período / Año *</label>
              <input name="periodo" value={form.periodo} onChange={handle} className="input" placeholder="2025" required />
            </div>
            <div>
              <label className="label">Turno</label>
              <select name="turno" value={form.turno} onChange={handle} className="input">
                {TURNOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">Escuela / Centro educativo</label>
              <input name="escuela" value={form.escuela} onChange={handle} className="input" placeholder="Nombre del centro educativo" />
            </div>
            <div>
              <label className="label">Grado</label>
              <select name="grado" value={form.grado} onChange={handle} className="input">
                <option value="">Seleccionar...</option>
                {GRADOS.map(group => (
                  <optgroup key={group.group} label={group.group}>
                    {group.items.map(g => <option key={g} value={g}>{g}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Observaciones</label>
              <input name="observaciones" value={form.observaciones} onChange={handle} className="input" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => { setShowForm(false); setEditing(null); }} className="btn-secondary text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      {lista.length === 0 && !showForm && (
        <div className="text-center py-12 text-slate-400">
          <GraduationCap className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Sin registros de escolaridad.</p>
        </div>
      )}

      <div className="space-y-3">
        {lista.map(r => (
          <div key={r.id} className="card p-4 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-primary-50 flex items-center justify-center flex-shrink-0">
              <GraduationCap className="h-5 w-5 text-primary-600" />
            </div>
            <div className="flex-1">
              <div className="font-bold text-slate-800">{r.periodo}</div>
              <div className="text-sm text-slate-600 mt-0.5">
                {r.escuela || 'Sin escuela'} · {r.grado || 'Sin grado'} · {turnoLabel(r.turno)}
              </div>
              {r.observaciones && <div className="text-xs text-slate-400 mt-0.5">{r.observaciones}</div>}
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(r)} className="text-slate-400 hover:text-primary-600"><Edit2 className="h-4 w-4" /></button>
              <button onClick={() => eliminar(r.id)} className="text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
