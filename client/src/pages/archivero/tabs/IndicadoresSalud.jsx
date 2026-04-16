import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import Badge from '../../../components/ui/Badge';
import Spinner from '../../../components/ui/Spinner';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Trash2, HeartPulse } from 'lucide-react';

const STATUS_COLOR = {
  'Normal': 'badge-green',
  'Desnutrición leve': 'badge-yellow',
  'Desnutrición moderada': 'badge-red',
  'Sobrepeso': 'badge-yellow',
  'Obesidad': 'badge-red',
};

const empty = { weight: '', height: '', vaccines_status: '', observations: '' };

export default function IndicadoresSalud({ beneficiarioId }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/health/${beneficiarioId}`);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Calcular IMC en tiempo real
  const previewBMI = () => {
    const w = parseFloat(form.weight);
    const h = parseFloat(form.height) / 100;
    if (!w || !h) return null;
    return (w / (h * h)).toFixed(2);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.weight || !form.height) { toast.error('Peso y talla son requeridos.'); return; }
    setSaving(true);
    try {
      await api.post(`/health/${beneficiarioId}`, form);
      toast.success('Medición registrada.');
      setForm(empty);
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const deleteRecord = async (id) => {
    try {
      await api.delete(`/health/record/${id}`);
      toast.success('Registro eliminado.');
      load();
    } catch {
      toast.error('No se pudo eliminar.');
    }
    setConfirm(null);
  };

  const bmi = previewBMI();
  const latest = records[0];

  return (
    <div className="space-y-5">
      {/* Resumen actual */}
      {latest && (
        <div className="card">
          <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-red-500" />
            Última medición
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Peso', value: `${latest.weight} kg` },
              { label: 'Talla', value: `${latest.height} cm` },
              { label: 'IMC', value: latest.bmi },
            ].map(({ label, value }) => (
              <div key={label} className="bg-slate-50 rounded-xl p-3 text-center">
                <div className="text-xs text-slate-400 mb-1">{label}</div>
                <div className="text-xl font-extrabold text-primary-700">{value}</div>
              </div>
            ))}
            <div className="bg-slate-50 rounded-xl p-3 text-center">
              <div className="text-xs text-slate-400 mb-1">Estado nutricional</div>
              <span className={`text-xs font-bold px-2 py-1 rounded-full ${STATUS_COLOR[latest.nutritional_status] || 'badge-gray'}`}>
                {latest.nutritional_status}
              </span>
            </div>
          </div>
          {latest.observations && (
            <p className="mt-3 text-sm text-slate-500 italic">{latest.observations}</p>
          )}
        </div>
      )}

      {/* Nueva medición */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-700">Historial de mediciones</h3>
          <button onClick={() => setShowForm(v => !v)} className="btn-primary text-xs flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Nueva medición
          </button>
        </div>

        {showForm && (
          <form onSubmit={submit} className="bg-blue-50 rounded-xl p-4 mb-4 space-y-4 border border-blue-100">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">Peso (kg) *</label>
                <input name="weight" type="number" step="0.1" value={form.weight} onChange={handle} className="input" placeholder="Ej: 18.5" />
              </div>
              <div>
                <label className="label">Talla (cm) *</label>
                <input name="height" type="number" step="0.1" value={form.height} onChange={handle} className="input" placeholder="Ej: 105" />
              </div>
              <div>
                <label className="label">IMC calculado</label>
                <input value={bmi || '—'} readOnly className="input bg-white text-slate-500 cursor-not-allowed" />
              </div>
              <div>
                <label className="label">Vacunas al día</label>
                <select name="vaccines_status" value={form.vaccines_status} onChange={handle} className="input">
                  <option value="">— Seleccionar —</option>
                  <option value="si">Sí</option>
                  <option value="no">No</option>
                  <option value="parcial">Parcial</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Observaciones</label>
              <textarea name="observations" value={form.observations} onChange={handle} rows={2} className="input resize-none" placeholder="Notas sobre el estado de salud..." />
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1.5">
                {saving ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Registrar
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : records.length === 0 ? (
          <p className="text-center text-slate-400 py-8 text-sm">No hay registros de salud aún.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50">
                <tr>
                  {['Fecha', 'Peso', 'Talla', 'IMC', 'Estado nutricional', 'Vacunas', ''].map(h => (
                    <th key={h} className="px-3 py-2 text-xs font-bold text-slate-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map(r => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                      {new Date(r.recorded_at).toLocaleDateString('es-SV')}
                    </td>
                    <td className="px-3 py-2 font-semibold">{r.weight} kg</td>
                    <td className="px-3 py-2 font-semibold">{r.height} cm</td>
                    <td className="px-3 py-2 font-semibold">{r.bmi}</td>
                    <td className="px-3 py-2">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLOR[r.nutritional_status] || 'badge-gray'}`}>
                        {r.nutritional_status}
                      </span>
                    </td>
                    <td className="px-3 py-2 capitalize text-slate-500">{r.vaccines_status || '—'}</td>
                    <td className="px-3 py-2">
                      <button onClick={() => setConfirm(r.id)} className="text-red-400 hover:text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirm}
        title="¿Eliminar este registro?"
        message="Se borrará la medición seleccionada. Esta acción no se puede deshacer."
        onConfirm={() => deleteRecord(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
