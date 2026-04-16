import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { FileText, Plus, Trash2, Download, Eye } from 'lucide-react';

const TIPOS = [
  { value: 'constancia', label: 'Constancia de beneficiario', emoji: '📄' },
  { value: 'permiso', label: 'Permiso de ausencia', emoji: '📋' },
  { value: 'carta', label: 'Carta general', emoji: '✉️' },
];

export default function TabConstancias({ beneficiarioId, beneficiario }) {
  const { confirm, dialogProps } = useConfirm();
  const [lista, setLista] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tipo: 'constancia',
    motivo: '',
    fecha_permiso: '',
  });

  const load = async () => {
    const data = await api.get(`/constancias/${beneficiarioId}`);
    setLista(data);
  };
  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const generar = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const resp = await api.post('/constancias/generar', {
        beneficiario_id: parseInt(beneficiarioId),
        tipo: form.tipo,
        motivo: form.motivo,
        datos_extra: form.tipo === 'permiso' ? { fecha_permiso: form.fecha_permiso } : {},
      });
      toast.success('Documento generado correctamente.');
      // Abrir el PDF en nueva pestaña
      window.open(resp.url, '_blank');
      setShowForm(false);
      setForm({ tipo: 'constancia', motivo: '', fecha_permiso: '' });
      load();
    } catch { toast.error('Error al generar el documento.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar documento?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/constancias/${id}`);
      toast.success('Eliminado.');
      load();
    } catch { toast.error('Error al eliminar.'); }
  };

  const tipoInfo = (t) => TIPOS.find(x => x.value === t) || TIPOS[0];

  const fullName = beneficiario ? `${beneficiario.first_name} ${beneficiario.last_name}` : '';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary-600" /> Documentos generados
        </h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> Generar documento
        </button>
      </div>

      {showForm && (
        <form onSubmit={generar} className="card p-5 space-y-4 border-2 border-primary-200">
          <h4 className="font-bold text-slate-700">Generar nuevo documento para <span className="text-primary-700">{fullName}</span></h4>

          <div>
            <label className="label">Tipo de documento *</label>
            <div className="grid grid-cols-3 gap-2">
              {TIPOS.map(t => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, tipo: t.value }))}
                  className={`p-3 rounded-xl text-sm font-semibold border-2 transition-all text-center
                    ${form.tipo === t.value ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-slate-200 hover:border-slate-300 text-slate-600'}`}
                >
                  <div className="text-xl mb-1">{t.emoji}</div>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">
              {form.tipo === 'constancia' ? 'Motivo de la constancia' :
               form.tipo === 'permiso' ? 'Motivo del permiso *' : 'Contenido de la carta *'}
            </label>
            <textarea
              name="motivo"
              value={form.motivo}
              onChange={handle}
              className="input min-h-[80px] resize-none"
              placeholder={
                form.tipo === 'constancia' ? 'Ej: Presentarla a institución educativa, trámite de matrícula...' :
                form.tipo === 'permiso' ? 'Ej: Cita médica, trámite familiar...' :
                'Contenido de la carta...'
              }
              required={form.tipo !== 'constancia'}
            />
          </div>

          {form.tipo === 'permiso' && (
            <div>
              <label className="label">Fecha(s) de ausencia</label>
              <input name="fecha_permiso" value={form.fecha_permiso} onChange={handle} className="input" placeholder="Ej: 15 de marzo de 2025" />
            </div>
          )}

          <div className="bg-primary-50 rounded-xl p-3 text-sm text-primary-700">
            ℹ️ El documento se generará en PDF con el membrete del CDI y podrá imprimirse directamente.
          </div>

          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2">
              {saving
                ? <><div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Generando...</>
                : <><FileText className="h-4 w-4" /> Generar e imprimir</>}
            </button>
          </div>
        </form>
      )}

      {lista.length === 0 && !showForm && (
        <div className="text-center py-12 text-slate-400">
          <FileText className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Sin documentos generados.</p>
        </div>
      )}

      <div className="space-y-2">
        {lista.map(r => {
          const t = tipoInfo(r.tipo);
          return (
            <div key={r.id} className="card p-3 flex items-center gap-3">
              <span className="text-2xl">{t.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm text-slate-800">{t.label}</div>
                {r.motivo && <div className="text-xs text-slate-500 truncate">{r.motivo}</div>}
                <div className="text-xs text-slate-400 mt-0.5">{r.fecha_generacion?.split('T')[0] || r.fecha_generacion}</div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                {r.doc_path && (
                  <a href={r.doc_path} target="_blank" rel="noopener noreferrer"
                    className="text-primary-500 hover:text-primary-700 p-1" title="Ver documento">
                    <Eye className="h-4 w-4" />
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
