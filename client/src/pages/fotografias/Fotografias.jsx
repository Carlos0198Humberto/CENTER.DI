import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { Camera, Filter, ZoomIn, X, Printer, Gift, Star, TreePine } from 'lucide-react';

const TIPOS = [
  { value: '',                      label: 'Todos los tipos' },
  { value: 'actualizacion',         label: 'Actualización' },
  { value: 'identificacion',        label: 'Identificación' },
  { value: 'evento',                label: 'Evento' },
  { value: 'actividad',             label: 'Actividad' },
  { value: 'regalo_regular',        label: 'Regalo regular' },
  { value: 'regalo_extraordinario', label: 'Regalo extraordinario' },
  { value: 'regalo_navideno',       label: 'Regalo navideño' },
];

function FrameOverlay({ tipo }) {
  if (tipo === 'regalo_regular') return (
    <div className="absolute inset-0 pointer-events-none rounded-2xl ring-4 ring-amber-400 ring-offset-0">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-amber-400 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow whitespace-nowrap flex items-center gap-0.5">
        <Gift className="h-2.5 w-2.5" />Regalo
      </div>
    </div>
  );
  if (tipo === 'regalo_extraordinario') return (
    <div className="absolute inset-0 pointer-events-none rounded-2xl ring-4 ring-violet-500 ring-offset-0">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-violet-500 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow whitespace-nowrap flex items-center gap-0.5">
        <Star className="h-2.5 w-2.5" />Especial
      </div>
    </div>
  );
  if (tipo === 'regalo_navideno') return (
    <div className="absolute inset-0 pointer-events-none rounded-2xl ring-4 ring-red-500 ring-offset-0">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-red-500 rounded-full px-2 py-0.5 text-[10px] font-bold text-white shadow whitespace-nowrap flex items-center gap-0.5">
        <TreePine className="h-2.5 w-2.5" />Navidad
      </div>
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-red-900/50 to-transparent h-8 rounded-b-2xl" />
    </div>
  );
  return null;
}

