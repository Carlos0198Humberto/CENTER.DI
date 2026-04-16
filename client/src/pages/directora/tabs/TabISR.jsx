import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import { useConfirm } from '../../../hooks/useConfirm';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { useAuth } from '../../../context/AuthContext';
import Spinner from '../../../components/ui/Spinner';
import toast from 'react-hot-toast';
import {
  Plus, Trash2, Edit2, X, Check, Download,
  ChevronLeft, ChevronRight, Calculator,
} from 'lucide-react';

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const emptyForm = {
  nombre: '',
  dui: '',
  telefono: '',
  numero_cheque: '',
  fecha: new Date().toISOString().slice(0, 10),
  monto_base: '',
  detalle: '',
  entrego_factura: 'NO',
  cdi: 'CDI ES 0030',
};

export default function TabISR() {
  const { confirm, dialogProps } = useConfirm();
  const { user } = useAuth();
  const hoy = new Date();
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [exportando, setExportando] = useState(false);

  // Cálculos en tiempo real
  const montoBase = parseFloat(form.monto_base) || 0;
  const isrCalc  = parseFloat((montoBase * 0.10).toFixed(2));
  const liquidoCalc = parseFloat((montoBase - isrCalc).toFixed(2));

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/isr', { mes, anio });
      setLista(data);
    } catch { toast.error('Error al cargar registros ISR.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [mes, anio]);

  const prevMes = () => { if (mes===1){setMes(12);setAnio(a=>a-1);}else setMes(m=>m-1); };
  const nextMes = () => { if (mes===12){setMes(1);setAnio(a=>a+1);}else setMes(m=>m+1); };

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, fecha: new Date().toISOString().slice(0, 10) });
    setShowForm(true);
  };

  const openEdit = (r) => {
    setEditing(r.id);
    setForm({ nombre: r.nombre, dui: r.dui||'', telefono: r.telefono||'', numero_cheque: r.numero_cheque||'',
      fecha: r.fecha||new Date().toISOString().slice(0,10), monto_base: r.monto_base||'',
      detalle: r.detalle||'', entrego_factura: r.entrego_factura||'NO', cdi: r.cdi||'CDI ES 0030' });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.monto_base || parseFloat(form.monto_base) <= 0) {
      toast.error('El monto base debe ser mayor a 0.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, mes, anio };
      let resp;
      if (editing) { resp = await api.put(`/isr/${editing}`, payload); toast.success('Registro actualizado.'); }
      else { resp = await api.post('/isr', payload); toast.success('Registro guardado.'); }
      setShowForm(false); setEditing(null); load();
    } catch (err) { toast.error(err?.response?.data?.error || 'Error al guardar.'); }
    finally { setSaving(false); }
  };

  const eliminar = async (id) => {
    const ok = await confirm('¿Eliminar registro ISR?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/isr/${id}`); toast.success('Eliminado.'); load(); }
    catch { toast.error('Error al eliminar.'); }
  };

  const exportarExcel = async () => {
    setExportando(true);
    try {
      const url = `http://localhost:3000/api/isr/excel?mes=${mes}&anio=${anio}`;
      const token = localStorage.getItem('cdi_token');
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Error al generar Excel');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ISR_${MESES[mes]}_${anio}.xlsx`;
      a.click();
      toast.success('Excel descargado.');
    } catch { toast.error('Error al exportar Excel.'); }
    finally { setExportando(false); }
  };

  // Totales
  const totalBase    = lista.reduce((s, r) => s + (r.monto_base||0), 0);
  const totalISR     = lista.reduce((s, r) => s + (r.isr||0), 0);
  const totalLiquido = lista.reduce((s, r) => s + (r.liquido||0), 0);

  const fmt = (v) => `$${parseFloat(v||0).toFixed(2)}`;

  return (
    <div className="space-y-4">
      {/* Controles superiores */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Navegación mes */}
        <div className="flex items-center gap-2">
          <button onClick={prevMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors"><ChevronLeft className="h-5 w-5"/></button>
          <span className="text-lg font-bold text-slate-800 w-44 text-center">{MESES[mes]} {anio}</span>
          <button onClick={nextMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors"><ChevronRight className="h-5 w-5"/></button>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportarExcel} disabled={exportando||lista.length===0}
            className="btn-secondary flex items-center gap-2 text-sm disabled:opacity-50">
            <Download className="h-4 w-4"/>
            {exportando ? 'Generando...' : 'Exportar Excel'}
          </button>
          <button onClick={openNew} className="btn-primary flex items-center gap-2 text-sm">
            <Plus className="h-4 w-4"/> Agregar persona
          </button>
        </div>
      </div>

      {/* Resumen totales */}
      {lista.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Monto Base', val: fmt(totalBase), color: 'text-slate-700', bg: 'bg-slate-50' },
            { label: 'Total ISR (10%)', val: fmt(totalISR), color: 'text-red-600', bg: 'bg-red-50' },
            { label: 'Total Líquido', val: fmt(totalLiquido), color: 'text-green-700', bg: 'bg-green-50' },
          ].map(x => (
            <div key={x.label} className={`${x.bg} rounded-xl p-3 text-center`}>
              <p className="text-xs text-slate-400 uppercase font-semibold">{x.label}</p>
              <p className={`text-xl font-black ${x.color}`}>{x.val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Formulario */}
      {showForm && (
        <div className="card border-2 border-emerald-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-emerald-700 flex items-center gap-2">
              <Calculator className="h-4 w-4"/> {editing ? 'Editar registro' : 'Nuevo registro ISR'}
              <span className="text-xs font-normal text-slate-400">— {MESES[mes]} {anio}</span>
            </h4>
            <button onClick={() => {setShowForm(false);setEditing(null);}} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4"/></button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className="label">Apellido y Nombre *</label>
                <input name="nombre" value={form.nombre} onChange={handle} className="input" placeholder="APELLIDO NOMBRE" required/></div>
              <div><label className="label">DUI</label>
                <input name="dui" value={form.dui} onChange={handle} className="input" placeholder="00000000-0"/></div>
              <div><label className="label">Teléfono</label>
                <input name="telefono" value={form.telefono} onChange={handle} className="input" placeholder="7000-0000"/></div>
              <div><label className="label">N° Cheque</label>
                <input name="numero_cheque" value={form.numero_cheque} onChange={handle} className="input" placeholder="9822123"/></div>
              <div><label className="label">Fecha del cheque</label>
                <input name="fecha" type="date" value={form.fecha} onChange={handle} className="input"/></div>
              <div><label className="label">¿Entregó factura?</label>
                <select name="entrego_factura" value={form.entrego_factura} onChange={handle} className="input">
                  <option value="SI">SÍ</option><option value="NO">NO</option>
                </select></div>
            </div>

            {/* Monto + Cálculo */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="label">Monto Base ($) *</label>
                  <input name="monto_base" type="number" step="0.01" min="0.01" value={form.monto_base}
                    onChange={handle} className="input text-lg font-bold" placeholder="0.00" required/>
                </div>
                <div>
                  <label className="label">ISR 10% (calculado)</label>
                  <div className="input bg-white font-bold text-red-600 text-lg flex items-center">{montoBase>0?fmt(isrCalc):'—'}</div>
                </div>
                <div>
                  <label className="label">Líquido a pagar (calculado)</label>
                  <div className="input bg-white font-bold text-green-700 text-lg flex items-center">{montoBase>0?fmt(liquidoCalc):'—'}</div>
                </div>
              </div>
              {montoBase > 0 && (
                <p className="text-xs text-emerald-600 font-medium">
                  Por cheque de <strong>{fmt(liquidoCalc)}</strong> — se retiene <strong>{fmt(isrCalc)}</strong> de ISR (10%)
                </p>
              )}
            </div>

            <div><label className="label">Detalle del servicio</label>
              <textarea name="detalle" value={form.detalle} onChange={handle} rows={2}
                className="input resize-none" placeholder="Ej: SERVICIO PROFESIONALES PARA PREPARACIÓN DE REFRIGERIOS..."/></div>

            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">CDI</label>
                <input name="cdi" value={form.cdi} onChange={handle} className="input"/></div>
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

      {/* Tabla de registros */}
      {loading ? <div className="flex justify-center py-16"><Spinner/></div>
        : lista.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <Calculator className="h-12 w-12 mx-auto mb-3 opacity-30"/>
            <p>No hay registros ISR para {MESES[mes]} {anio}.</p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="px-3 py-2.5 text-left font-semibold">N°</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Fecha</th>
                    <th className="px-3 py-2.5 text-left font-semibold">#Cheque</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Apellido y Nombre</th>
                    <th className="px-3 py-2.5 text-left font-semibold">DUI</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Monto Base</th>
                    <th className="px-3 py-2.5 text-right font-semibold">ISR</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Líquido</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Factura</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lista.map((r, i) => (
                    <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3 py-2.5 font-bold text-slate-400">{i+1}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.fecha?new Date(r.fecha+'T12:00:00').toLocaleDateString('es-SV'):''}</td>
                      <td className="px-3 py-2.5 text-slate-600">{r.numero_cheque||'—'}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{r.nombre}</td>
                      <td className="px-3 py-2.5 text-slate-500 text-xs">{r.dui||'—'}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-700">{fmt(r.monto_base)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-red-600">{fmt(r.isr)}</td>
                      <td className="px-3 py-2.5 text-right font-bold text-green-700">{fmt(r.liquido)}</td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${r.entrego_factura==='SI'?'bg-green-100 text-green-700':'bg-red-100 text-red-600'}`}>
                          {r.entrego_factura||'NO'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => openEdit(r)} className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-primary-600 transition-colors"><Edit2 className="h-3.5 w-3.5"/></button>
                          <button onClick={() => eliminar(r.id)} className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"><Trash2 className="h-3.5 w-3.5"/></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {/* Fila de totales */}
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={5} className="px-3 py-2.5 text-right text-slate-600 text-xs uppercase">Totales</td>
                    <td className="px-3 py-2.5 text-right text-slate-700">{fmt(totalBase)}</td>
                    <td className="px-3 py-2.5 text-right text-red-600">{fmt(totalISR)}</td>
                    <td className="px-3 py-2.5 text-right text-green-700">{fmt(totalLiquido)}</td>
                    <td colSpan={2}/>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
