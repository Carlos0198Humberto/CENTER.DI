/**
 * PermisoForm – Formulario "Pedir Permiso" para empleados del CDI.
 * Usa el template PERMISOS 2026.
 * Regla: la fecha de permiso debe ser al menos 3 días en el futuro.
 */
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { ChevronLeft, Send, Printer, Upload, X } from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';

const MESES_FULL = [
  '', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MESES_CAP = MESES_FULL.map(m => m.charAt(0).toUpperCase() + m.slice(1));

function hoy3Days() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().slice(0, 10);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export default function PermisoForm() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const firmaRef = useRef(null);

  const [form, setForm] = useState({
    nombre: user?.name || '',
    puesto: '',
    dui: user?.dui || '',
    fecha_permiso: hoy3Days(),
    motivo: '',
  });
  const [firmaFile, setFirmaFile] = useState(null);
  const [firmaPreview, setFirmaPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null); // último permiso guardado

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  // ── Días de diferencia con hoy ────────────────────────────────────────────
  function diasDiferencia() {
    if (!form.fecha_permiso) return 0;
    const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    const fp = new Date(form.fecha_permiso + 'T00:00:00');
    return Math.floor((fp - hoy) / (1000 * 60 * 60 * 24));
  }

  const dias = diasDiferencia();
  const fechaOK = dias >= 3;

  // ── Firma preview ─────────────────────────────────────────────────────────
  const handleFirma = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFirmaFile(file);
    const reader = new FileReader();
    reader.onload = ev => setFirmaPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  // ── Enviar permiso ────────────────────────────────────────────────────────
  const submit = async (e) => {
    e.preventDefault();
    if (!fechaOK) {
      toast.error('La fecha debe ser al menos 3 días desde hoy.');
      return;
    }
    if (!form.nombre.trim()) { toast.error('Ingresa tu nombre.'); return; }

    setSaving(true);
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const fd = new FormData();
      fd.append('nombre', form.nombre);
      fd.append('puesto', form.puesto);
      fd.append('dui', form.dui);
      fd.append('fecha_permiso', form.fecha_permiso);
      fd.append('motivo', form.motivo);
      if (firmaFile) fd.append('firma', firmaFile);

      const resp = await fetch(`${BASE_URL}/api/permisos`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Error al guardar');

      setSaved(data);
      toast.success('Solicitud de permiso enviada correctamente.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Imprimir permiso ──────────────────────────────────────────────────────
  const imprimir = (registro) => {
    // Datos desde formulario o registro guardado
    const r = registro || { ...form, firma_path: null };

    // Fecha del documento (hoy)
    const hoyDate = new Date();
    const diaDoc  = hoyDate.getDate();
    const mesDoc  = MESES_FULL[hoyDate.getMonth() + 1];
    const anioDoc = hoyDate.getFullYear();

    // Fecha del permiso
    let diaP = '', mesP = '', anioP = '';
    if (r.fecha_permiso) {
      const fp = new Date(r.fecha_permiso + 'T00:00:00');
      diaP  = fp.getDate();
      mesP  = MESES_FULL[fp.getMonth() + 1];
      anioP = fp.getFullYear();
    }

    const firmaUrl = registro?.firma_path
      ? `${BASE_URL}/archivos/${registro.firma_path}`
      : (firmaPreview || '');

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Solicitud de Permiso — CDI ES-0030</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; color: #000; padding: 30px 50px; line-height: 1.6; }
        .encabezado { text-align: center; margin-bottom: 20px; }
        .encabezado h2 { font-size: 14pt; font-weight: bold; letter-spacing: 1px; }
        .encabezado p { font-size: 11pt; }
        .fecha-doc { text-align: right; margin: 20px 0; font-size: 11pt; }
        .titulo { text-align: center; font-size: 13pt; font-weight: bold; text-decoration: underline; margin: 24px 0 18px; letter-spacing: 1px; }
        .cuerpo { margin-bottom: 16px; text-align: justify; }
        .cuerpo span.campo { font-weight: bold; border-bottom: 1px solid #000; padding: 0 4px; min-width: 80px; display: inline-block; }
        .firma-section { margin-top: 50px; }
        .firma-box { display: inline-block; border-top: 1px solid #000; min-width: 220px; text-align: center; padding-top: 6px; font-size: 10pt; }
        .firma-img { max-height: 70px; max-width: 180px; display: block; margin: 0 auto 4px; }
        .btn-print { display: block; margin: 0 0 20px; padding: 8px 22px; background: #1e3a5f; color: white; border: none; border-radius: 5px; cursor: pointer; font-size: 12px; font-weight: bold; }
        @media print { .btn-print { display: none !important; } }
      </style>
    </head><body>
      <button class="btn-print" onclick="window.print()">🖨 Imprimir</button>

      <div class="encabezado">
        <h2>IGLESIA APÓSTOLES Y PROFETAS DE EL SALVADOR</h2>
        <p>CDI ES-0030 SUEÑO DE AMOR &nbsp;|&nbsp; Jiquilisco, Usulután</p>
      </div>

      <div class="fecha-doc">
        Jiquilisco, ${diaDoc} de ${mesDoc} de ${anioDoc}
      </div>

      <div class="titulo">SOLICITUD DE PERMISO</div>

      <div class="cuerpo">
        Yo, <span class="campo">${r.nombre || ''}</span>, con DUI número <span class="campo">${r.dui || ''}</span>,
        desempeñando el cargo de <span class="campo">${r.puesto || ''}</span> en el CDI ES-0030 Sueño de Amor,
        por medio de la presente solicito a usted de la manera más atenta, me conceda permiso para
        ausentarme el día <span class="campo">${diaP} de ${mesP} de ${anioP}</span>.
      </div>

      <div class="cuerpo">
        <strong>Motivo del permiso:</strong><br/>
        ${r.motivo || '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'}
      </div>

      <div class="cuerpo">
        Agradeciendo de antemano la atención prestada a la presente, me despido respetuosamente.
      </div>

      <div class="firma-section">
        <div class="firma-box">
          ${firmaUrl ? `<img src="${firmaUrl}" class="firma-img" alt="Firma"/>` : '<div style="height:70px"></div>'}
          <div>${r.nombre || ''}</div>
          <div style="font-size:9pt;color:#555;">Firma del solicitante</div>
        </div>
      </div>

      <div style="margin-top:60px;border-top:1px solid #000;width:220px;text-align:center;padding-top:6px;font-size:10pt;">
        <div>Yessenia de los Ángeles Velásquez de Márquez</div>
        <div style="font-size:9pt;color:#555;">Directora CDI ES-0030</div>
      </div>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 600);
  };

  return (
    <div className="max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/tickets')} className="text-slate-400 hover:text-primary-700">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Solicitud de Permiso</h1>
          <p className="text-slate-500 text-sm">Debe solicitarse con mínimo 3 días de anticipación</p>
        </div>
      </div>

      {/* Si ya se guardó, mostrar resumen + botón imprimir */}
      {saved && (
        <div className="card bg-green-50 border border-green-200 p-5 space-y-3">
          <p className="font-bold text-green-700 flex items-center gap-2">
            ✅ Solicitud enviada correctamente
          </p>
          <p className="text-sm text-green-800">
            Permiso solicitado para el día <strong>{saved.fecha_permiso}</strong> — motivo: {saved.motivo || '(sin especificar)'}
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => imprimir(saved)}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <Printer className="h-4 w-4" /> Imprimir solicitud
            </button>
            <button
              onClick={() => { setSaved(null); setForm({ nombre: user?.name||'', puesto:'', dui: user?.dui||'', fecha_permiso: hoy3Days(), motivo:'' }); setFirmaFile(null); setFirmaPreview(null); }}
              className="btn-secondary text-sm"
            >
              Nueva solicitud
            </button>
            <button onClick={() => navigate('/tickets')} className="btn-secondary text-sm">
              Ir a Tickets
            </button>
          </div>
        </div>
      )}

      {!saved && (
        <form onSubmit={submit} className="card space-y-5">
          {/* Campos principales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="label">Nombre completo *</label>
              <input name="nombre" value={form.nombre} onChange={handle} className="input" required
                placeholder="Nombre y apellidos" />
            </div>
            <div>
              <label className="label">Puesto / cargo</label>
              <input name="puesto" value={form.puesto} onChange={handle} className="input"
                placeholder="Ej: Tutora, Directora..." />
            </div>
            <div>
              <label className="label">DUI</label>
              <input name="dui" value={form.dui} onChange={handle} className="input"
                placeholder="00000000-0" />
            </div>
          </div>

          {/* Fecha del permiso */}
          <div>
            <label className="label">Fecha del permiso *</label>
            <input
              name="fecha_permiso"
              type="date"
              value={form.fecha_permiso}
              onChange={handle}
              min={hoy3Days()}
              className={`input ${!fechaOK ? 'border-red-400 focus:ring-red-200' : ''}`}
              required
            />
            {form.fecha_permiso && (
              <p className={`text-xs mt-1.5 font-semibold ${fechaOK ? 'text-green-600' : 'text-red-500'}`}>
                {fechaOK
                  ? `✔ ${dias} día(s) de anticipación — cumple el requisito`
                  : `✘ Se requieren al menos 3 días de anticipación. Actualmente: ${dias < 0 ? 'fecha pasada' : dias + ' día(s)'}`}
              </p>
            )}
          </div>

          {/* Motivo */}
          <div>
            <label className="label">Motivo del permiso</label>
            <textarea name="motivo" value={form.motivo} onChange={handle} rows={3}
              className="input resize-none" placeholder="Describe el motivo de la solicitud..." />
          </div>

          {/* Firma digital */}
          <div>
            <label className="label">Firma digital (imagen)</label>
            <div className="flex items-start gap-3">
              {firmaPreview ? (
                <div className="relative">
                  <img src={firmaPreview} alt="Firma" className="h-20 rounded-lg border border-slate-200 object-contain bg-white"/>
                  <button type="button" onClick={() => { setFirmaFile(null); setFirmaPreview(null); if (firmaRef.current) firmaRef.current.value = ''; }}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 hover:bg-red-600">
                    <X size={12}/>
                  </button>
                </div>
              ) : (
                <label className="flex items-center gap-2 cursor-pointer px-4 py-3 border-2 border-dashed border-slate-300 rounded-xl hover:border-primary-400 hover:bg-primary-50 transition text-sm text-slate-500">
                  <Upload size={18} className="text-slate-400"/>
                  Subir imagen de firma
                  <input ref={firmaRef} type="file" accept="image/*" className="hidden" onChange={handleFirma}/>
                </label>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">Opcional. Se imprimirá en la solicitud.</p>
          </div>

          {/* Acciones */}
          <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
            <button type="button" onClick={() => imprimir(null)} className="btn-secondary flex items-center gap-2 text-sm">
              <Printer className="h-4 w-4"/> Solo imprimir (sin guardar)
            </button>
            <button type="button" onClick={() => navigate('/tickets')} className="btn-secondary text-sm">
              Cancelar
            </button>
            <button type="submit" disabled={saving || !fechaOK} className="btn-primary flex items-center gap-2 text-sm">
              {saving
                ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"/>
                : <Send className="h-4 w-4"/>}
              Enviar solicitud
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
