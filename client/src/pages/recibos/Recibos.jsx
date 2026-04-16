import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import {
  Receipt, Plus, Printer, Trash2, Edit2, X, Check,
  Upload, CreditCard, FileText, ChevronDown, ChevronUp,
} from 'lucide-react';

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const emptyForm = {
  tipo: 'egreso',
  numero_recibo: '',
  fecha: new Date().toISOString().slice(0, 10),
  nombre_recibido: '',
  dui: '',
  telefono: '',
  direccion: '',
  monto: '',
  concepto: '',
  observaciones: '',
};

function formatMonto(v) {
  if (v === null || v === undefined || v === '') return '—';
  return `$${parseFloat(v).toFixed(2)}`;
}

function formatFecha(f) {
  if (!f) return '—';
  const d = new Date(f + 'T12:00:00');
  return `${d.getDate()} de ${MESES[d.getMonth() + 1]} de ${d.getFullYear()}`;
}

export default function Recibos() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const [tab, setTab] = useState('egreso');
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [expandido, setExpandido] = useState(null);

  // DUI upload state
  const [reciboDUI, setReciboDUI] = useState(null); // id del recibo seleccionado para subir DUI
  const [uploadingDUI, setUploadingDUI] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/recibos', { tipo: tab });
      setLista(data);
    } catch {
      toast.error('Error al cargar recibos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [tab]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, tipo: tab });
    setShowForm(true);
    setExpandido(null);
  };

  const openEdit = (r) => {
    setEditing(r.id);
    setForm({
      tipo: r.tipo,
      numero_recibo: r.numero_recibo || '',
      fecha: r.fecha || new Date().toISOString().slice(0, 10),
      nombre_recibido: r.nombre_recibido || '',
      dui: r.dui || '',
      telefono: r.telefono || '',
      direccion: r.direccion || '',
      monto: r.monto || '',
      concepto: r.concepto || '',
      observaciones: r.observaciones || '',
    });
    setShowForm(true);
    setExpandido(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/recibos/${editing}`, form);
        toast.success('Recibo actualizado.');
      } else {
        await api.post('/recibos', form);
        toast.success('Recibo guardado.');
      }
      setShowForm(false);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Error al guardar el recibo.');
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar recibo?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/recibos/${id}`); toast.success('Recibo eliminado.'); }
    catch { toast.error('Error al eliminar.'); }
    load();
  };

  const subirDUI = async (id, lado, file) => {
    if (!file) return;
    setUploadingDUI(true);
    try {
      const fd = new FormData();
      fd.append('foto', file);
      const endpoint = `/recibos/${id}/dui-${lado}`;
      await api.upload(endpoint, fd);
      toast.success(`DUI ${lado} cargado.`);
      load();
    } catch {
      toast.error(`Error al subir DUI ${lado}.`);
    } finally {
      setUploadingDUI(false);
    }
  };

  const imprimirRecibo = (r) => {
    const esVoucher = r.tipo === 'voucher';
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>${esVoucher ? 'Voucher' : 'Recibo de Egreso'} N° ${r.numero_recibo || '—'}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 32px; color: #1e293b; font-size: 13px; }
        .header { display: flex; align-items: center; gap: 16px; border-bottom: 3px solid #1e3a5f; padding-bottom: 12px; margin-bottom: 20px; }
        .logo-box { width: 64px; height: 64px; border: 2px solid #1e3a5f; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #94a3b8; text-align: center; flex-shrink: 0; }
        .org h1 { font-size: 18px; font-weight: 900; color: #1e3a5f; }
        .org p { font-size: 11px; color: #64748b; }
        .tipo-badge { margin-left: auto; background: ${esVoucher ? '#7c3aed' : '#1e3a5f'}; color: white; padding: 6px 18px; border-radius: 20px; font-size: 14px; font-weight: 900; letter-spacing: 1px; }
        .num-recibo { text-align: right; font-size: 22px; font-weight: 900; color: ${esVoucher ? '#7c3aed' : '#1e3a5f'}; margin-bottom: 20px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
        .field { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; }
        .field label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #94a3b8; display: block; margin-bottom: 3px; letter-spacing: 0.5px; }
        .field span { font-size: 14px; font-weight: 600; color: #1e293b; }
        .field.monto span { font-size: 22px; font-weight: 900; color: ${esVoucher ? '#7c3aed' : '#065f46'}; }
        .field.full { grid-column: 1 / -1; }
        .concepto-box { background: ${esVoucher ? '#f5f3ff' : '#f0fdf4'}; border: 1px solid ${esVoucher ? '#ede9fe' : '#bbf7d0'}; border-radius: 8px; padding: 14px; margin-bottom: 20px; }
        .concepto-box label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #94a3b8; display: block; margin-bottom: 6px; }
        .concepto-box p { font-size: 14px; color: #1e293b; line-height: 1.6; }
        .dui-section { margin-bottom: 20px; }
        .dui-section h3 { font-size: 12px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 10px; letter-spacing: 0.5px; }
        .dui-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .dui-img { border: 2px solid #e2e8f0; border-radius: 8px; overflow: hidden; min-height: 120px; display: flex; align-items: center; justify-content: center; }
        .dui-img img { width: 100%; object-fit: cover; }
        .dui-img .placeholder { color: #94a3b8; font-size: 11px; text-align: center; padding: 20px; }
        .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 36px; padding-top: 16px; border-top: 1px solid #e2e8f0; }
        .firma { text-align: center; }
        .firma .linea { border-top: 1px solid #334155; margin-bottom: 6px; }
        .firma .nombre { font-size: 12px; font-weight: 700; color: #1e293b; }
        .firma .cargo { font-size: 10px; color: #64748b; }
        .footer { margin-top: 16px; font-size: 10px; color: #94a3b8; text-align: right; }
        @media print { button { display: none !important; } }
      </style>
    </head><body>
      <div class="header">
        <div class="logo-box">LOGO CDI</div>
        <div class="org">
          <h1>Centro de Desarrollo Integral</h1>
          <p>CDI ES-0030 &nbsp;·&nbsp; Jiquilisco, Usulután Oeste</p>
          <p>Teléfono: —</p>
        </div>
        <div class="tipo-badge">${esVoucher ? 'VOUCHER' : 'EGRESO'}</div>
      </div>

      <div class="num-recibo">N° ${r.numero_recibo || '—'}</div>

      <div class="grid">
        <div class="field">
          <label>Fecha</label>
          <span>${formatFecha(r.fecha)}</span>
        </div>
        <div class="field monto">
          <label>Monto</label>
          <span>${formatMonto(r.monto)}</span>
        </div>
        <div class="field">
          <label>Recibido de / Beneficiario</label>
          <span>${r.nombre_recibido || '—'}</span>
        </div>
        <div class="field">
          <label>DUI</label>
          <span>${r.dui || '—'}</span>
        </div>
        <div class="field">
          <label>Teléfono</label>
          <span>${r.telefono || '—'}</span>
        </div>
        <div class="field">
          <label>Dirección</label>
          <span>${r.direccion || '—'}</span>
        </div>
      </div>

      <div class="concepto-box">
        <label>Concepto / Descripción</label>
        <p>${r.concepto || 'Sin concepto registrado.'}</p>
      </div>

      ${(r.dui_frente_path || r.dui_reverso_path) ? `
      <div class="dui-section">
        <h3>Fotografía DUI</h3>
        <div class="dui-grid">
          <div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#94a3b8;margin-bottom:4px">Frente</div>
            <div class="dui-img">
              ${r.dui_frente_path
                ? `<img src="http://localhost:3000${r.dui_frente_path}" />`
                : '<div class="placeholder">Sin imagen</div>'}
            </div>
          </div>
          <div>
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#94a3b8;margin-bottom:4px">Reverso</div>
            <div class="dui-img">
              ${r.dui_reverso_path
                ? `<img src="http://localhost:3000${r.dui_reverso_path}" />`
                : '<div class="placeholder">Sin imagen</div>'}
            </div>
          </div>
        </div>
      </div>` : ''}

      ${r.observaciones ? `
      <div style="background:#fffbeb;border:1px solid #fef3c7;border-radius:8px;padding:12px;margin-bottom:20px">
        <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#92400e;margin-bottom:4px">Observaciones</div>
        <p style="font-size:13px;color:#1e293b">${r.observaciones}</p>
      </div>` : ''}

      <button onclick="window.print()" style="margin:0 0 16px;padding:8px 20px;background:#1e3a5f;color:white;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:700">Imprimir</button>

      <div class="firmas">
        <div class="firma">
          <div class="linea"></div>
          <div class="nombre">${r.nombre_recibido || 'Beneficiario/a'}</div>
          <div class="cargo">Firma y DUI: ${r.dui || '—'}</div>
        </div>
        <div class="firma">
          <div class="linea"></div>
          <div class="nombre">Yessenia de los Ángeles Velásquez de Márquez</div>
          <div class="cargo">Directora — CDI ES-0030</div>
        </div>
      </div>

      <div class="footer">
        Impreso el ${new Date().toLocaleDateString('es-SV')} por CENTER.DI
      </div>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Receipt className="h-6 w-6 text-violet-600" /> Recibos
          </h1>
          <p className="text-slate-500 text-sm">{lista.length} recibo(s) registrado(s)</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> Nuevo recibo
        </button>
      </div>

      {/* Tabs Egreso / Voucher */}
      <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 w-fit">
        {[['egreso', 'Egreso', '💸'], ['voucher', 'Voucher', '🎫']].map(([v, l, icon]) => (
          <button key={v} onClick={() => setTab(v)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 ${
              tab === v ? 'bg-white shadow text-violet-700' : 'text-slate-500 hover:text-slate-700'
            }`}>
            <span>{icon}</span> {l}
          </button>
        ))}
      </div>

      {/* Formulario */}
      {showForm && (
        <div className="card border-2 border-violet-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-violet-700 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              {editing ? 'Editar recibo' : `Nuevo ${form.tipo === 'voucher' ? 'Voucher' : 'Recibo de Egreso'}`}
            </h4>
            <button onClick={() => { setShowForm(false); setEditing(null); }} className="text-slate-400 hover:text-slate-600">
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            {/* Tipo (oculto si ya está fijo en tab) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">Tipo *</label>
                <select name="tipo" value={form.tipo} onChange={handle} className="input">
                  <option value="egreso">Egreso</option>
                  <option value="voucher">Voucher</option>
                </select>
              </div>
              <div>
                <label className="label">N° Recibo</label>
                <input name="numero_recibo" value={form.numero_recibo} onChange={handle} className="input" placeholder="001" />
              </div>
              <div>
                <label className="label">Fecha *</label>
                <input name="fecha" type="date" value={form.fecha} onChange={handle} className="input" required />
              </div>
              <div>
                <label className="label">Monto ($)</label>
                <input name="monto" type="number" step="0.01" value={form.monto} onChange={handle} className="input" placeholder="0.00" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Recibido de / Nombre *</label>
                <input name="nombre_recibido" value={form.nombre_recibido} onChange={handle} className="input" placeholder="Nombre completo" required />
              </div>
              <div>
                <label className="label">DUI</label>
                <input name="dui" value={form.dui} onChange={handle} className="input" placeholder="00000000-0" />
              </div>
              <div>
                <label className="label">Teléfono</label>
                <input name="telefono" value={form.telefono} onChange={handle} className="input" placeholder="7000-0000" />
              </div>
              <div>
                <label className="label">Dirección</label>
                <input name="direccion" value={form.direccion} onChange={handle} className="input" placeholder="Dirección del beneficiario" />
              </div>
            </div>

            <div>
              <label className="label">Concepto *</label>
              <textarea name="concepto" value={form.concepto} onChange={handle} rows={3}
                className="input resize-none" placeholder="Descripción detallada del concepto..." required />
            </div>

            <div>
              <label className="label">Observaciones</label>
              <input name="observaciones" value={form.observaciones} onChange={handle} className="input" placeholder="Notas adicionales..." />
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
      ) : lista.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Receipt className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No hay {tab === 'voucher' ? 'vouchers' : 'recibos de egreso'} registrados.</p>
          <p className="text-sm mt-1">Usa el botón "Nuevo recibo" para comenzar.</p>
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-slate-100">
          {lista.map(r => (
            <ReciboCard
              key={r.id}
              r={r}
              expandido={expandido}
              setExpandido={setExpandido}
              openEdit={openEdit}
              eliminar={eliminar}
              imprimirRecibo={imprimirRecibo}
              reciboDUI={reciboDUI}
              setReciboDUI={setReciboDUI}
              subirDUI={subirDUI}
              uploadingDUI={uploadingDUI}
            />
          ))}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}

function ReciboCard({ r, expandido, setExpandido, openEdit, eliminar, imprimirRecibo, reciboDUI, setReciboDUI, subirDUI, uploadingDUI }) {
  const isOpen = expandido === r.id;
  const isDUIOpen = reciboDUI === r.id;

  return (
    <div className="p-4 hover:bg-slate-50 transition-colors">
      <div className="flex items-start gap-3">
        {/* Icono / N° recibo */}
        <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center flex-shrink-0 shadow-sm text-white font-black ${r.tipo === 'voucher' ? 'bg-violet-600' : 'bg-primary-700'}`}>
          <span className="text-[9px] font-semibold opacity-80 uppercase">{r.tipo === 'voucher' ? 'VCH' : 'EGR'}</span>
          <span className="text-sm leading-none">{r.numero_recibo || '—'}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800 truncate">{r.nombre_recibido || 'Sin nombre'}</span>
            <span className="text-xs text-slate-400">{r.dui}</span>
          </div>
          <div className="text-sm text-slate-500 mt-0.5 flex items-center gap-3">
            <span>{formatFecha(r.fecha)}</span>
            {r.monto && <span className="font-bold text-green-700">{formatMonto(r.monto)}</span>}
          </div>
          {r.concepto && <p className="text-xs text-slate-400 mt-0.5 truncate">{r.concepto}</p>}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={() => imprimirRecibo(r)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-violet-600 transition-colors" title="Imprimir">
            <Printer className="h-4 w-4" />
          </button>
          <button onClick={() => setReciboDUI(isDUIOpen ? null : r.id)}
            className={`p-1.5 rounded-lg transition-colors text-slate-400 ${isDUIOpen ? 'bg-blue-50 text-blue-600' : 'hover:bg-slate-100 hover:text-blue-600'}`}
            title="Subir DUI">
            <CreditCard className="h-4 w-4" />
          </button>
          <button onClick={() => setExpandido(isOpen ? null : r.id)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors">
            <Edit2 className="h-4 w-4" />
          </button>
          <button onClick={() => eliminar(r.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Panel DUI */}
      {isDUIOpen && (
        <div className="mt-4 pt-4 border-t border-blue-100 bg-blue-50 rounded-xl p-4 space-y-3">
          <p className="text-sm font-semibold text-blue-700 flex items-center gap-1.5"><CreditCard className="h-4 w-4" /> Fotografías del DUI</p>
          <div className="grid grid-cols-2 gap-4">
            {/* DUI Frente */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Frente</p>
              {r.dui_frente_path ? (
                <img src={`http://localhost:3000${r.dui_frente_path}`} alt="DUI frente"
                  className="w-full rounded-lg border border-slate-200 object-cover max-h-36" />
              ) : (
                <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center text-slate-400 text-xs">Sin imagen</div>
              )}
              <label className="mt-2 flex items-center gap-1.5 cursor-pointer text-xs text-blue-600 hover:text-blue-800 font-semibold">
                <Upload className="h-3.5 w-3.5" />
                {r.dui_frente_path ? 'Reemplazar' : 'Subir frente'}
                <input
                  type="file" accept="image/*" className="hidden"
                  onChange={e => subirDUI(r.id, 'frente', e.target.files[0])}
                />
              </label>
            </div>
            {/* DUI Reverso */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Reverso</p>
              {r.dui_reverso_path ? (
                <img src={`http://localhost:3000${r.dui_reverso_path}`} alt="DUI reverso"
                  className="w-full rounded-lg border border-slate-200 object-cover max-h-36" />
              ) : (
                <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center text-slate-400 text-xs">Sin imagen</div>
              )}
              <label className="mt-2 flex items-center gap-1.5 cursor-pointer text-xs text-blue-600 hover:text-blue-800 font-semibold">
                <Upload className="h-3.5 w-3.5" />
                {r.dui_reverso_path ? 'Reemplazar' : 'Subir reverso'}
                <input
                  type="file" accept="image/*" className="hidden"
                  onChange={e => subirDUI(r.id, 'reverso', e.target.files[0])}
                />
              </label>
            </div>
          </div>
          {uploadingDUI && <p className="text-xs text-blue-500 animate-pulse">Subiendo imagen...</p>}
        </div>
      )}

      {/* Detalle expandido */}
      {isOpen && (
        <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <Campo label="Teléfono" valor={r.telefono} />
          <Campo label="Dirección" valor={r.direccion} />
          <Campo label="Registrado por" valor={r.registrado_nombre} />
          {r.concepto && (
            <div className="col-span-full">
              <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Concepto</p>
              <p className="text-slate-700">{r.concepto}</p>
            </div>
          )}
          {r.observaciones && (
            <div className="col-span-full">
              <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Observaciones</p>
              <p className="text-slate-600 italic">{r.observaciones}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Campo({ label, valor }) {
  if (!valor) return null;
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400 uppercase mb-0.5">{label}</p>
      <p className="text-slate-700">{valor}</p>
    </div>
  );
}
