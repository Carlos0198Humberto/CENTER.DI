import { useState, useEffect, useRef } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import Spinner from '../../../components/ui/Spinner';
import toast from 'react-hot-toast';
import {
  Plus, Printer, Trash2, Edit2, X, Check,
  Upload, CreditCard, ChevronDown, ChevronUp, User, Search,
} from 'lucide-react';

// ─── Personas predefinidas (fijas) ────────────────────────────────────────────
const PERSONAS_FIJAS = [
  { label: 'Carlos Humberto Chavarría Aparicio', nombre: 'CARLOS HUMBERTO CHAVARRÍA APARICIO', dui: '' },
  { label: 'Willian Fernando Flores',            nombre: 'WILLIAN FERNANDO FLORES',            dui: '' },
  { label: 'Rosa Estela Pacheco Montaño',        nombre: 'ROSA ESTELA PACHECO MONTAÑO',        dui: '' },
  { label: 'Jonathan Andrés Cortez',             nombre: 'JONATHAN ANDRÉS CORTEZ',             dui: '' },
];

// ─── Convertir monto a palabras (español, El Salvador) ────────────────────────
const UNIDADES = ['','UNO','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE',
  'DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE'];
const DECENAS  = ['','','VEINTE','TREINTA','CUARENTA','CINCUENTA','SESENTA','SETENTA','OCHENTA','NOVENTA'];
const CENTENAS = ['','CIENTO','DOSCIENTOS','TRESCIENTOS','CUATROCIENTOS','QUINIENTOS',
  'SEISCIENTOS','SETECIENTOS','OCHOCIENTOS','NOVECIENTOS'];

function numLetras(n) {
  if (n === 0) return 'CERO';
  if (n === 100) return 'CIEN';
  if (n >= 1000000) return numLetras(Math.floor(n / 1000000)) + ' MILLÓN ' + numLetras(n % 1000000);
  if (n >= 1000) {
    const miles = Math.floor(n / 1000);
    const resto = n % 1000;
    return (miles === 1 ? 'MIL' : numLetras(miles) + ' MIL') + (resto > 0 ? ' ' + numLetras(resto) : '');
  }
  if (n >= 100) {
    const c = Math.floor(n / 100);
    const r = n % 100;
    return CENTENAS[c] + (r > 0 ? ' ' + numLetras(r) : '');
  }
  if (n >= 20) {
    const d = Math.floor(n / 10);
    const u = n % 10;
    return DECENAS[d] + (u > 0 ? ' Y ' + UNIDADES[u] : '');
  }
  return UNIDADES[n];
}

function montoEnLetras(monto) {
  if (!monto || isNaN(parseFloat(monto))) return '';
  const val = parseFloat(monto);
  const enteros = Math.floor(val);
  const centavos = Math.round((val - enteros) * 100);
  return `${numLetras(enteros)} CON ${String(centavos).padStart(2,'0')}/100`;
}

// ─── Formatear fecha para el recibo ───────────────────────────────────────────
const MESES_ES = ['','enero','febrero','marzo','abril','mayo','junio','julio','agosto',
  'septiembre','octubre','noviembre','diciembre'];
