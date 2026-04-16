import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import Badge from '../../../components/ui/Badge';
import Spinner from '../../../components/ui/Spinner';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Trash2, Edit2, FileText, X, Check } from 'lucide-react';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const SEMANAS = ['1ra semana', '2da semana', '3ra semana', '4ta semana'];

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

export default function Planificacion({ beneficiarioId, beneficiario }) {
  const [plannings, setPlannings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [newMaterial, setNewMaterial] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = async () => {
    setLoading(true);
    const data = await api.get('/plannings', { beneficiary_id: beneficiarioId });
    setPlannings(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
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
  };

  const addMaterial = () => {
    if (!newMaterial.trim()) return;
    setForm({ ...form, materials: [...form.materials, newMaterial.trim()] });
    setNewMaterial('');
  };

  const removeMaterial = (i) => {
    setForm({ ...form, materials: form.materials.filter((_, idx) => idx !== i) });
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, beneficiary_id: beneficiarioId };
      if (editing) {
        await api.put(`/plannings/${editing}`, payload);
        toast.success('Planificación actualizada.');
      } else {
        await api.post('/plannings', payload);
        toast.success('Planificación guardada.');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const deletePlanning = async (id) => {
    await api.delete(`/plannings/${id}`);
    toast.success('Planificación eliminada.');
    load();
    setConfirm(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-700">Planificaciones</h3>
        <button onClick={openNew} className="btn-primary text-xs flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Nueva planificación
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card border border-primary-200 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-primary-700">{editing ? 'Editar planificación' : 'Nueva planificación'}</h4>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">Mes</label>
                <select name="month" value={form.month} onChange={handle} className="input">
                  {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Año</label>
                <input name="year" type="number" value={form.year} onChange={handle} className="input" min="2020" max="2035" />
              </div>
              <div>
                <label className="label">Semana</label>
                <select name="week" value={form.week} onChange={handle} className="input">
                  <option value="">— Todas —</option>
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
                <input name="objective" value={form.objective} onChange={handle} className="input" placeholder="Qué aprenderá el niño/a" />
              </div>
            </div>
            <div>
              <label className="label">Actividades a desarrollar</label>
              <textarea name="activities" value={form.activities} onChange={handle} rows={4} className="input resize-none" placeholder="Describe las actividades planificadas..." />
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
              <textarea name="observations" value={form.observations} onChange={handle} rows={2} className="input resize-none" placeholder="Notas adicionales..." />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1.5">
                {saving ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : plannings.length === 0 ? (
        <div className="card text-center py-10 text-slate-400">
          <FileText className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No hay planificaciones registradas</p>
        </div>
      ) : (
        <div className="space-y-3">
          {plannings.map(p => (
            <div key={p.id} className="card">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-700">
                      {MESES[(p.month || 1) - 1]} {p.year}
                    </span>
                    {p.week && <span className="text-xs text-slate-400">— {p.week}</span>}
                    <Badge status={p.status} />
                  </div>
                  {p.theme && <p className="text-sm text-slate-600 mt-1 font-medium">{p.theme}</p>}
                  {p.objective && <p className="text-xs text-slate-400 mt-0.5">{p.objective}</p>}
                  {p.materials?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {p.materials.map((m, i) => (
                        <span key={i} className="bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">{m}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => openEdit(p)} className="text-slate-400 hover:text-primary-600">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button onClick={() => setConfirm(p.id)} className="text-slate-400 hover:text-red-500">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title="¿Eliminar planificación?"
        message="Se borrará esta planificación permanentemente."
        onConfirm={() => deletePlanning(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
