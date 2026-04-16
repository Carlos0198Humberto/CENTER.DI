import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Trash2, Activity, Eye, Printer, ChevronDown, ChevronUp } from 'lucide-react';

const NUTRICION_OPTS = ['Normal','Sobrepeso','Obesidad','Desnutrición leve','Desnutrición moderada','Desnutrición severa','Riesgo'];

const emptyForm = {
  periodo: '', fecha_chequeo_medico: '', grado_nutricion: '',
  fecha_desparasitacion: '', examenes_realizados: '', fecha_compassion: '',
  apoyo_medicinas: false, apoyo_nutricion: false, caso_especial: '',
  observaciones: '', peso_libras: '', talla_cm: '', medicamentos: '',
};

export default function TabIndicadoresCDI({ beneficiarioId, beneficiario }) {
  const { confirm, dialogProps } = useConfirm();
  const [lista, setLista] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [expandido, setExpandido] = useState(null); // id del registro expandido

  const load = async () => {
    const data = await api.get(`/indicadores/${beneficiarioId}`);
    setLista(data);
  };
  useEffect(() => { load(); }, [beneficiarioId]);

  const handle = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/indicadores/${beneficiarioId}`, form);
      toast.success('Registro guardado.');
      setShowForm(false);
      setForm(emptyForm);
      load();
    } catch { toast.error('Error al guardar.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar registro de indicadores?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/indicadores/registro/${id}`);
      toast.success('Eliminado.');
      load();
    } catch { toast.error('Error al eliminar.'); }
  };

  // ── Imprimir receta médica ────────────────────────────────────────────────────
  const imprimirReceta = (r) => {
    const nombre = beneficiario ? `${beneficiario.first_name} ${beneficiario.last_name}` : 'N/D';
    const codigo = beneficiario?.code || '';
    const edad = beneficiario?.age ?? '';

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Receta Médica — ${nombre}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 24px; max-width: 600px; margin: 0 auto; }
        .header { display: flex; align-items: center; gap: 16px; border-bottom: 3px solid #1e3a5f; padding-bottom: 12px; margin-bottom: 16px; }
        .logo-box { width: 60px; height: 60px; border: 2px solid #1e3a5f; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 10px; text-align: center; color: #1e3a5f; }
        h1 { color: #1e3a5f; font-size: 16px; margin: 0; }
        .sub { color: #64748b; font-size: 11px; }
        .field { margin-bottom: 10px; }
        .label { font-weight: bold; font-size: 11px; color: #374151; text-transform: uppercase; letter-spacing: 0.05em; }
        .value { font-size: 13px; margin-top: 2px; color: #111827; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; min-height: 22px; }
        .rx { font-size: 28px; font-weight: bold; color: #1e3a5f; margin: 16px 0 8px; }
        .med-box { border: 1px solid #d1d5db; border-radius: 6px; padding: 12px; min-height: 80px; font-size: 13px; white-space: pre-wrap; }
        .footer { margin-top: 40px; display: flex; justify-content: space-between; }
        .firma { text-align: center; border-top: 1px solid #374151; padding-top: 6px; width: 200px; font-size: 11px; }
        @media print { button { display: none; } }
      </style>
    </head><body>
      <div class="header">
        <div class="logo-box">CDI<br>ES-0030</div>
        <div>
          <h1>Centro de Desarrollo Integral</h1>
          <div class="sub">CDI ES-0030 · Sueño de Amor · Jiquilisco, Usulután Oeste</div>
          <div class="sub">Directora: Yessenia de los Ángeles Velásquez de Márquez</div>
        </div>
      </div>

      <button onclick="window.print()" style="margin-bottom:16px;padding:7px 16px;background:#1e3a5f;color:white;border:none;border-radius:4px;cursor:pointer">Imprimir</button>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">
        <div class="field"><div class="label">Paciente</div><div class="value">${nombre}</div></div>
        <div class="field"><div class="label">Código</div><div class="value">${codigo}</div></div>
        <div class="field"><div class="label">Edad</div><div class="value">${edad} años</div></div>
        <div class="field"><div class="label">Período</div><div class="value">${r.periodo || ''}</div></div>
        <div class="field"><div class="label">Fecha de chequeo</div><div class="value">${r.fecha_chequeo_medico || ''}</div></div>
        <div class="field"><div class="label">Nutrición</div><div class="value">${r.grado_nutricion || ''}</div></div>
        ${r.peso_libras ? `<div class="field"><div class="label">Peso</div><div class="value">${r.peso_libras} lb</div></div>` : ''}
        ${r.talla_cm ? `<div class="field"><div class="label">Talla</div><div class="value">${r.talla_cm} cm</div></div>` : ''}
        ${r.examenes_realizados ? `<div class="field" style="grid-column:span 2"><div class="label">Exámenes</div><div class="value">${r.examenes_realizados}</div></div>` : ''}
      </div>

      <div class="rx">Rx</div>
      <div class="med-box">${r.medicamentos || 'Sin medicamentos recetados'}</div>

      ${r.caso_especial ? `<div class="field" style="margin-top:12px"><div class="label">Caso especial</div><div class="value">${r.caso_especial}</div></div>` : ''}
      ${r.observaciones ? `<div class="field"><div class="label">Observaciones</div><div class="value">${r.observaciones}</div></div>` : ''}

      <div class="footer">
        <div class="firma">________________________<br>Médico / Responsable</div>
        <div class="firma">________________________<br>Directora CDI</div>
      </div>

      <p style="margin-top:20px;font-size:10px;color:#94a3b8">Emitido: ${new Date().toLocaleDateString('es-SV')} · Centro de Desarrollo Integral CDI ES-0030</p>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary-600" /> Indicadores de Salud CDI
        </h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> Nuevo registro
        </button>
      </div>

      {showForm && (
        <form onSubmit={submit} className="card p-5 space-y-4 border-2 border-primary-200">
          <h4 className="font-bold text-slate-700">Nuevo período de indicadores</h4>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Período *</label>
              <input name="periodo" value={form.periodo} onChange={handle} className="input" placeholder="Ej: Enero-Junio 2025" required />
            </div>
            <div>
              <label className="label">Fecha chequeo médico</label>
              <input name="fecha_chequeo_medico" type="date" value={form.fecha_chequeo_medico} onChange={handle} className="input" />
            </div>
            <div>
              <label className="label">Grado de nutrición</label>
              <select name="grado_nutricion" value={form.grado_nutricion} onChange={handle} className="input">
                <option value="">Seleccionar...</option>
                {NUTRICION_OPTS.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Fecha desparasitación</label>
              <input name="fecha_desparasitacion" type="date" value={form.fecha_desparasitacion} onChange={handle} className="input" />
            </div>
            {/* Peso y Talla */}
            <div>
              <label className="label">Peso (libras)</label>
              <input name="peso_libras" type="number" step="0.1" min="0" value={form.peso_libras} onChange={handle} className="input" placeholder="Ej: 45.5" />
            </div>
            <div>
              <label className="label">Talla (cm)</label>
              <input name="talla_cm" type="number" step="0.1" min="0" value={form.talla_cm} onChange={handle} className="input" placeholder="Ej: 120.0" />
            </div>
            <div>
              <label className="label">Exámenes realizados</label>
              <input name="examenes_realizados" value={form.examenes_realizados} onChange={handle} className="input" placeholder="Ej: Hemograma, Heces" />
            </div>
            <div>
              <label className="label">Fecha Compassion Found</label>
              <input name="fecha_compassion" type="date" value={form.fecha_compassion} onChange={handle} className="input" />
            </div>
            <div className="col-span-2">
              <label className="label">Medicamentos recetados (Rx)</label>
              <textarea name="medicamentos" value={form.medicamentos} onChange={handle} className="input min-h-24 resize-y"
                placeholder="Ej: Amoxicilina 250mg cada 8h por 7 días&#10;Vitaminas..." />
            </div>
            <div className="col-span-2 flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="apoyo_medicinas" checked={form.apoyo_medicinas} onChange={handle} className="h-4 w-4 rounded" />
                <span className="text-sm font-medium text-slate-700">Apoyo en medicinas</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="apoyo_nutricion" checked={form.apoyo_nutricion} onChange={handle} className="h-4 w-4 rounded" />
                <span className="text-sm font-medium text-slate-700">Apoyo en nutrición</span>
              </label>
            </div>
            <div>
              <label className="label">Caso especial</label>
              <input name="caso_especial" value={form.caso_especial} onChange={handle} className="input" placeholder="Descripción si aplica" />
            </div>
            <div>
              <label className="label">Observaciones</label>
              <input name="observaciones" value={form.observaciones} onChange={handle} className="input" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm">
              {saving ? 'Guardando...' : 'Guardar registro'}
            </button>
          </div>
        </form>
      )}

      {lista.length === 0 && !showForm && (
        <div className="text-center py-12 text-slate-400">
          <Activity className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Sin registros de indicadores de salud.</p>
        </div>
      )}

      <div className="space-y-3">
        {lista.map(r => (
          <div key={r.id} className="card border border-slate-100">
            {/* Fila resumen */}
            <div className="p-4 flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-slate-800 text-sm">{r.periodo || 'Sin período'}</div>
                <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-500">
                  {r.fecha_chequeo_medico && <span>Chequeo: <strong>{r.fecha_chequeo_medico}</strong></span>}
                  {r.grado_nutricion && <span>Nutrición: <strong>{r.grado_nutricion}</strong></span>}
                  {r.peso_libras && <span>Peso: <strong>{r.peso_libras} lb</strong></span>}
                  {r.talla_cm && <span>Talla: <strong>{r.talla_cm} cm</strong></span>}
                  {r.apoyo_medicinas ? <span className="text-green-600 font-medium">Apoyo medicinas</span> : null}
                  {r.apoyo_nutricion ? <span className="text-green-600 font-medium">Apoyo nutrición</span> : null}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button
                  onClick={() => setExpandido(expandido === r.id ? null : r.id)}
                  title="Ver detalle"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-primary-600 transition-colors"
                >
                  {expandido === r.id ? <ChevronUp className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => imprimirReceta(r)}
                  title="Imprimir receta médica"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors"
                >
                  <Printer className="h-4 w-4" />
                </button>
                <button
                  onClick={() => eliminar(r.id)}
                  title="Eliminar"
                  className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Panel expandido */}
            {expandido === r.id && (
              <div className="border-t border-slate-100 px-4 pb-4 pt-3 bg-slate-50 rounded-b-xl">
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-600">
                  {r.fecha_chequeo_medico && <div><span className="font-semibold">Chequeo médico:</span> {r.fecha_chequeo_medico}</div>}
                  {r.grado_nutricion && <div><span className="font-semibold">Nutrición:</span> {r.grado_nutricion}</div>}
                  {r.fecha_desparasitacion && <div><span className="font-semibold">Desparasitación:</span> {r.fecha_desparasitacion}</div>}
                  {r.examenes_realizados && <div className="col-span-2"><span className="font-semibold">Exámenes:</span> {r.examenes_realizados}</div>}
                  {r.peso_libras && <div><span className="font-semibold">Peso:</span> {r.peso_libras} libras</div>}
                  {r.talla_cm && <div><span className="font-semibold">Talla:</span> {r.talla_cm} cm</div>}
                  {r.fecha_compassion && <div><span className="font-semibold">Compassion:</span> {r.fecha_compassion}</div>}
                  {r.caso_especial && <div className="col-span-2"><span className="font-semibold text-orange-600">Caso especial:</span> {r.caso_especial}</div>}
                  {r.observaciones && <div className="col-span-2"><span className="font-semibold">Observaciones:</span> {r.observaciones}</div>}
                  {r.medicamentos && (
                    <div className="col-span-2 mt-1">
                      <div className="font-semibold text-blue-700 mb-1">Rx Medicamentos:</div>
                      <pre className="whitespace-pre-wrap text-slate-700 bg-white border border-blue-100 rounded-lg p-3 text-xs">{r.medicamentos}</pre>
                    </div>
                  )}
                  {r.apoyo_medicinas && <div className="col-span-2 text-green-600 font-medium">✓ Apoyo en medicinas</div>}
                  {r.apoyo_nutricion && <div className="col-span-2 text-green-600 font-medium">✓ Apoyo en nutrición</div>}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