function formatFechaRecibo(f) {
  if (!f) return '';
  const d = new Date(f + 'T12:00:00');
  return `${d.getDate()} de ${MESES_ES[d.getMonth() + 1]} del ${d.getFullYear()}`;
}
function formatFechaCorta(f) {
  if (!f) return '—';
  const d = new Date(f + 'T12:00:00');
  return `${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
}
function formatMonto(v) {
  if (!v) return '—';
  return `$${parseFloat(v).toFixed(2)}`;
}

// ─── Selector de Persona con búsqueda ─────────────────────────────────────────
function PersonaSelector({ value, onChange, usuarios }) {
  const [open, setOpen] = useState(false);
  const [busq, setBusq] = useState('');
  const [modo, setModo] = useState('lista'); // 'lista' | 'custom'
  const ref = useRef(null);

  // Cerrar al click afuera
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const usuariosOptions = usuarios.map(u => ({
    label: u.name,
    nombre: u.name.toUpperCase(),
    dui: u.dui || '',
    sub: u.role,
  }));

  const todas = [...PERSONAS_FIJAS, ...usuariosOptions];
  const filtradas = busq.trim()
    ? todas.filter(p => p.label.toLowerCase().includes(busq.toLowerCase()))
    : todas;

  const seleccionar = (p) => {
    onChange({ nombre: p.nombre, dui: p.dui || '' });
    setBusq('');
    setOpen(false);
    setModo('lista');
  };

  const etiqueta = value.nombre
    ? value.nombre
    : 'Seleccionar persona...';

  if (modo === 'custom') {
    return (
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="Nombre completo personalizado..."
            value={value.nombre}
            onChange={e => onChange({ ...value, nombre: e.target.value.toUpperCase() })}
            autoFocus
          />
          <button type="button" onClick={() => setModo('lista')}
            className="btn-secondary text-xs px-3">Lista</button>
        </div>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(v => !v)}
        className="input w-full text-left flex items-center justify-between gap-2">
        <span className={value.nombre ? 'text-slate-800 font-semibold text-sm' : 'text-slate-400 text-sm'}>
          {etiqueta}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}/>
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          {/* Búsqueda */}
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"/>
              <input autoFocus className="w-full pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-300"
                placeholder="Buscar..." value={busq} onChange={e => setBusq(e.target.value)}/>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto">
            {filtradas.length === 0 && (
              <div className="p-3 text-sm text-slate-400 text-center">Sin resultados</div>
            )}
            {filtradas.map((p, i) => (
              <button key={i} type="button" onClick={() => seleccionar(p)}
                className="w-full text-left px-4 py-2.5 hover:bg-primary-50 transition-colors flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
                  <User className="h-3.5 w-3.5 text-primary-600"/>
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-800">{p.label}</div>
                  {p.sub && <div className="text-xs text-slate-400 capitalize">{p.sub}</div>}
                </div>
              </button>
            ))}
          </div>

          {/* Opción personalizada */}
          <div className="border-t border-slate-100 p-2">
            <button type="button" onClick={() => { setOpen(false); setModo('custom'); onChange({ nombre: '', dui: '' }); }}
              className="w-full text-left px-3 py-2 text-sm text-primary-600 font-semibold hover:bg-primary-50 rounded-lg flex items-center gap-2">
              <Plus className="h-3.5 w-3.5"/> Nombre personalizado
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Componente principal ──────────────────────────────────────────────────────
const emptyForm = {
  numero_recibo: '',
  fecha: new Date().toISOString().slice(0, 10),
  nombre_recibido: '',
  dui: '',
  telefono: '',
  monto: '',
  concepto: '',
  observaciones: '',
};

export default function TabRecibos() {
  const { confirm, dialogProps } = useConfirm();
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [persona, setPersona] = useState({ nombre: '', dui: '' });
  const [saving, setSaving] = useState(false);
  const [expandido, setExpandido] = useState(null);
  const [reciboDUI, setReciboDUI] = useState(null);
  const [uploadingDUI, setUploadingDUI] = useState(false);
  const [usuarios, setUsuarios] = useState([]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/recibos', { tipo: 'egreso' });
      setLista(data);
    } catch { toast.error('Error al cargar recibos.'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    // Cargar usuarios para el selector de nombres
    api.get('/users').then(data => setUsuarios(data.filter(u => u.status === 'activo'))).catch(() => {});
  }, []);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setPersona({ nombre: '', dui: '' });
    setShowForm(true);
    setExpandido(null);
  };

  const openEdit = (r) => {
    setEditing(r.id);
    setForm({
      numero_recibo: r.numero_recibo || '',
      fecha: r.fecha || new Date().toISOString().slice(0, 10),
      nombre_recibido: r.nombre_recibido || '',
      dui: r.dui || '',
      telefono: r.telefono || '',
      monto: r.monto || '',
      concepto: r.concepto || '',
      observaciones: r.observaciones || '',
    });
    setPersona({ nombre: r.nombre_recibido || '', dui: r.dui || '' });
    setShowForm(true); setExpandido(null);
  };

  // Sincronizar persona → form
  useEffect(() => {
    if (showForm) {
      setForm(f => ({ ...f, nombre_recibido: persona.nombre, dui: persona.dui }));
    }
  }, [persona]);

  const submit = async (e) => {
    e.preventDefault();
    if (!persona.nombre && !form.nombre_recibido) { toast.error('Selecciona o escribe un nombre.'); return; }
    setSaving(true);
    try {
      const payload = { ...form, tipo: 'egreso', nombre_recibido: persona.nombre || form.nombre_recibido, dui: persona.dui || form.dui };
      if (editing) { await api.put(`/recibos/${editing}`, payload); toast.success('Recibo actualizado.'); }
      else { await api.post('/recibos', payload); toast.success('Recibo guardado.'); }
      setShowForm(false); setEditing(null); load();
    } catch (err) { toast.error(err?.response?.data?.error || 'Error al guardar.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar recibo?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/recibos/${id}`); toast.success('Eliminado.'); load(); }
    catch { toast.error('Error al eliminar.'); }
  };

  const subirDUI = async (id, lado, file) => {
    if (!file) return;
    setUploadingDUI(true);
    try {
      const fd = new FormData(); fd.append('foto', file);
      await api.upload(`/recibos/${id}/dui-${lado}`, fd);
      toast.success(`DUI ${lado} cargado.`); load();
    } catch { toast.error(`Error al subir DUI ${lado}.`); }
    finally { setUploadingDUI(false); }
  };

  // ─── IMPRIMIR RECIBO (formato exacto del docx) ───────────────────────────────
  const imprimirRecibo = (r) => {
    const letras = montoEnLetras(r.monto);
    const enteosStr = r.monto ? parseFloat(r.monto).toFixed(2) : '0.00';
    const fechaStr = formatFechaRecibo(r.fecha);

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>RECIBO DE EGRESO N° ${r.numero_recibo || ''}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#000;padding:18px 24px}
        table{width:100%;border-collapse:collapse}
        td{padding:3px 5px;vertical-align:middle}
        .outer{border:2px solid #000}
        .outer td{border:none}
        .hdr{font-size:13pt;font-weight:bold;text-align:center;padding:10px;letter-spacing:0.5px}
        .row-iglesia td{padding:4px 8px}
        .spacer{height:14px}
        .field-label{font-weight:bold;white-space:nowrap}
        .firma-area{height:50px}
        .sello-cell{text-align:center;vertical-align:middle}
        .sello-cell img{max-height:72px;max-width:88px;object-fit:contain}
        .firmas td{padding:2px 8px;vertical-align:middle}
        .underline{border-bottom:1px solid #000;display:inline-block;min-width:160px}
        .fill{font-style:italic;color:#1a1a1a}
        @media print{button{display:none!important}body{padding:10px 14px}}
      </style>
    </head><body>
      <!-- Botón imprimir (solo pantalla) -->
      <button onclick="window.print()" style="margin:0 0 10px;padding:7px 20px;background:#1e3a5f;color:white;border:none;border-radius:5px;cursor:pointer;font-size:12px;font-weight:700">
        🖨 Imprimir
      </button>

      <table class="outer" style="border:2px solid #000">
        <!-- ── ENCABEZADO ─────────────────────────────────── -->
        <tr>
          <td colspan="10" class="hdr" style="border-bottom:1px solid #000">
            RECIBO DE EGRESO &nbsp; No.&nbsp;<span class="fill">${r.numero_recibo || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</span>
            &nbsp;&nbsp;&nbsp; POR &nbsp;$&nbsp;<span class="fill">${enteosStr}</span>
          </td>
        </tr>

        <!-- ── IGLESIA ─────────────────────────────────────── -->
        <tr class="row-iglesia">
          <td width="12%" class="field-label">IGLESIA:</td>
          <td colspan="9" class="field-label" style="letter-spacing:1px">APÓSTOLES &nbsp; Y &nbsp; PROFETAS &nbsp; DE EL SALVADOR</td>
        </tr>
        <tr class="row-iglesia">
          <td class="field-label">CDI ES-</td>
          <td colspan="3" class="field-label">0030 &nbsp; SUEÑO DE AMOR</td>
          <td class="field-label">CSP-</td>
          <td colspan="5"></td>
        </tr>

        <!-- ── ESPACIADO ───────────────────────────────────── -->
        <tr><td colspan="10" class="spacer"></td></tr>

        <!-- ── CANTIDAD ───────────────────────────────────── -->
        <tr>
          <td colspan="10" style="padding:4px 8px">
            <span class="field-label">Recibí del Centro de Desarrollo Integral, la cantidad de:</span>
            &nbsp;<span class="fill">${letras || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</span>
          </td>
        </tr>

        <!-- ── CONCEPTO ────────────────────────────────────── -->
        <tr>
          <td colspan="10" style="padding:4px 8px">
            <span class="field-label">En concepto de:</span>
            &nbsp;<span class="fill">${r.concepto || ''}</span>
          </td>
        </tr>
        <tr>
          <td colspan="10" style="padding:2px 8px;font-style:italic;color:#111">
            ${r.observaciones || '&nbsp;'}
          </td>
        </tr>

        <!-- ── FECHA ───────────────────────────────────────── -->
        <tr>
          <td colspan="10" style="padding:6px 8px">
            <span class="field-label">Jiquilisco, Usulután</span>
            &nbsp;<span class="fill">${fechaStr}</span>
          </td>
        </tr>

        <!-- ── ESPACIO FIRMA ───────────────────────────────── -->
        <tr><td colspan="10" class="firma-area"></td></tr>
        <tr><td colspan="10" class="firma-area"></td></tr>

        <!-- ── NOMBRE Y DUI ────────────────────────────────── -->
        <tr style="border-top:1px solid #000">
          <td colspan="6" style="padding:4px 8px">
            <em class="field-label">NOMBRE Y FIRMA DE RECIBIDO</em>:
            &nbsp;<span class="fill">${r.nombre_recibido || ''}</span>
          </td>
          <td colspan="4" style="padding:4px 8px">
            <span class="field-label">DUI:</span>
            &nbsp;<span class="fill">${r.dui || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}</span>
          </td>
        </tr>

        <!-- ── DIRECCIÓN Y TELÉFONO ────────────────────────── -->
        <tr>
          <td colspan="2" style="padding:4px 8px"><span class="field-label">Dirección:</span></td>
          <td colspan="4" style="padding:4px 8px"><span class="field-label">Jiquilisco, Usulután</span></td>
          <td style="padding:4px 8px"><span class="field-label">Teléfono:</span></td>
          <td colspan="3" style="padding:4px 8px"><span class="fill">${r.telefono || ''}</span></td>
        </tr>

        <!-- ── AUTORIZADO + SELLO ──────────────────────────── -->
        <tr>
          <td colspan="3" style="padding:6px 8px 2px"><span class="field-label">AUTORIZADO:</span></td>
          <td colspan="4" style="padding:4px 8px">
            ${r.dui_frente_path
              ? `<img src="http://localhost:3000${r.dui_frente_path}" style="max-height:80px;max-width:120px;border:1px solid #ddd;border-radius:4px;object-fit:cover"/>`
              : ''}
          </td>
          <td colspan="3" rowspan="3" class="sello-cell" style="padding:6px;text-align:center;vertical-align:middle">
            <img src="/recibo-sello1.png" alt="Sello CDI" style="max-height:80px;max-width:90px;object-fit:contain"/>
          </td>
        </tr>

        <!-- ── F: (firma) ──────────────────────────────────── -->
        <tr>
          <td style="padding:4px 8px"><span class="field-label">F:</span></td>
          <td colspan="6" style="padding:4px 8px;border-bottom:1px solid #000">______________________</td>
        </tr>

        <!-- ── NOMBRE DIRECTORA + SELLO2 ─────────────────── -->
        <tr>
          <td style="padding:4px 8px"><span class="field-label">Nombre:</span></td>
          <td colspan="4" style="padding:4px 8px"><span class="field-label">YESSENIA DE MARQUEZ</span></td>
          <td colspan="2" class="sello-cell" style="padding:4px">
            <img src="/recibo-sello2.png" alt="Sello Directora" style="max-height:70px;max-width:80px;object-fit:contain"/>
          </td>
        </tr>
      </table>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  // ─── RENDER ───────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-700">Recibos de Egreso</h3>
          <p className="text-xs text-slate-400">{lista.length} recibo(s) registrado(s)</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2 text-sm">
          <Plus className="h-4 w-4"/> Nuevo recibo
        </button>
      </div>

      {/* ── Formulario ─────────────────────────────────────────────────────── */}
      {showForm && (
        <div className="card border-2 border-primary-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-primary-700">{editing ? 'Editar recibo' : 'Nuevo Recibo de Egreso'}</h4>
            <button onClick={() => {setShowForm(false);setEditing(null);}} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4"/></button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="label">N° Recibo</label>
                <input name="numero_recibo" value={form.numero_recibo} onChange={handle} className="input" placeholder="001"/>
              </div>
              <div>
                <label className="label">Fecha *</label>
                <input name="fecha" type="date" value={form.fecha} onChange={handle} className="input" required/>
              </div>
              <div>
                <label className="label">Monto ($)</label>
                <input name="monto" type="number" step="0.01" value={form.monto} onChange={handle} className="input" placeholder="0.00"/>
                {form.monto && parseFloat(form.monto) > 0 && (
                  <p className="text-xs text-slate-500 mt-1 italic">{montoEnLetras(form.monto)}</p>
                )}
              </div>
            </div>

            {/* Selector de persona */}
            <div>
              <label className="label">Nombre de quien recibe *</label>
              <PersonaSelector value={persona} onChange={setPersona} usuarios={usuarios}/>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">DUI</label>
                <input name="dui" value={persona.dui || form.dui} onChange={e => setPersona(p => ({...p, dui: e.target.value}))} className="input" placeholder="00000000-0"/>
              </div>
              <div>
                <label className="label">Teléfono</label>
                <input name="telefono" value={form.telefono} onChange={handle} className="input" placeholder="7000-0000"/>
              </div>
            </div>

            <div>
              <label className="label">Concepto *</label>
              <textarea name="concepto" value={form.concepto} onChange={handle} rows={3}
                className="input resize-none" placeholder="Descripción del concepto..." required/>
            </div>
            <div>
              <label className="label">Observaciones / Línea adicional</label>
              <input name="observaciones" value={form.observaciones} onChange={handle} className="input"/>
            </div>

            <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
              <button type="button" onClick={() => {setShowForm(false);setEditing(null);}} className="btn-secondary text-sm">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-1.5">
                {saving?<div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"/>:<Check className="h-3.5 w-3.5"/>}
                {editing?'Actualizar':'Guardar'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Lista ─────────────────────────────────────────────────────────── */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner/></div>
      ) : lista.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Printer className="h-12 w-12 mx-auto mb-3 opacity-30"/>
          <p>No hay recibos de egreso registrados.</p>
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-slate-100">
          {lista.map(r => (
            <ReciboRow key={r.id} r={r}
              expandido={expandido} setExpandido={setExpandido}
              openEdit={openEdit} eliminar={eliminar}
              imprimirRecibo={imprimirRecibo}
              reciboDUI={reciboDUI} setReciboDUI={setReciboDUI}
              subirDUI={subirDUI} uploadingDUI={uploadingDUI}/>
          ))}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}

// ─── Fila del listado ──────────────────────────────────────────────────────────
function ReciboRow({ r, expandido, setExpandido, openEdit, eliminar, imprimirRecibo, reciboDUI, setReciboDUI, subirDUI, uploadingDUI }) {
  const isOpen  = expandido === r.id;
  const isDUI   = reciboDUI === r.id;

  return (
    <div className="p-4 hover:bg-slate-50 transition-colors">
      <div className="flex items-start gap-3">
        {/* Badge N° */}
        <div className="w-12 h-12 rounded-xl bg-primary-700 flex flex-col items-center justify-center flex-shrink-0 text-white font-black shadow-sm">
          <span className="text-[8px] font-semibold opacity-70 uppercase">EGR</span>
          <span className="text-sm leading-none">{r.numero_recibo || '—'}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800 truncate">{r.nombre_recibido || 'Sin nombre'}</span>
            {r.dui && <span className="text-xs text-slate-400 font-mono">{r.dui}</span>}
          </div>
          <div className="text-sm text-slate-500 mt-0.5 flex items-center gap-3">
            <span>{formatFechaCorta(r.fecha)}</span>
            {r.monto && <span className="font-bold text-green-700">{formatMonto(r.monto)}</span>}
          </div>
          {r.concepto && <p className="text-xs text-slate-400 mt-0.5 truncate">{r.concepto}</p>}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={() => imprimirRecibo(r)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors" title="Imprimir">
            <Printer className="h-4 w-4"/>
          </button>
          <button onClick={() => setReciboDUI(isDUI ? null : r.id)}
            className={`p-1.5 rounded-lg transition-colors text-slate-400 ${isDUI?'bg-blue-50 text-blue-600':'hover:bg-slate-100 hover:text-blue-600'}`} title="Foto DUI">
            <CreditCard className="h-4 w-4"/>
          </button>
          <button onClick={() => setExpandido(isOpen ? null : r.id)}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
            {isOpen?<ChevronUp className="h-4 w-4"/>:<ChevronDown className="h-4 w-4"/>}
          </button>
          <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors">
            <Edit2 className="h-4 w-4"/>
          </button>
          <button onClick={() => eliminar(r.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
            <Trash2 className="h-4 w-4"/>
          </button>
        </div>
      </div>

      {/* Panel DUI */}
      {isDUI && (
        <div className="mt-4 pt-4 border-t border-blue-100 bg-blue-50 rounded-xl p-4 space-y-3">
          <p className="text-sm font-semibold text-blue-700 flex items-center gap-1.5">
            <CreditCard className="h-4 w-4"/> Foto DUI — se imprimirá en el área AUTORIZADO
          </p>
          <div className="grid grid-cols-2 gap-4">
            {['frente','reverso'].map(lado => (
              <div key={lado}>
                <p className="text-xs font-semibold text-slate-500 uppercase mb-2">{lado}</p>
                {r[`dui_${lado}_path`]
                  ? <img src={`http://localhost:3000${r[`dui_${lado}_path`]}`} alt={`DUI ${lado}`} className="w-full rounded-lg border border-slate-200 object-cover max-h-36"/>
                  : <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center text-slate-400 text-xs">Sin imagen</div>}
                <label className="mt-2 flex items-center gap-1.5 cursor-pointer text-xs text-blue-600 hover:text-blue-800 font-semibold">
                  <Upload className="h-3.5 w-3.5"/>
                  {r[`dui_${lado}_path`]?'Reemplazar':`Subir ${lado}`}
                  <input type="file" accept="image/*" className="hidden" onChange={e => subirDUI(r.id, lado, e.target.files[0])}/>
                </label>
              </div>
            ))}
          </div>
          {uploadingDUI && <p className="text-xs text-blue-500 animate-pulse">Subiendo imagen...</p>}
        </div>
      )}

      {/* Detalle expandido */}
      {isOpen && (
        <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          {r.monto && (
            <div className="col-span-full">
              <p className="text-xs font-semibold text-slate-400 uppercase mb-0.5">Monto en letras</p>
              <p className="text-slate-600 italic">{montoEnLetras(r.monto)}</p>
            </div>
          )}
          {r.telefono && <div><p className="text-xs font-semibold text-slate-400 uppercase mb-0.5">Teléfono</p><p className="text-slate-700">{r.telefono}</p></div>}
          {r.registrado_nombre && <div><p className="text-xs font-semibold text-slate-400 uppercase mb-0.5">Registrado por</p><p className="text-slate-700">{r.registrado_nombre}</p></div>}
          {r.concepto && <div className="col-span-full"><p className="text-xs font-semibold text-slate-400 uppercase mb-1">Concepto</p><p className="text-slate-700">{r.concepto}</p></div>}
          {r.observaciones && <div className="col-span-full"><p className="text-xs font-semibold text-slate-400 uppercase mb-1">Observaciones</p><p className="text-slate-600 italic">{r.observaciones}</p></div>}
        </div>
      )}
    </div>
  );
}