export default function Fotografias() {
  const { user } = useAuth();
  const [fotos, setFotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const [filtros, setFiltros] = useState({ tipo: '', desde: '', hasta: '' });
  const [tutores, setTutores] = useState([]);
  const [tutorFiltro, setTutorFiltro] = useState('');
  const isAdmin = user?.role === 'superadmin' || user?.role === 'directora' || user?.role === 'patrocinio';

  useEffect(() => {
    if (isAdmin) api.get('/users').then(u => setTutores(u.filter(x => x.role === 'tutor'))).catch(() => {});
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filtros.tipo) params.set('tipo', filtros.tipo);
      if (filtros.desde) params.set('desde', filtros.desde);
      if (filtros.hasta) params.set('hasta', filtros.hasta);
      if (tutorFiltro) params.set('tutor_id', tutorFiltro);
      const data = await api.get(`/fotografias/modulo/todas?${params}`);
      setFotos(data);
    } catch { toast.error('Error al cargar fotografías.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filtros, tutorFiltro]);

  const imprimir = () => {
    const win = window.open('', '_blank');
    const pages = fotos.map(f => {
      let borderColor = '';
      if (f.tipo === 'regalo_regular') borderColor = '#f59e0b';
      else if (f.tipo === 'regalo_extraordinario') borderColor = '#8b5cf6';
      else if (f.tipo === 'regalo_navideno') borderColor = '#ef4444';
      const borderStyle = borderColor ? `border:6px solid ${borderColor};` : '';
      return `<div class="pagina" style="${borderStyle}">
        <img src="${f.foto_path}" style="max-width:90%;max-height:65vh;object-fit:contain;border-radius:8px;display:block;" onerror="this.style.display='none'" />
        <div style="margin-top:18px;text-align:center;">
          <div style="font-weight:bold;font-size:18px;color:#1e293b;">${f.beneficiario_nombre || ''}</div>
          <div style="font-size:14px;color:#64748b;margin-top:6px;">${f.beneficiario_code || ''}${f.fecha ? ' · ' + f.fecha : ''}</div>
          ${f.observaciones ? `<div style="font-size:13px;color:#94a3b8;margin-top:6px;font-style:italic">${f.observaciones}</div>` : ''}
          ${f.tutor_nombre ? `<div style="font-size:12px;color:#cbd5e1;margin-top:4px">Tutor/a: ${f.tutor_nombre}</div>` : ''}
        </div>
      </div>`;
    }).join('');
    win.document.write(`<!DOCTYPE html><html><head>
      <title>Registro Fotográfico CDI</title>
      <style>
        body{font-family:Arial,sans-serif;margin:0;padding:0}
        .pagina{page-break-after:always;break-after:page;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:40px;box-sizing:border-box;}
        .pagina:last-child{page-break-after:auto;break-after:auto}
        @media print{button{display:none}@page{margin:1cm}}
      </style>
    </head><body>
      <div style="padding:14px 40px 12px;border-bottom:3px solid #1e3a5f;display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-size:17px;font-weight:bold;color:#1e3a5f">Centro de Desarrollo Integral — CDI ES-0030</div>
          <div style="color:#64748b;font-size:12px;margin-top:2px">Registro fotográfico · ${fotos.length} foto(s) · ${new Date().toLocaleDateString('es-SV')}</div>
        </div>
        <button onclick="window.print()" style="padding:6px 16px;background:#1e3a5f;color:white;border:none;border-radius:6px;cursor:pointer;font-size:13px">Imprimir</button>
      </div>
      ${pages}
    </body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 400);
  };

  return (
    <div className="space-y-5 max-w-6xl">
      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" onClick={() => setLightbox(null)}>
          <button className="absolute top-4 right-4 text-white bg-white/20 hover:bg-white/30 rounded-full p-2 transition-colors" onClick={() => setLightbox(null)}>
            <X className="h-5 w-5" />
          </button>
          <div className="text-center max-w-xl w-full" onClick={e => e.stopPropagation()}>
            <div className="relative inline-block">
              <img src={lightbox.foto_path} alt="" className="max-h-[72vh] max-w-full rounded-2xl shadow-2xl" />
              <FrameOverlay tipo={lightbox.tipo} />
            </div>
            <div className="mt-4 text-white space-y-1">
              <div className="font-bold text-lg">{lightbox.beneficiario_nombre}</div>
              <div className="text-white/70 text-sm">{lightbox.beneficiario_code} · {lightbox.fecha}</div>
              {lightbox.observaciones && <div className="text-white/60 text-sm italic">{lightbox.observaciones}</div>}
              {lightbox.tutor_nombre && <div className="text-white/50 text-xs">Tutor/a: {lightbox.tutor_nombre}</div>}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Camera className="h-6 w-6 text-primary-600" /> Módulo de Fotografías
          </h1>
          <p className="text-slate-500 text-sm">{fotos.length} foto(s) encontrada(s)</p>
        </div>
        <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
          <Printer className="h-4 w-4" /> Imprimir galería
        </button>
      </div>

      <div className="card p-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="label">Tipo</label>
          <select value={filtros.tipo} onChange={e => setFiltros(f => ({ ...f, tipo: e.target.value }))} className="input w-48">
            {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Desde</label>
          <input type="date" value={filtros.desde} onChange={e => setFiltros(f => ({ ...f, desde: e.target.value }))} className="input" />
        </div>
        <div>
          <label className="label">Hasta</label>
          <input type="date" value={filtros.hasta} onChange={e => setFiltros(f => ({ ...f, hasta: e.target.value }))} className="input" />
        </div>
        {isAdmin && tutores.length > 0 && (
          <div>
            <label className="label">Tutor/a</label>
            <select value={tutorFiltro} onChange={e => setTutorFiltro(e.target.value)} className="input">
              <option value="">Todos</option>
              {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}
        <button onClick={load} className="btn-primary flex items-center gap-2 text-sm">
          <Filter className="h-4 w-4" /> Filtrar
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <span className="flex items-center gap-1 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg text-amber-700 font-medium"><Gift className="h-3 w-3" /> Regalo regular</span>
        <span className="flex items-center gap-1 bg-violet-50 border border-violet-200 px-2.5 py-1 rounded-lg text-violet-700 font-medium"><Star className="h-3 w-3" /> Regalo extraordinario</span>
        <span className="flex items-center gap-1 bg-red-50 border border-red-200 px-2.5 py-1 rounded-lg text-red-700 font-medium"><TreePine className="h-3 w-3" /> Regalo navideño</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : fotos.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Camera className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No se encontraron fotografías con los filtros seleccionados.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {fotos.map(f => (
            <div key={f.id} onClick={() => setLightbox(f)} className="cursor-pointer group rounded-2xl overflow-visible bg-slate-100 shadow-sm hover:shadow-md transition-all">
              <div className="aspect-square overflow-hidden rounded-2xl relative">
                <img src={f.foto_path} alt={f.beneficiario_nombre} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex items-center justify-center">
                  <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <FrameOverlay tipo={f.tipo} />
              </div>
              <div className="p-2.5">
                <div className="font-bold text-xs text-slate-800 truncate">{f.beneficiario_nombre}</div>
                <div className="text-xs text-slate-500">{f.beneficiario_code}</div>
                <div className="text-xs text-slate-400 mt-0.5">{f.fecha}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
