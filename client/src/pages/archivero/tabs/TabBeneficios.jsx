import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Trash2, Gift, MessageCircle } from 'lucide-react';

const TIPOS = [
  { value: 'regalo_regular', label: 'Regalo regular', color: 'bg-blue-100 text-blue-700', emoji: '🎁' },
  { value: 'regalo_extraordinario', label: 'Regalo extraordinario', color: 'bg-purple-100 text-purple-700', emoji: '🎀' },
  { value: 'medicina', label: 'Apoyo en medicinas', color: 'bg-red-100 text-red-700', emoji: '💊' },
  { value: 'utiles_escolares', label: 'Útiles escolares', color: 'bg-yellow-100 text-yellow-700', emoji: '✏️' },
  { value: 'ayuda_especial', label: 'Ayuda especial', color: 'bg-green-100 text-green-700', emoji: '🤝' },
  { value: 'otro', label: 'Otro', color: 'bg-slate-100 text-slate-700', emoji: '📦' },
];

const tipoInfo = (tipo) => TIPOS.find(t => t.value === tipo) || TIPOS[5];

export default function TabBeneficios({ beneficiarioId, beneficiario }) {
  const { confirm, dialogProps } = useConfirm();
  const [lista, setLista] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tipo: 'regalo_regular', fecha: new Date().toISOString().split('T')[0],
    descripcion: '', monto: '', observaciones: '',
  });

  const load = async () => {
    const data = await api.get(`/beneficios/${beneficiarioId}`);
    setLista(data);
  };
  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/beneficios/${beneficiarioId}`, form);
      toast.success('Beneficio registrado.');
      setShowForm(false);
      setForm({ tipo: 'regalo_regular', fecha: new Date().toISOString().split('T')[0], descripcion: '', monto: '', observaciones: '' });
      load();
    } catch { toast.error('Error al guardar.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar beneficio?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/beneficios/${id}`);
      toast.success('Eliminado.');
      load();
    } catch { toast.error('Error al eliminar.'); }
  };

  // Botón WA para recordatorio de beneficio
  const waPhone = beneficiario?.whatsapp || beneficiario?.phone;
  const waNumber = waPhone ? waPhone.replace(/\D/g, '') : null;
  const waMsg = (tipo) => {
    const t = tipoInfo(tipo);
    const nombre = beneficiario ? `${beneficiario.first_name} ${beneficiario.last_name}` : '';
    return `https://wa.me/503${waNumber}?text=Hola, te contactamos del CDI Sueño de Amor. Queremos informarte sobre el ${t.label.toLowerCase()} de ${nombre} (${beneficiario?.code}).`;
  };

  // Resumen por tipo
  const resumen = TIPOS.map(t => ({
    ...t,
    total: lista.filter(r => r.tipo === t.value).length,
    ultimo: lista.filter(r => r.tipo === t.value)[0]?.fecha,
  })).filter(t => t.total > 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Gift className="h-5 w-5 text-primary-600" /> Beneficios entregados
        </h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> Registrar beneficio
        </button>
      </div>

      {/* Resumen rápido */}
      {resumen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {resumen.map(t => (
            <span key={t.value} className={`text-xs font-semibold px-3 py-1.5 rounded-full ${t.color}`}>
              {t.emoji} {t.label}: {t.total} vez{t.total !== 1 ? 'es' : ''}
              {t.ultimo && <span className="ml-1 opacity-70">· últ. {t.ultimo}</span>}
            </span>
          ))}
        </div>
      )}

      {showForm && (
        <form onSubmit={submit} className="card p-5 space-y-4 border-2 border-primary-200">
          <h4 className="font-bold text-slate-700">Registrar beneficio</h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Tipo de beneficio *</label>
              <div className="grid grid-cols-3 gap-2">
                {TIPOS.map(t => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, tipo: t.value }))}
                    className={`p-2.5 rounded-xl text-xs font-semibold text-center border-2 transition-all
                      ${form.tipo === t.value ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-slate-200 hover:border-slate-300 text-slate-600'}`}
                  >
                    <div className="text-lg">{t.emoji}</div>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Fecha *</label>
              <input name="fecha" type="date" value={form.fecha} onChange={handle} className="input" required />
            </div>
            <div>
              <label className="label">Monto / Cantidad</label>
              <input name="monto" value={form.monto} onChange={handle} className="input" placeholder="Ej: $15.00 o 1 kit" />
            </div>
            <div className="col-span-2">
              <label className="label">Descripción</label>
              <input name="descripcion" value={form.descripcion} onChange={handle} className="input" placeholder="Detalle del beneficio" />
            </div>
            <div className="col-span-2">
              <label className="label">Observaciones</label>
              <input name="observaciones" value={form.observaciones} onChange={handle} className="input" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      )}

      {lista.length === 0 && !showForm && (
        <div className="text-center py-12 text-slate-400">
          <Gift className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Sin beneficios registrados.</p>
        </div>
      )}

      <div className="space-y-2">
        {lista.map(r => {
          const t = tipoInfo(r.tipo);
          return (
            <div key={r.id} className="card p-3 flex items-center gap-3">
              <span className={`text-lg p-2 rounded-xl ${t.color}`}>{t.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${t.color}`}>{t.label}</span>
                  <span className="text-xs text-slate-500">{r.fecha}</span>
                  {r.monto && <span className="text-xs font-semibold text-slate-700">{r.monto}</span>}
                </div>
                {r.descripcion && <div className="text-sm text-slate-600 mt-0.5 truncate">{r.descripcion}</div>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {waNumber && (
                  <a href={waMsg(r.tipo)} target="_blank" rel="noopener noreferrer"
                    title="Notificar por WhatsApp"
                    className="text-green-500 hover:text-green-600 p-1">
                    <MessageCircle className="h-4 w-4" />
                  </a>
                )}
                <button onClick={() => eliminar(r.id)} className="text-slate-300 hover:text-red-500 p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
