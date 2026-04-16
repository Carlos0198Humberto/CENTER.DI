import { useState, useEffect, useRef } from 'react';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { Gift, Printer, Trash2, Search, Plus } from 'lucide-react';

const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const YEARS = Array.from({ length: 11 }, (_, i) => 2027 + i);

const TIPO_LABEL = {
  regular:       { label: 'Regular',       color: 'bg-blue-100 text-blue-700',   icon: '🎁' },
  extraordinario:{ label: 'Extraordinario', color: 'bg-purple-100 text-purple-700', icon: '⭐' },
};

export default function TarjetasRegalo() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const isAdmin = ['superadmin','directora','patrocinio'].includes(user?.role);

  const hoy = new Date();
  const [filtroMes, setFiltroMes]   = useState(hoy.getMonth() + 1);
  const [filtroAnio, setFiltroAnio] = useState(
    YEARS.includes(hoy.getFullYear()) ? hoy.getFullYear() : YEARS[0]
  );
  const [filtroTipo, setFiltroTipo] = useState('');

  const [tarjetas, setTarjetas]     = useState([]);
  const [loading, setLoading]       = useState(false);

  // Formulario nueva tarjeta
  const [showForm, setShowForm]     = useState(false);
  const [bens, setBens]             = useState([]);
  const [busqueda, setBusqueda]     = useState('');
  const [benSeleccionado, setBen]   = useState(null);
  const [form, setForm]             = useState({
    tipo: 'regular', monto: '', dia_presentacion: '', mes: hoy.getMonth() + 1, anio: YEARS.includes(hoy.getFullYear()) ? hoy.getFullYear() : YEARS[0],
  });
  const [saving, setSaving]         = useState(false);
  const inputRef                    = useRef(null);

  const canCreate = ['superadmin','directora','patrocinio','tutor'].includes(user?.role);
  const canDelete = ['superadmin','directora','patrocinio'].includes(user?.role);

  const loadTarjetas = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ mes: filtroMes, anio: filtroAnio });
      if (filtroTipo) params.append('tipo', filtroTipo);
      const data = await api.get(`/tarjetas-regalo?${params}`);
      setTarjetas(data);
    } catch { toast.error('Error al cargar tarjetas.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadTarjetas(); }, [filtroMes, filtroAnio, filtroTipo]);

  const loadBens = async () => {
    try {
      const data = await api.get('/beneficiaries');
      setBens(data);
    } catch {}
  };

  useEffect(() => {
    if (showForm) { loadBens(); setTimeout(() => inputRef.current?.focus(), 100); }
  }, [showForm]);

  const bensFiltrados = bens.filter(b =>
    !busqueda || `${b.first_name} ${b.last_name} ${b.code}`.toLowerCase().includes(busqueda.toLowerCase())
  );

  const handleCrear = async (e) => {
    e.preventDefault();
    if (!benSeleccionado) { toast.error('Selecciona un beneficiario.'); return; }
    if (!form.monto) { toast.error('Ingresa el monto.'); return; }
    setSaving(true);
    try {
      await api.post('/tarjetas-regalo', {
        beneficiario_id: benSeleccionado.id,
        tipo: form.tipo,
        monto: parseFloat(form.monto),
        dia_presentacion: form.dia_presentacion ? parseInt(form.dia_presentacion) : null,
        mes: parseInt(form.mes),
        anio: parseInt(form.anio),
      });
      toast.success('Tarjeta registrada.');
      setShowForm(false);
      setBen(null);
      setBusqueda('');
      setForm({ tipo: 'regular', monto: '', dia_presentacion: '', mes: hoy.getMonth() + 1, anio: filtroAnio });
      loadTarjetas();
    } catch (err) {
      toast.error(err?.message || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const handleEliminar = async (id) => {
    const ok = await confirm('¿Eliminar tarjeta?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try {
      await api.delete(`/tarjetas-regalo/${id}`);
      toast.success('Tarjeta eliminada.');
      loadTarjetas();
    } catch { toast.error('Error al eliminar.'); }
  };

  const imprimirTarjeta = (t) => {
    const tipoInfo = TIPO_LABEL[t.tipo] || {};
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Tarjeta de Regalo — ${t.ben_nombre}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; background: #f1f5f9; }
        .tarjeta { width: 340px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.15); background: white; }
        .header { background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); color: white; padding: 20px; text-align: center; }
        .header .icon { font-size: 36px; margin-bottom: 6px; }
        .header h2 { font-size: 18px; font-weight: 900; letter-spacing: 2px; margin-bottom: 2px; }
        .header .sub { font-size: 11px; opacity: 0.8; }
        .body { padding: 20px; }
        .tipo-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: bold; margin-bottom: 12px;
          ${t.tipo === 'regular' ? 'background:#dbeafe;color:#1d4ed8;' : 'background:#ede9fe;color:#7c3aed;'} }
        .nombre { font-size: 18px; font-weight: 800; color: #1e3a5f; margin-bottom: 4px; }
        .codigo { font-size: 12px; color: #64748b; margin-bottom: 16px; }
        .monto-box { border: 2px dashed #2563eb; border-radius: 10px; padding: 12px; text-align: center; margin-bottom: 14px; }
        .monto-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
        .monto { font-size: 32px; font-weight: 900; color: #1e3a5f; }
        .periodo { font-size: 12px; color: #64748b; margin-bottom: 8px; }
        .dia { font-size: 12px; color: #64748b; }
        .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 10px 20px; font-size: 10px; color: #94a3b8; text-align: center; }
        @media print { body { background: white; } button { display: none; } }
      </style>
    </head><body>
      <div>
        <button onclick="window.print()" style="display:block;margin:0 auto 16px;padding:8px 20px;background:#1e3a5f;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold">
          🖨️ Imprimir tarjeta
        </button>
        <div class="tarjeta">
          <div class="header">
            <div class="icon">${tipoInfo.icon || '🎁'}</div>
            <h2>CDI "SUEÑO DE AMOR"</h2>
            <div class="sub">Centro de Desarrollo Integral ES-0030</div>
          </div>
          <div class="body">
            <div class="tipo-badge">TARJETA DE REGALO ${tipoInfo.label?.toUpperCase() || t.tipo.toUpperCase()}</div>
            <div class="nombre">${t.ben_nombre}</div>
            <div class="codigo">Código: ${t.ben_code}</div>
            <div class="monto-box">
              <div class="monto-label">Monto</div>
              <div class="monto">$${Number(t.monto).toFixed(2)}</div>
            </div>
            <div class="periodo">Período: ${MESES[t.mes - 1]} ${t.anio}</div>
            ${t.dia_presentacion ? `<div class="dia">Presentar el día: <strong>${t.dia_presentacion}</strong></div>` : ''}
          </div>
          <div class="footer">
            Generado por: ${t.generado_por_nombre || user?.name || 'Sistema'} · ${new Date().toLocaleDateString('es-SV')}
          </div>
        </div>
      </div>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  const imprimirTodas = () => {
    if (tarjetas.length === 0) { toast('No hay tarjetas para imprimir.'); return; }
    const w = window.open('', '_blank');
    // 1 tarjeta por hoja — cada .pagina tiene page-break-after:always
    const cards = tarjetas.map(t => {
      const tipoInfo = TIPO_LABEL[t.tipo] || {};
      return `
        <div class="pagina">
          <div class="tarjeta">
            <div class="header">
              <div class="icon">${tipoInfo.icon || '🎁'}</div>
              <h2>CDI "SUEÑO DE AMOR"</h2>
              <div class="sub">Centro de Desarrollo Integral ES-0030</div>
            </div>
            <div class="body">
              <div class="tipo-badge">TARJETA DE REGALO ${tipoInfo.label?.toUpperCase() || t.tipo.toUpperCase()}</div>
              <div class="nombre">${t.ben_nombre}</div>
              <div class="codigo">Código: ${t.ben_code}</div>
              <div class="monto-box">
                <div class="monto-label">Monto</div>
                <div class="monto">$${Number(t.monto).toFixed(2)}</div>
              </div>
              <div class="periodo">Período: ${MESES[t.mes - 1]} ${t.anio}</div>
              ${t.dia_presentacion ? `<div class="dia">Válido únicamente para: <strong>${t.dia_presentacion}</strong></div>` : ''}
            </div>
            <div class="footer">
              Generado por: ${t.generado_por_nombre || 'Sistema'} &nbsp;·&nbsp; ${new Date().toLocaleDateString('es-SV')}
            </div>
          </div>
        </div>`;
    }).join('');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Tarjetas ${MESES[filtroMes-1]} ${filtroAnio}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: Arial, sans-serif; background: #f1f5f9; }
        /* 1 tarjeta por hoja */
        .pagina {
          display: flex; justify-content: center; align-items: center;
          min-height: 100vh; padding: 32px;
          page-break-after: always; break-after: page;
        }
        .pagina:last-child { page-break-after: auto; break-after: auto; }
        .tarjeta { width: 340px; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.15); background: white; }
        .header { background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); color: white; padding: 20px; text-align: center; }
        .header .icon { font-size: 36px; margin-bottom: 6px; }
        .header h2 { font-size: 18px; font-weight: 900; letter-spacing: 2px; margin-bottom: 2px; }
        .header .sub { font-size: 11px; opacity: 0.8; }
        .body { padding: 20px; }
        .tipo-badge { display: inline-block; padding: 3px 10px; border-radius: 20px; font-size: 11px; font-weight: bold; margin-bottom: 12px; background: #dbeafe; color: #1d4ed8; }
        .nombre { font-size: 18px; font-weight: 800; color: #1e3a5f; margin-bottom: 4px; }
        .codigo { font-size: 12px; color: #64748b; margin-bottom: 16px; }
        .monto-box { border: 2px dashed #2563eb; border-radius: 10px; padding: 12px; text-align: center; margin-bottom: 14px; }
        .monto-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1px; }
        .monto { font-size: 32px; font-weight: 900; color: #1e3a5f; }
        .periodo { font-size: 12px; color: #64748b; margin-bottom: 8px; }
        .dia { font-size: 12px; color: #64748b; }
        .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 10px 20px; font-size: 10px; color: #94a3b8; text-align: center; }
        @media print {
          body { background: white; }
          button { display: none; }
          .pagina { min-height: 100vh; }
        }
      </style>
    </head><body>
      <div style="text-align:center;padding:16px;background:#f1f5f9;">
        <button onclick="window.print()" style="padding:8px 20px;background:#1e3a5f;color:white;border:none;border-radius:8px;cursor:pointer;font-weight:bold">
          🖨️ Imprimir todas (${tarjetas.length})
        </button>
      </div>
      ${cards}
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 500);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Gift className="h-6 w-6 text-primary-600" /> Tarjetas de Regalo
          </h1>
          <p className="text-slate-500 text-sm">{tarjetas.length} tarjeta(s) este período</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={imprimirTodas} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" /> Imprimir todas
          </button>
          {canCreate && (
            <button onClick={() => setShowForm(s => !s)} className="btn-primary flex items-center gap-2 text-sm">
              <Plus className="h-4 w-4" /> Nueva tarjeta
            </button>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="card p-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="label">Mes</label>
          <select value={filtroMes} onChange={e => setFiltroMes(parseInt(e.target.value))} className="input w-36">
            {MESES.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Año</label>
          <select value={filtroAnio} onChange={e => setFiltroAnio(parseInt(e.target.value))} className="input w-28">
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Tipo</label>
          <select value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)} className="input w-40">
            <option value="">Todos</option>
            <option value="regular">Regular</option>
            <option value="extraordinario">Extraordinario</option>
          </select>
        </div>
      </div>

      {/* Formulario nueva tarjeta */}
      {showForm && (
        <div className="card p-5 border-2 border-primary-200">
          <h2 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary-600" /> Registrar nueva tarjeta
          </h2>
          <form onSubmit={handleCrear} className="space-y-4">
            {/* Buscar beneficiario */}
            <div>
              <label className="label">Beneficiario *</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  ref={inputRef}
                  type="text"
                  value={busqueda}
                  onChange={e => { setBusqueda(e.target.value); setBen(null); }}
                  placeholder="Buscar por nombre o código…"
                  className="input pl-9 w-full"
                />
              </div>
              {benSeleccionado ? (
                <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
                  <Check className="h-4 w-4 text-green-500" />
                  <span className="text-sm font-medium text-green-700">{benSeleccionado.first_name} {benSeleccionado.last_name} ({benSeleccionado.code})</span>
                  <button type="button" onClick={() => { setBen(null); setBusqueda(''); }} className="ml-auto text-slate-400 hover:text-slate-600 text-xs">cambiar</button>
                </div>
              ) : busqueda.length > 0 && (
                <div className="mt-1 border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto shadow-sm">
                  {bensFiltrados.length === 0
                    ? <p className="p-3 text-slate-400 text-sm">Sin resultados</p>
                    : bensFiltrados.slice(0, 15).map(b => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => { setBen(b); setBusqueda(''); }}
                        className="w-full text-left px-3 py-2 hover:bg-primary-50 text-sm border-b border-slate-100 last:border-0 transition-colors"
                      >
                        <span className="font-medium">{b.first_name} {b.last_name}</span>
                        <span className="text-slate-400 ml-2 text-xs">{b.code}</span>
                      </button>
                    ))
                  }
                </div>
              )}
            </div>

            {/* Campos */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">Tipo *</label>
                <select value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))} className="input">
                  <option value="regular">Regular</option>
                  <option value="extraordinario">Extraordinario</option>
                </select>
              </div>
              <div>
                <label className="label">Monto ($) *</label>
                <input
                  type="number" min="0.01" step="0.01"
                  value={form.monto}
                  onChange={e => setForm(f => ({ ...f, monto: e.target.value }))}
                  placeholder="0.00"
                  className="input"
                  required
                />
              </div>
              <div>
                <label className="label">Mes</label>
                <select value={form.mes} onChange={e => setForm(f => ({ ...f, mes: parseInt(e.target.value) }))} className="input">
                  {MESES.map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Año</label>
                <select value={form.anio} onChange={e => setForm(f => ({ ...f, anio: parseInt(e.target.value) }))} className="input">
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Día de presentación</label>
                <input
                  type="number" min="1" max="31"
                  value={form.dia_presentacion}
                  onChange={e => setForm(f => ({ ...f, dia_presentacion: e.target.value }))}
                  placeholder="Ej: 15"
                  className="input"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                {saving
                  ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Gift className="h-4 w-4" />}
                Registrar tarjeta
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {/* Lista de tarjetas */}
      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : tarjetas.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Gift className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No hay tarjetas registradas para este período.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tarjetas.map(t => {
            const tipoInfo = TIPO_LABEL[t.tipo] || { label: t.tipo, color: 'bg-slate-100 text-slate-600', icon: '🎁' };
            return (
              <div key={t.id} className="card p-0 overflow-hidden hover:shadow-lg transition-shadow">
                {/* Mini-header de tarjeta */}
                <div className="bg-gradient-to-br from-primary-700 to-blue-600 p-4 text-white text-center">
                  <div className="text-2xl mb-1">{tipoInfo.icon}</div>
                  <div className="text-xs font-bold tracking-widest opacity-80">CDI "SUEÑO DE AMOR"</div>
                </div>
                <div className="p-4">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide ${tipoInfo.color}`}>
                    {tipoInfo.label}
                  </span>
                  <h3 className="font-bold text-slate-800 mt-2 text-base leading-tight">{t.ben_nombre}</h3>
                  <p className="text-slate-400 text-xs mb-3">Cód: {t.ben_code}</p>

                  <div className="border-2 border-dashed border-blue-300 rounded-xl py-3 text-center mb-3">
                    <p className="text-[10px] text-slate-400 uppercase tracking-widest">Monto</p>
                    <p className="text-3xl font-black text-primary-700">${Number(t.monto).toFixed(2)}</p>
                  </div>

                  <p className="text-xs text-slate-500">{MESES[t.mes - 1]} {t.anio}</p>
                  {t.dia_presentacion && (
                    <p className="text-xs text-slate-500">Presentar día: <strong>{t.dia_presentacion}</strong></p>
                  )}
                  {t.generado_por_nombre && (
                    <p className="text-[10px] text-slate-400 mt-1">Por: {t.generado_por_nombre}</p>
                  )}

                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => imprimirTarjeta(t)}
                      className="flex-1 btn-secondary flex items-center justify-center gap-1 text-xs py-1.5"
                    >
                      <Printer className="h-3.5 w-3.5" /> Imprimir
                    </button>
                    {canDelete && (
                      <button
                        onClick={() => handleEliminar(t.id)}
                        className="btn-secondary text-red-400 hover:text-red-600 hover:bg-red-50 px-2 py-1.5"
                        title="Eliminar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}

// helper inline
function Check({ className }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>;
}
