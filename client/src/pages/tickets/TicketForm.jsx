import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import toast from 'react-hot-toast';
import { Plus, Trash2, Send, ChevronLeft } from 'lucide-react';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const UNIDADES = ['unidades','resmas','cajas','litros','metros','paquetes','rollos','otros'];

const emptyMaterial = { nombre: '', cantidad: '', unidad: 'unidades', justificacion: '' };

export default function TicketForm() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState(null);
  const [materials, setMaterials] = useState([{ ...emptyMaterial }]);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year] = useState(new Date().getFullYear());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/tickets/period/status').then(setPeriod).catch(() => {});
  }, []);

  const addMaterial = () => setMaterials([...materials, { ...emptyMaterial }]);

  const removeMaterial = (i) => {
    if (materials.length === 1) return;
    setMaterials(materials.filter((_, idx) => idx !== i));
  };

  const updateMaterial = (i, field, value) => {
    const updated = [...materials];
    updated[i] = { ...updated[i], [field]: value };
    setMaterials(updated);
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!period?.open) {
      toast.error('El período de solicitud está cerrado.');
      return;
    }

    const valid = materials.filter(m => m.nombre.trim() && m.cantidad);
    if (valid.length === 0) {
      toast.error('Agrega al menos un material con nombre y cantidad.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/tickets', { month, year, materials: valid });
      toast.success('Solicitud enviada correctamente.');
      navigate('/tickets');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al enviar la solicitud.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/tickets')} className="text-slate-400 hover:text-primary-700">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Nueva solicitud de materiales</h1>
          <p className="text-slate-500 text-sm">Los tickets se reciben del 1 al 5 de cada mes</p>
        </div>
      </div>

      {/* Period alert */}
      {period && (
        <div className={`rounded-xl p-4 border ${period.open ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <p className={`text-sm font-semibold ${period.open ? 'text-green-700' : 'text-red-700'}`}>
            {period.message}
          </p>
        </div>
      )}

      <form onSubmit={submit} className="card space-y-6">
        {/* Month selector */}
        <div className="flex items-center gap-4">
          <div>
            <label className="label">Mes al que aplica</label>
            <select value={month} onChange={e => setMonth(parseInt(e.target.value))} className="input w-auto">
              {MESES.map((m, i) => <option key={i} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Año</label>
            <input value={year} readOnly className="input w-24 bg-slate-50 text-slate-500 cursor-not-allowed" />
          </div>
        </div>

        {/* Materials list */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="label mb-0">Lista de materiales</label>
            <button type="button" onClick={addMaterial} className="btn-secondary text-xs flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Agregar material
            </button>
          </div>

          <div className="space-y-3">
            {materials.map((m, i) => (
              <div key={i} className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-500 uppercase">Material #{i + 1}</span>
                  {materials.length > 1 && (
                    <button type="button" onClick={() => removeMaterial(i)} className="text-red-400 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className="label text-xs">Nombre del material *</label>
                    <input
                      value={m.nombre}
                      onChange={e => updateMaterial(i, 'nombre', e.target.value)}
                      className="input"
                      placeholder="Ej: Papel bond"
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Cantidad *</label>
                    <input
                      type="number"
                      min="1"
                      value={m.cantidad}
                      onChange={e => updateMaterial(i, 'cantidad', e.target.value)}
                      className="input"
                      placeholder="Ej: 5"
                    />
                  </div>
                  <div>
                    <label className="label text-xs">Unidad</label>
                    <select
                      value={m.unidad}
                      onChange={e => updateMaterial(i, 'unidad', e.target.value)}
                      className="input"
                    >
                      {UNIDADES.map(u => <option key={u} value={u} className="capitalize">{u}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-3">
                  <label className="label text-xs">Justificación breve</label>
                  <input
                    value={m.justificacion}
                    onChange={e => updateMaterial(i, 'justificacion', e.target.value)}
                    className="input"
                    placeholder="¿Para qué actividad se necesita?"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate('/tickets')} className="btn-secondary">
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || (period && !period.open)}
            className="btn-primary flex items-center gap-2"
          >
            {saving
              ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Send className="h-4 w-4" />}
            Enviar solicitud
          </button>
        </div>
      </form>
    </div>
  );
}
