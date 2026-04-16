import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  Camera, X, ZoomIn, Trash2, Upload, Gift, Star, TreePine,
  StickyNote, RotateCcw, RotateCw,
} from 'lucide-react';

const TIPOS = [
  { value: 'actualizacion',         label: 'Actualización',         color: 'blue'   },
  { value: 'identificacion',        label: 'Identificación',        color: 'slate'  },
  { value: 'evento',                label: 'Evento',                color: 'indigo' },
  { value: 'actividad',             label: 'Actividad',             color: 'cyan'   },
  { value: 'regalo_regular',        label: 'Regalo regular',        color: 'amber', icon: 'gift' },
  { value: 'regalo_extraordinario', label: 'Regalo extraordinario', color: 'violet',icon: 'star' },
  { value: 'regalo_navideno',       label: 'Regalo navideño',       color: 'red',   icon: 'tree' },
];

const NOTAS_REGALO = ['Cumpleaños', 'Familiar', 'General', 'Aniversario CDI'];

const MESES_ES = [
  'enero','febrero','marzo','abril','mayo','junio',
  'julio','agosto','septiembre','octubre','noviembre','diciembre',
];

function getMesAnio(fecha) {
  if (!fecha) return '';
  const d = new Date(fecha + 'T12:00:00');
  return `${MESES_ES[d.getMonth()]} ${d.getFullYear()}`;
}

