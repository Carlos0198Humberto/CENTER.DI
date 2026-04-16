/**
 * TabPermisos – Vista de solicitudes de permiso para la Directora.
 * Permite aprobar o rechazar cada solicitud.
 */
import { useState, useEffect, useCallback } from 'react';
import { api } from '../../../hooks/useApi';
import toast from 'react-hot-toast';
import {
  ClipboardCheck, ChevronDown, ChevronUp, Check, X, Clock,
  Printer, User, Calendar, FileText,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';

const ESTADO_MAP = {
  pendiente:  { label: 'Pendiente',  cls: 'bg-amber-100 text-amber-700',  icon: Clock },
  aprobado:   { label: 'Aprobado',   cls: 'bg-green-100 text-green-700',  icon: Check },
  rechazado:  { label: 'Rechazado',  cls: 'bg-red-100 text-red-700',      icon: X    },
};

const MESES_ES = ['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

function formatFecha(f) {
  if (!f) return '—';
  const d = new Date(f + 'T00:00:00');
  return `${d.getDate()} de ${MESES_ES[d.getMonth() + 1]} de ${d.getFullYear()}`;
}

function imprimirPermiso(p) {
  const hoy = new Date();
  const firmaUrl = p.firma_path ? `${BASE_URL}/archivos/${p.firma_path}` : '';
  const fp = p.fecha_permiso ? new Date(p.fecha_permiso + 'T00:00:00') : null;

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html><head>
    <title>Solicitud de Permiso</title>
    <style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{font-family:'Times New Roman',serif;font-size:12pt;color:#000;padding:30px 50px;line-height:1.6}
      .hdr{text-align:center;margin-bottom:20px}
      .hdr h2{font-size:14pt;font-weight:bold;letter-spacing:1px}
      .fecha-doc{text-align:right;margin:20px 0;font-size:11pt}
      .titulo{text-align:center;font-size:13pt;font-weight:bold;text-decoration:underline;margin:24px 0 18px;letter-spacing:1px}
      .cuerpo{margin-bottom:16px;text-align:justify}
      .campo{font-weight:bold;border-bottom:1px solid #000;padding:0 4px;min-width:80px;display:inline-block}
      .firma-section{margin-top:50px}
      .firma-box{display:inline-block;border-top:1px solid #000;min-width:220px;text-align:center;padding-top:6px;font-size:10pt}
      .firma-img{max-height:70px;max-width:180px;display:block;margin:0 auto 4px}
      .btn-p{display:block;margin:0 0 20px;padding:8px 22px;background:#1e3a5f;color:white;border:none;border-radius:5px;cursor:pointer;font-size:12px;font-weight:bold}
      @media print{.btn-p{display:none!important}}
    </style>
  </head><body>
    <button class="btn-p" onclick="window.print()">🖨 Imprimir</button>
    <div class="hdr">
      <h2>IGLESIA APÓSTOLES Y PROFETAS DE EL SALVADOR</h2>
      <p>CDI ES-0030 SUEÑO DE AMOR &nbsp;|&nbsp; Jiquilisco, Usulután</p>
    </div>
    <div class="fecha-doc">Jiquilisco, ${hoy.getDate()} de ${MESES_ES[hoy.getMonth()+1]} de ${hoy.getFullYear()}</div>
    <div class="titulo">SOLICITUD DE PERMISO</div>
    <div class="cuerpo">
      Yo, <span class="campo">${p.nombre||''}</span>, con DUI <span class="campo">${p.dui||''}</span>,
      desempeñando el cargo de <span class="campo">${p.puesto||''}</span> en el CDI ES-0030 Sueño de Amor,
      solicito permiso para ausentarme el día
      <span class="campo">${fp ? `${fp.getDate()} de ${MESES_ES[fp.getMonth()+1]} de ${fp.getFullYear()}` : ''}</span>.
    </div>
    <div class="cuerpo"><strong>Motivo:</strong><br/>${p.motivo||''}</div>
    <div class="cuerpo">Agradeciendo la atención, me despido respetuosamente.</div>
    <div class="firma-section">
      <div class="firma-box">
        ${firmaUrl ? `<img src="${firmaUrl}" class="firma-img" alt="Firma"/>` : '<div style="height:70px"></div>'}
        <div>${p.nombre||''}</div>
        <div style="font-size:9pt;color:#555">Firma del solicitante</div>
      </div>
    </div>
    <div style="margin-top:60px;border-top:1px solid #000;width:220px;text-align:center;padding-top:6px;font-size:10pt">
      <div>Yessenia de los Ángeles Velásquez de Márquez</div>
      <div style="font-size:9pt;color:#555">Directora CDI ES-0030</div>
    </div>
  </body></html>`);
  w.document.close();
  setTimeout(() => w.print(), 600);
}

// ─── Fila de permiso ──────────────────────────────────────────────────────────
function PermisoRow({ p, onRefresh }) {
  const [open, setOpen] = useState(false);
  const [obs, setObs] = useState('');
  const [loading, setLoading] = useState(false);
  const est = ESTADO_MAP[p.estado] || ESTADO_MAP.pendiente;
  const EstIcon = est.icon;

  const cambiar = async (estado) => {
    if (estado === 'rechazado' && !obs.trim()) {
      toast.error('Escribe una observación para rechazar.');
      return;
    }
    setLoading(true);
    try {
      await api.put(`/permisos/${p.id}/estado`, { estado, observacion_director: obs });
      toast.success(estado === 'aprobado' ? '✅ Permiso aprobado' : '❌ Permiso rechazado');
      onRefresh();
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Error al actualizar.');
    } finally { setLoading(false); }
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Cabecera */}
      <div
        className="flex items-center gap-3 p-4 cursor-pointer hover:bg-slate-50 transition"
        onClick={() => setOpen(v => !v)}
      >
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
          <User size={18} className="text-indigo-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate">{p.nombre}</p>
          <p className="text-xs text-slate-500">
            {p.puesto || 'Sin puesto'} · Permiso para: <strong>{formatFecha(p.fecha_permiso)}</strong>
          </p>
        </div>
        <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${est.cls} flex-shrink-0`}>
          <EstIcon size={12}/> {est.label}
        </span>
        {open ? <ChevronUp size={16} className="text-slate-400 flex-shrink-0"/> : <ChevronDown size={16} className="text-slate-400 flex-shrink-0"/>}
      </div>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-slate-100">
          {/* Detalle */}
          <div className="grid grid-cols-2 gap-3 pt-3 text-sm">
            <div><p className="text-xs font-bold text-slate-400 uppercase">DUI</p><p className="text-slate-700">{p.dui || '—'}</p></div>
            <div><p className="text-xs font-bold text-slate-400 uppercase">Solicitado</p><p className="text-slate-700">{p.created_at?.slice(0,10) || '—'}</p></div>
            {p.motivo && (
              <div className="col-span-2">
                <p className="text-xs font-bold text-slate-400 uppercase mb-1">Motivo</p>
                <p className="text-slate-700 bg-slate-50 rounded-lg p-3">{p.motivo}</p>
              </div>
            )}
            {p.firma_path && (
              <div className="col-span-2">
                <p className="text-xs font-bold text-slate-400 uppercase mb-1">Firma</p>
                <img src={`${BASE_URL}/archivos/${p.firma_path}`} alt="Firma"
                  className="max-h-20 rounded-lg border border-slate-200 object-contain bg-white"/>
              </div>
            )}
          </div>

          {/* Observación directora */}
          {p.observacion_director && (
            <div className={`rounded-xl p-3 border ${p.estado === 'rechazado' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
              <p className="text-xs font-bold mb-1 text-slate-500">Observación:</p>
              <p className="text-sm">{p.observacion_director}</p>
            </div>
          )}

          {/* Acciones */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button onClick={() => imprimirPermiso(p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">
              <Printer size={14}/> Imprimir
            </button>
            {p.estado === 'pendiente' && (
              <>
                <button onClick={() => cambiar('aprobado')} disabled={loading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 transition disabled:opacity-50">
                  <Check size={14}/> Aprobar
                </button>
                <div className="flex gap-2 flex-1">
                  <input value={obs} onChange={e => setObs(e.target.value)}
                    placeholder="Observación para rechazar..."
                    className="input flex-1 text-xs" />
                  <button onClick={() => cambiar('rechazado')} disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition disabled:opacity-50 flex-shrink-0">
                    <X size={14}/> Rechazar
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Componente principal ──────────────────────────────────────────────────────
export default function TabPermisos() {
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('pendiente');

  const load = useCallback(async () => {
    setLoading(true);
    try { setLista(await api.get('/permisos')); }
    catch { toast.error('Error al cargar permisos.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtrados = filtro ? lista.filter(p => p.estado === filtro) : lista;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-bold text-slate-700">Solicitudes de Permiso</h3>
          <p className="text-xs text-slate-400">{lista.length} solicitud(es) · {lista.filter(p=>p.estado==='pendiente').length} pendiente(s)</p>
        </div>
        <select value={filtro} onChange={e => setFiltro(e.target.value)} className="input w-auto text-sm">
          <option value="">Todas</option>
          <option value="pendiente">Pendientes</option>
          <option value="aprobado">Aprobadas</option>
          <option value="rechazado">Rechazadas</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 border-4 border-indigo-300 border-t-indigo-600 rounded-full animate-spin"/>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <ClipboardCheck size={48} className="mx-auto mb-3 opacity-30"/>
          <p>No hay solicitudes {filtro ? `con estado "${ESTADO_MAP[filtro]?.label}"` : ''}.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map(p => <PermisoRow key={p.id} p={p} onRefresh={load}/>)}
        </div>
      )}
    </div>
  );
}