// ─── Badge de tipo ─────────────────────────────────────────────────────────────
function TypeBadge({ tipo }) {
  const t = TIPOS.find(x => x.value === tipo);
  if (!t) return null;
  const cls = {
    amber:  'bg-amber-100 text-amber-700 border-amber-300',
    violet: 'bg-violet-100 text-violet-700 border-violet-300',
    red:    'bg-red-100 text-red-700 border-red-300',
    blue:   'bg-blue-100 text-blue-700 border-blue-300',
    slate:  'bg-slate-100 text-slate-600 border-slate-300',
    indigo: 'bg-indigo-100 text-indigo-700 border-indigo-300',
    cyan:   'bg-cyan-100 text-cyan-700 border-cyan-300',
  }[t.color];
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-semibold border px-1.5 py-0.5 rounded-md ${cls}`}>
      {t.icon === 'gift' && <Gift className="h-2.5 w-2.5" />}
      {t.icon === 'star' && <Star className="h-2.5 w-2.5" />}
      {t.icon === 'tree' && <TreePine className="h-2.5 w-2.5" />}
      {t.label}
    </span>
  );
}

// ─── Marco profesional ─────────────────────────────────────────────────────────
function FrameOverlay({ tipo, beneficiario, nota, fecha }) {
  const nombre = beneficiario
    ? `${beneficiario.first_name} ${beneficiario.last_name}`
    : '';
  const codigo = beneficiario?.code || '';
  const mes    = getMesAnio(fecha);
  const hasInfo = nombre || codigo || mes;

  if (tipo === 'regalo_regular') {
    const labelTipo = nota ? nota : 'Regalo Regular';
    return (
      <div
        className="absolute inset-0 pointer-events-none rounded-xl"
        style={{ boxShadow: '0 0 0 3px #D97706, 0 0 0 6px rgba(245,158,11,0.25)' }}
      >
        {/* Cinta superior */}
        <div className="absolute top-0 left-0 right-0 flex justify-center -translate-y-0">
          <div className="bg-amber-600 text-white text-[9px] font-black tracking-widest uppercase px-4 py-1 rounded-b-lg shadow-lg flex items-center gap-1.5">
            <Gift className="h-2.5 w-2.5" />
            {labelTipo}
          </div>
        </div>
        {/* Panel inferior */}
        {hasInfo && (
          <div className="absolute bottom-0 left-0 right-0 rounded-b-xl overflow-hidden">
            <div className="bg-amber-600 px-3 py-2">
              {nombre && (
                <p className="text-white font-bold text-[11px] leading-tight truncate">{nombre}</p>
              )}
              <div className="flex items-center justify-between gap-2 mt-0.5">
                {codigo && <span className="text-amber-100 text-[9px] font-mono tracking-wide">{codigo}</span>}
                {mes    && <span className="text-amber-100 text-[9px] capitalize font-medium">{mes}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tipo === 'regalo_extraordinario') {
    const labelTipo = nota ? nota : 'Regalo Especial';
    return (
      <div
        className="absolute inset-0 pointer-events-none rounded-xl"
        style={{ boxShadow: '0 0 0 3px #7C3AED, 0 0 0 6px rgba(124,58,237,0.25)' }}
      >
        {/* Cinta superior */}
        <div className="absolute top-0 left-0 right-0 flex justify-center">
          <div className="bg-violet-700 text-white text-[9px] font-black tracking-widest uppercase px-4 py-1 rounded-b-lg shadow-lg flex items-center gap-1.5">
            <Star className="h-2.5 w-2.5" />
            {labelTipo}
          </div>
        </div>
        {/* Panel inferior */}
        {hasInfo && (
          <div className="absolute bottom-0 left-0 right-0 rounded-b-xl overflow-hidden">
            <div className="bg-violet-700 px-3 py-2">
              {nombre && (
                <p className="text-white font-bold text-[11px] leading-tight truncate">{nombre}</p>
              )}
              <div className="flex items-center justify-between gap-2 mt-0.5">
                {codigo && <span className="text-violet-200 text-[9px] font-mono tracking-wide">{codigo}</span>}
                {mes    && <span className="text-violet-200 text-[9px] capitalize font-medium">{mes}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (tipo === 'regalo_navideno') {
    const labelNota = nota ? nota : `Navidad ${new Date().getFullYear()}`;
    return (
      <div
        className="absolute inset-0 pointer-events-none rounded-xl"
        style={{ boxShadow: '0 0 0 3px #DC2626, 0 0 0 6px rgba(220,38,38,0.2)' }}
      >
        {/* Cinta superior */}
        <div className="absolute top-0 left-0 right-0 flex justify-center">
          <div
            className="text-white text-[9px] font-black tracking-widest uppercase px-4 py-1 rounded-b-lg shadow-lg flex items-center gap-1.5"
            style={{ background: 'linear-gradient(90deg,#DC2626,#16A34A)' }}
          >
            <TreePine className="h-2.5 w-2.5" />
            {labelNota}
          </div>
        </div>
        {/* Panel inferior */}
        {hasInfo && (
          <div className="absolute bottom-0 left-0 right-0 rounded-b-xl overflow-hidden">
            <div
              className="px-3 py-2"
              style={{ background: 'linear-gradient(90deg,#991B1B,#14532D)' }}
            >
              {nombre && (
                <p className="text-white font-bold text-[11px] leading-tight truncate">{nombre}</p>
              )}
              <div className="flex items-center justify-between gap-2 mt-0.5">
                {codigo && <span className="text-red-100 text-[9px] font-mono tracking-wide">{codigo}</span>}
                {mes    && <span className="text-green-200 text-[9px] capitalize font-medium">{mes}</span>}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function TabFotografias({ beneficiarioId, beneficiario }) {
  const { confirm, dialogProps } = useConfirm();
  const [fotos, setFotos]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const [form, setForm]         = useState({
    tipo: 'actualizacion',
    fecha: new Date().toISOString().split('T')[0],
    observaciones: '',
    nota: '',
  });
  const [preview, setPreview]   = useState(null);
  const [file, setFile]         = useState(null);
  const [rotation, setRotation] = useState(0);   // ← rotación de la foto
  const [saving, setSaving]     = useState(false);

  const esRegalo  = ['regalo_regular','regalo_extraordinario','regalo_navideno'].includes(form.tipo);
  const esNavidad = form.tipo === 'regalo_navideno';
  const anioActual = new Date().getFullYear();

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/fotografias/${beneficiarioId}`);
      setFotos(data);
    } catch { toast.error('Error al cargar fotos.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [beneficiarioId]);

  const handleFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setRotation(0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { toast.error('Selecciona una fotografía.'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('foto', file);
      fd.append('fecha', form.fecha);
      fd.append('tipo', form.tipo);
      fd.append('observaciones', form.observaciones);

      let notaFinal = form.nota;
      if (esNavidad) {
        notaFinal = `Navidad ${anioActual}${form.nota ? ' — ' + form.nota : ''}`;
      }
      fd.append('nota', notaFinal);

      await api.upload(`/fotografias/${beneficiarioId}`, fd);
      toast.success('Fotografía guardada correctamente.');
      setFile(null);
      setPreview(null);
      setRotation(0);
      setForm({
        tipo: 'actualizacion',
        fecha: new Date().toISOString().split('T')[0],
        observaciones: '',
        nota: '',
      });
      await load();
    } catch (err) {
      const msg = err?.response?.data?.error || 'Error al guardar la fotografía.';
      toast.error(msg);
    } finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar fotografía?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/fotografias/${id}`);
      toast.success('Fotografía eliminada.');
      load();
    } catch { toast.error('Error al eliminar.'); }
  };

  // Agrupar galería por tipo
  const agrupadosPorTipo = fotos.reduce((acc, f) => {
    const k = f.tipo || 'actualizacion';
    if (!acc[k]) acc[k] = [];
    acc[k].push(f);
    return acc;
  }, {});

  return (
    <div className="space-y-6">

      {/* ── Lightbox ── */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            className="absolute top-4 right-4 text-white bg-white/20 hover:bg-white/30 rounded-full p-2.5 transition-colors"
            onClick={() => setLightbox(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <div className="text-center max-w-2xl w-full" onClick={e => e.stopPropagation()}>
            <div className="relative inline-block">
              <img
                src={lightbox.foto_path}
                alt=""
                className="max-h-[72vh] max-w-full rounded-xl shadow-2xl object-contain"
                style={{ transform: `rotate(${lightbox.rot || 0}deg)`, transition: 'transform 0.2s' }}
              />
              <FrameOverlay
                tipo={lightbox.tipo}
                beneficiario={beneficiario}
                nota={lightbox.nota}
                fecha={lightbox.fecha}
              />
            </div>
            <div className="mt-4 text-white/70 text-sm space-y-0.5">
              {lightbox.observaciones && <div className="text-white font-medium">{lightbox.observaciones}</div>}
              <div>{lightbox.fecha}</div>
            </div>
          </div>
        </div>
      )}

      {/* ── Formulario de carga ── */}
      <form onSubmit={handleSubmit} className="card p-5 space-y-4">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Camera className="h-4 w-4 text-primary-600" />
          Agregar fotografía
        </h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Tipo de fotografía</label>
            <select
              value={form.tipo}
              onChange={e => setForm(f => ({ ...f, tipo: e.target.value, nota: '' }))}
              className="input"
            >
              {TIPOS.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Fecha</label>
            <input
              type="date"
              value={form.fecha}
              onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))}
              className="input"
              required
            />
          </div>
        </div>

        {/* Nota según tipo de regalo */}
        {form.tipo === 'regalo_regular' && (
          <div>
            <label className="label flex items-center gap-1">
              <StickyNote className="h-3.5 w-3.5" /> Nota del regalo
            </label>
            <div className="flex flex-wrap gap-2">
              {NOTAS_REGALO.map(n => (
                <button
                  key={n} type="button"
                  onClick={() => setForm(f => ({ ...f, nota: f.nota === n ? '' : n }))}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                    form.nota === n
                      ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {form.tipo === 'regalo_extraordinario' && (
          <div>
            <label className="label flex items-center gap-1">
              <Star className="h-3.5 w-3.5 text-violet-500" /> Descripción del regalo especial
            </label>
            <input
              type="text"
              value={form.nota}
              onChange={e => setForm(f => ({ ...f, nota: e.target.value }))}
              className="input"
              placeholder="Ej: Donación especial, apoyo de patrocinador..."
            />
          </div>
        )}

        {esNavidad && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
            <p className="text-sm font-semibold text-red-700 flex items-center gap-1">
              <TreePine className="h-4 w-4" /> Regalo Navideño {anioActual}
            </p>
            <p className="text-xs text-red-600">
              Se registrará: <strong>Navidad {anioActual}</strong> — {beneficiario?.code} · {beneficiario?.first_name} {beneficiario?.last_name}
            </p>
            <input
              type="text" value={form.nota}
              onChange={e => setForm(f => ({ ...f, nota: e.target.value }))}
              className="input" placeholder="Nota adicional (opcional)"
            />
          </div>
        )}

        <div>
          <label className="label">Observaciones</label>
          <input
            type="text" value={form.observaciones}
            onChange={e => setForm(f => ({ ...f, observaciones: e.target.value }))}
            className="input" placeholder="Observaciones opcionales..."
          />
        </div>

        {/* ── Zona de foto con rotación ── */}
        <div>
          <label className="label">Fotografía</label>
          <label
            className={`relative flex flex-col items-center justify-center border-2 border-dashed rounded-xl cursor-pointer transition-all overflow-hidden ${
              preview
                ? 'border-primary-300 bg-primary-50'
                : 'border-slate-200 hover:border-primary-300 bg-slate-50 hover:bg-primary-50'
            }`}
            style={{ minHeight: '200px' }}
          >
            <input
              type="file" accept="image/*" capture="environment"
              className="sr-only" onChange={handleFile}
            />
            {preview ? (
              <div className="relative p-3">
                <div className="relative inline-block">
                  <img
                    src={preview} alt="preview"
                    className="max-h-56 max-w-full rounded-lg object-contain shadow-sm"
                    style={{ transform: `rotate(${rotation}deg)`, transition: 'transform 0.25s ease' }}
                  />
                  {esRegalo && (
                    <FrameOverlay
                      tipo={form.tipo}
                      beneficiario={beneficiario}
                      nota={form.nota}
                      fecha={form.fecha}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center p-8">
                <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm text-slate-500 font-medium">Clic para seleccionar o tomar foto</p>
                <p className="text-xs text-slate-400 mt-1">Sin límite de tamaño · JPG, PNG, HEIC</p>
              </div>
            )}
          </label>

          {/* Controles de rotación */}
          {preview && (
            <div className="flex items-center justify-center gap-3 mt-2">
              <button
                type="button"
                onClick={() => setRotation(r => r - 90)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Rotar izquierda
              </button>
              <span className="text-xs text-slate-400">{((rotation % 360) + 360) % 360}°</span>
              <button
                type="button"
                onClick={() => setRotation(r => r + 90)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              >
                Rotar derecha <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !file}
            className="btn-primary flex items-center gap-2"
          >
            <Camera className="h-4 w-4" />
            {saving ? 'Guardando...' : 'Guardar fotografía'}
          </button>
        </div>
      </form>

      {/* ── Galería agrupada por tipo ── */}
      {loading ? (
        <div className="text-center py-8 text-slate-400">Cargando fotografías...</div>
      ) : fotos.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Camera className="h-10 w-10 mx-auto mb-2 opacity-30" />
          <p>Sin fotografías registradas.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Leyenda de marcos */}
          {fotos.some(f => ['regalo_regular','regalo_extraordinario','regalo_navideno'].includes(f.tipo)) && (
            <div className="flex flex-wrap gap-2 text-[10px] font-medium">
              <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                <span className="h-2 w-2 rounded-full bg-amber-500 inline-block" /> Regalo regular
              </span>
              <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-violet-50 text-violet-700 border border-violet-200">
                <span className="h-2 w-2 rounded-full bg-violet-600 inline-block" /> Extraordinario
              </span>
              <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-red-50 text-red-700 border border-red-200">
                <span className="h-2 w-2 rounded-full bg-red-600 inline-block" /> Navideño
              </span>
            </div>
          )}

          {Object.entries(agrupadosPorTipo).map(([tipo, items]) => (
            <div key={tipo}>
              <div className="flex items-center gap-2 mb-3">
                <TypeBadge tipo={tipo} />
                <span className="text-xs text-slate-400">{items.length} foto(s)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {items.map(f => (
                  <div key={f.id} className="group relative">
                    <div
                      className="aspect-square rounded-xl overflow-hidden bg-slate-100 cursor-pointer relative"
                      onClick={() => setLightbox(f)}
                    >
                      <img
                        src={f.foto_path} alt=""
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <FrameOverlay
                        tipo={f.tipo}
                        beneficiario={beneficiario}
                        nota={f.nota}
                        fecha={f.fecha}
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-all flex items-center justify-center rounded-xl">
                        <ZoomIn className="h-5 w-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                      </div>
                    </div>
                    <div className="mt-1.5 px-0.5 flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <p className="text-xs text-slate-600 truncate">{f.fecha}</p>
                        {f.observaciones && (
                          <p className="text-[10px] text-slate-400 truncate">{f.observaciones}</p>
                        )}
                      </div>
                      <button
                        onClick={() => eliminar(f.id)}
                        className="text-slate-300 hover:text-red-500 transition-colors flex-shrink-0 mt-0.5"
                        title="Eliminar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
