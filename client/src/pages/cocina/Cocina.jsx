/**
 * Módulo Cocina — Gestión para Rosa Estela Pacheco Montano
 * Secciones:
 *   1. Pedido de Insumos  — armar lista cada ~15 días y enviar a Directora
 *   2. Historial de Pedidos — ver y reimprimir pedidos anteriores
 *   3. Menú Semanal — registrar y imprimir el menú de la semana
 *   4. Galería de Entregas — fotos de cada compra recibida
 *
 * Visible para: cocinera, superadmin, directora, patrocinio
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  ChefHat, ShoppingCart, ClipboardList, Camera, Calendar,
  Plus, Trash2, Printer, Save, X, RefreshCw, CheckCircle2,
  Package, Search, ChevronDown, ChevronUp, Eye, Upload,
  Send, BookOpen, Image, Filter,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const DIAS_SEMANA = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const TIEMPOS    = ['Desayuno','Almuerzo','Merienda'];

// Colores por categoría de insumo
const CAT_COLORS = {
  'Granos básicos':   'bg-amber-100 text-amber-800 border-amber-300',
  'Aceites y grasas': 'bg-yellow-100 text-yellow-800 border-yellow-300',
  'Condimentos':      'bg-orange-100 text-orange-800 border-orange-300',
  'Bebidas':          'bg-cyan-100 text-cyan-800 border-cyan-300',
  'Lácteos y huevos': 'bg-blue-100 text-blue-800 border-blue-300',
  'Verduras':         'bg-green-100 text-green-800 border-green-300',
  'Frutas':           'bg-pink-100 text-pink-800 border-pink-300',
  'Carnes':           'bg-red-100 text-red-800 border-red-300',
  'Pan y tortillas':  'bg-stone-100 text-stone-800 border-stone-300',
  'Limpieza':         'bg-purple-100 text-purple-800 border-purple-300',
  'Otros':            'bg-slate-100 text-slate-700 border-slate-300',
};
function getCatColor(cat) {
  return CAT_COLORS[cat] || 'bg-slate-100 text-slate-700 border-slate-300';
}

// Agrupar array por un campo
function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    (acc[item[key]] = acc[item[key]] || []).push(item);
    return acc;
  }, {});
}

// Obtener lunes de una semana desde una fecha
function getLunes(dateStr) {
  const d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const lunes = new Date(d.setDate(diff));
  return lunes.toISOString().split('T')[0];
}
function getSabado(lunesStr) {
  const d = new Date(lunesStr + 'T00:00:00');
  d.setDate(d.getDate() + 5);
  return d.toISOString().split('T')[0];
}
function formatDate(str) {
  if (!str) return '—';
  const [y, m, day] = str.split('-');
  return `${day}/${m}/${y}`;
}

// ═══════════════════════════════════════════════════════════════════════
// SECCIÓN 1: PEDIDO DE INSUMOS
// ═══════════════════════════════════════════════════════════════════════
function PedidoInsumos({ refreshTrigger }) {
  const [insumos, setInsumos] = useState([]);
  const [pedido, setPedido] = useState([]); // { insumo, cantidad, observacion }
  const [searchCat, setSearchCat] = useState('');
  const [searchNombre, setSearchNombre] = useState('');
  const [fechaCompra, setFechaCompra] = useState('');
  const [periodo, setPeriodo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [saving, setSaving] = useState(false);
  const [catOpen, setCatOpen] = useState({});
  const [nuevoInsumoModal, setNuevoInsumoModal] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoCat, setNuevoCat] = useState('Otros');
  const [nuevoUnidad, setNuevoUnidad] = useState('libras');
  const [addingInsumo, setAddingInsumo] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    api.get('/cocina/insumos').then(data => {
      setInsumos(data.filter(i => i.activo !== 0));
      // Abrir todas las categorías por defecto
      const cats = [...new Set(data.map(i => i.categoria))];
      const open = {};
      cats.forEach(c => { open[c] = true; });
      setCatOpen(open);
    }).catch(() => {});
  }, [refreshTrigger]);

  const categorias = [...new Set(insumos.map(i => i.categoria))].sort();

  const filteredInsumos = insumos.filter(i => {
    if (searchNombre && !i.nombre.toLowerCase().includes(searchNombre.toLowerCase())) return false;
    if (searchCat && i.categoria !== searchCat) return false;
    return true;
  });

  const grouped = groupBy(filteredInsumos, 'categoria');

  // Cambiar cantidad de un insumo en el pedido
  const setCantidad = (insumo, valor) => {
    const qty = parseFloat(valor) || 0;
    setPedido(prev => {
      const exists = prev.find(p => p.insumo.id === insumo.id);
      if (qty <= 0) return prev.filter(p => p.insumo.id !== insumo.id);
      if (exists) return prev.map(p => p.insumo.id === insumo.id ? { ...p, cantidad: qty } : p);
      return [...prev, { insumo, cantidad: qty, observacion: '' }];
    });
  };
  const setObs = (insumoId, obs) => {
    setPedido(prev => prev.map(p => p.insumo.id === insumoId ? { ...p, observacion: obs } : p));
  };
  const getCantidad = (insumoId) => pedido.find(p => p.insumo.id === insumoId)?.cantidad || '';

  const handleEnviar = async () => {
    if (pedido.length === 0) { toast.error('Agrega al menos un insumo al pedido'); return; }
    setSaving(true);
    try {
      const items = pedido.map(p => ({
        insumo_id: p.insumo.id,
        nombre: p.insumo.nombre,
        categoria: p.insumo.categoria,
        unidad: p.insumo.unidad,
        cantidad: p.cantidad,
        observacion: p.observacion,
      }));
      await api.post('/cocina/pedidos', {
        titulo: titulo || `Pedido ${periodo || new Date().toLocaleDateString('es-SV')}`,
        fecha_compra: fechaCompra,
        periodo,
        estado: 'enviado',
        items,
      });
      toast.success('¡Pedido enviado a Directora!');
      setPedido([]);
      setFechaCompra('');
      setPeriodo('');
      setTitulo('');
    } catch { toast.error('Error al enviar el pedido'); }
    finally { setSaving(false); }
  };

  const handleGuardarBorrador = async () => {
    if (pedido.length === 0) { toast.error('Agrega al menos un insumo'); return; }
    setSaving(true);
    try {
      const items = pedido.map(p => ({
        insumo_id: p.insumo.id,
        nombre: p.insumo.nombre,
        categoria: p.insumo.categoria,
        unidad: p.insumo.unidad,
        cantidad: p.cantidad,
        observacion: p.observacion,
      }));
      await api.post('/cocina/pedidos', {
        titulo: titulo || `Borrador ${new Date().toLocaleDateString('es-SV')}`,
        fecha_compra: fechaCompra,
        periodo,
        estado: 'borrador',
        items,
      });
      toast.success('Borrador guardado');
      setPedido([]);
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(false); }
  };

  const agregarNuevoInsumo = async () => {
    const nombre = nuevoNombre.trim();
    if (!nombre) { toast.error('Escribe el nombre del insumo'); return; }
    if (addingInsumo) return; // evitar doble clic
    setAddingInsumo(true);
    try {
      const token = localStorage.getItem('cdi_token');
      // 1. POST directo con fetch para evitar cualquier problema con el wrapper
      const res = await fetch('/api/cocina/insumos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ nombre, categoria: nuevoCat, unidad: nuevoUnidad }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Error ${res.status}`);
      }
      // 2. Recargar catálogo completo
      const listRes = await fetch('/api/cocina/insumos', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await listRes.json();
      const activos = Array.isArray(data) ? data.filter(i => i.activo !== 0) : [];
      setInsumos(activos);
      // 3. Abrir la categoría recién usada
      setCatOpen(prev => ({ ...prev, [nuevoCat]: true }));
      // 4. Limpiar filtros para que el nuevo ítem sea visible
      setSearchNombre('');
      setSearchCat('');
      toast.success(`✅ "${nombre}" agregado al catálogo`);
      setNuevoNombre('');
      setNuevoInsumoModal(false);
    } catch (e) {
      console.error('Error agregando insumo:', e);
      toast.error(`Error: ${e.message || 'No se pudo agregar. Intenta de nuevo.'}`);
    } finally {
      setAddingInsumo(false);
    }
  };

  const imprimirPedido = () => {
    if (pedido.length === 0) { toast.error('No hay ítems en el pedido'); return; }
    const bycat = groupBy(pedido.map(p => ({ ...p.insumo, cantidad: p.cantidad, observacion: p.observacion, cat: p.insumo.categoria })), 'cat');
    const win = window.open('', '_blank', 'width=800,height=700');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
      <title>Pedido de Insumos — CDI</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;padding:28px;color:#1e293b;font-size:13px}
        .header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #7c3aed;padding-bottom:14px;margin-bottom:18px}
        .logo{width:54px;height:54px;background:#7c3aed;border-radius:10px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:12px;flex-shrink:0}
        h1{font-size:18px;font-weight:900;color:#7c3aed}
        .meta{display:flex;gap:24px;margin-bottom:16px;font-size:12px;color:#64748b}
        .meta span b{color:#1e293b}
        .cat-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#7c3aed;padding:6px 0 4px;border-bottom:1px solid #e2e8f0;margin:12px 0 6px}
        table{width:100%;border-collapse:collapse;margin-bottom:8px}
        th{background:#f1f5f9;text-align:left;padding:6px 8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#475569}
        td{padding:5px 8px;border-bottom:1px solid #f1f5f9;vertical-align:top}
        tr:last-child td{border-bottom:none}
        .qty{font-weight:700;color:#7c3aed}
        .obs{font-size:11px;color:#94a3b8;font-style:italic}
        .footer{margin-top:24px;display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:10px}
        .firma{margin-top:40px;display:grid;grid-template-columns:1fr 1fr;gap:24px}
        .firma-box{border-top:1px solid #334155;padding-top:6px;text-align:center;font-size:11px;color:#475569}
        @media print{body{padding:18px}}
      </style></head><body>
      <div class="header">
        <div class="logo">CDI</div>
        <div>
          <div style="font-size:10px;color:#7c3aed;font-weight:700;letter-spacing:1px;text-transform:uppercase">Centro de Desarrollo Integral · Sueño de Amor · IEAPES</div>
          <h1>Pedido de Insumos — Cocina</h1>
        </div>
      </div>
      <div class="meta">
        ${titulo ? `<span><b>Título:</b> ${titulo}</span>` : ''}
        ${periodo ? `<span><b>Período:</b> ${periodo}</span>` : ''}
        ${fechaCompra ? `<span><b>Fecha de compra:</b> ${formatDate(fechaCompra)}</span>` : ''}
        <span><b>Generado:</b> ${new Date().toLocaleDateString('es-SV', {day:'2-digit',month:'long',year:'numeric'})}</span>
      </div>
      ${Object.entries(bycat).map(([cat, items]) => `
        <div class="cat-title">${cat}</div>
        <table>
          <thead><tr><th>Artículo</th><th>Cantidad</th><th>Unidad</th><th>Observaciones</th></tr></thead>
          <tbody>
            ${items.map(it => `
              <tr>
                <td>${it.nombre}</td>
                <td class="qty">${it.cantidad}</td>
                <td>${it.unidad}</td>
                <td class="obs">${it.observacion || ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>`).join('')}
      <div class="firma">
        <div class="firma-box">Elaborado por: Cocinera<br/><b>Rosa Estela Pacheco Montano</b></div>
        <div class="firma-box">Aprobado por: Directora<br/>&nbsp;</div>
      </div>
      <div class="footer">
        <span>CENTER.DI · CDI Sueño de Amor · Total ítems: ${pedido.length}</span>
        <span>Impreso: ${new Date().toLocaleDateString('es-SV')}</span>
      </div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      {/* Header con resumen del pedido */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl p-4 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-lg flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" /> Armar Pedido de Insumos
            </h2>
            <p className="text-white/80 text-sm">Selecciona ítems y cantidades del catálogo</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-extrabold">{pedido.length}</div>
            <div className="text-white/70 text-xs">ítems en pedido</div>
          </div>
        </div>
      </div>

      {/* Datos del pedido */}
      <div className="card grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
        <div>
          <label className="label">Título del pedido</label>
          <input className="input" placeholder="Ej: Insumos quincenal mayo" value={titulo}
            onChange={e => setTitulo(e.target.value)} />
        </div>
        <div>
          <label className="label">Período</label>
          <input className="input" placeholder="Ej: 1ra quincena mayo 2027" value={periodo}
            onChange={e => setPeriodo(e.target.value)} />
        </div>
        <div>
          <label className="label">Fecha de compra</label>
          <input type="date" className="input" value={fechaCompra}
            onChange={e => setFechaCompra(e.target.value)} />
        </div>
      </div>

      {/* Barra de búsqueda y filtro */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input className="input pl-9" placeholder="Buscar insumo..."
            value={searchNombre} onChange={e => setSearchNombre(e.target.value)} />
        </div>
        <select className="input w-auto" value={searchCat} onChange={e => setSearchCat(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={() => setNuevoInsumoModal(true)}
          className="btn-secondary flex items-center gap-1.5 text-sm whitespace-nowrap">
          <Plus className="h-4 w-4" /> Nuevo insumo
        </button>
      </div>

      {/* Catálogo agrupado por categoría */}
      <div className="space-y-2">
        {Object.entries(grouped).sort().map(([cat, items]) => (
          <div key={cat} className="card p-0 overflow-hidden">
            <button
              onClick={() => setCatOpen(prev => ({ ...prev, [cat]: !prev[cat] }))}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${getCatColor(cat)}`}>{cat}</span>
                <span className="text-xs text-slate-500">{items.length} ítems</span>
                <span className="text-xs font-bold text-primary-700">
                  {items.filter(i => getCantidad(i.id) > 0).length > 0
                    ? `· ${items.filter(i => getCantidad(i.id) > 0).length} seleccionados`
                    : ''}
                </span>
              </div>
              {catOpen[cat] ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
            </button>

            {catOpen[cat] && (
              <div className="border-t border-slate-100">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-bold text-slate-500 uppercase">Artículo</th>
                      <th className="px-4 py-2 text-left text-xs font-bold text-slate-500 uppercase">Unidad</th>
                      <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase w-28">Cantidad</th>
                      <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Observación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {items.map(i => {
                      const qty = getCantidad(i.id);
                      const enPedido = !!qty;
                      return (
                        <tr key={i.id} className={enPedido ? 'bg-amber-50' : 'hover:bg-slate-50'}>
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-2">
                              {enPedido && <CheckCircle2 className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />}
                              <span className={`font-medium ${enPedido ? 'text-amber-800' : 'text-slate-700'}`}>{i.nombre}</span>
                            </div>
                          </td>
                          <td className="px-4 py-2 text-slate-500 text-xs">{i.unidad}</td>
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              className={`w-24 rounded-lg border px-2 py-1 text-sm text-center font-bold focus:outline-none focus:ring-2 transition-all ${
                                enPedido
                                  ? 'border-amber-400 bg-amber-50 text-amber-800 focus:ring-amber-300'
                                  : 'border-slate-200 bg-white text-slate-700 focus:ring-primary-300'
                              }`}
                              placeholder="0"
                              value={qty}
                              onChange={e => setCantidad(i, e.target.value)}
                            />
                          </td>
                          <td className="px-3 py-2">
                            {enPedido && (
                              <input className="input text-xs py-1" placeholder="Opcional..."
                                value={pedido.find(p => p.insumo.id === i.id)?.observacion || ''}
                                onChange={e => setObs(i.id, e.target.value)} />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Resumen del pedido */}
      {pedido.length > 0 && (
        <div className="card border-2 border-amber-300 bg-amber-50">
          <h3 className="font-bold text-amber-800 flex items-center gap-2 mb-3">
            <ClipboardList className="h-4 w-4" /> Resumen del pedido ({pedido.length} ítems)
          </h3>
          <div className="flex flex-wrap gap-1.5 mb-4">
            {pedido.map(p => (
              <span key={p.insumo.id} className="inline-flex items-center gap-1 bg-amber-100 border border-amber-300 text-amber-800 px-2 py-1 rounded-full text-xs font-bold">
                {p.insumo.nombre} — <b>{p.cantidad} {p.insumo.unidad}</b>
                <button onClick={() => setCantidad(p.insumo, 0)} className="ml-1 hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={imprimirPedido} className="btn-secondary flex items-center gap-2">
              <Printer className="h-4 w-4" /> Imprimir lista
            </button>
            <button onClick={handleGuardarBorrador} disabled={saving}
              className="btn-secondary flex items-center gap-2">
              <Save className="h-4 w-4" /> Guardar borrador
            </button>
            {/* Botón principal: Hacer Pedido */}
            <button
              onClick={handleEnviar}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-extrabold text-sm bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-md hover:from-orange-600 hover:to-amber-600 transition-all disabled:opacity-60"
            >
              {saving
                ? <RefreshCw className="h-4 w-4 animate-spin" />
                : <Send className="h-4 w-4" />}
              HACER PEDIDO — Enviar a Directora
            </button>
          </div>
        </div>
      )}

      {/* Modal: agregar nuevo insumo */}
      {nuevoInsumoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Plus className="h-5 w-5 text-amber-600" /> Agregar insumo al catálogo
            </h3>
            <div className="space-y-3">
              <div>
                <label className="label">Nombre del artículo *</label>
                <input className="input" autoFocus value={nuevoNombre}
                  onChange={e => setNuevoNombre(e.target.value)} placeholder="Ej: Loroco" />
              </div>
              <div>
                <label className="label">Categoría</label>
                <select className="input" value={nuevoCat} onChange={e => setNuevoCat(e.target.value)}>
                  {Object.keys(CAT_COLORS).map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Unidad de medida</label>
                <select className="input" value={nuevoUnidad} onChange={e => setNuevoUnidad(e.target.value)}>
                  {['libras','kilogramos','litros','unidades','bolsas','latas','botellas','cajas','rollos','barras','cilindros','paquetes','cabezas'].map(u =>
                    <option key={u} value={u}>{u}</option>
                  )}
                </select>
              </div>
            </div>
            <div className="flex gap-2 justify-end mt-5">
              <button type="button" onClick={() => setNuevoInsumoModal(false)} disabled={addingInsumo} className="btn-secondary">Cancelar</button>
              <button type="button" onClick={agregarNuevoInsumo} disabled={addingInsumo}
                className="btn-primary flex items-center gap-2 min-w-[110px] justify-center">
                {addingInsumo
                  ? <><RefreshCw className="h-4 w-4 animate-spin" /> Guardando...</>
                  : <><Plus className="h-4 w-4" /> Agregar</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SECCIÓN 2: HISTORIAL DE PEDIDOS
// ═══════════════════════════════════════════════════════════════════════
function HistorialPedidos() {
  const { confirm: confirmDialog, dialogProps: historialDialogProps } = useConfirm();
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const { user } = useAuth();
  const canApprove = ['superadmin','directora','patrocinio'].includes(user?.role);

  const load = useCallback(() => {
    setLoading(true);
    api.get('/cocina/pedidos').then(setPedidos).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const loadDetalle = async (id) => {
    if (expanded === id) { setExpanded(null); setDetalle(null); return; }
    setExpanded(id);
    const d = await api.get(`/cocina/pedidos/${id}`);
    setDetalle(d);
  };

  const cambiarEstado = async (id, estado) => {
    await api.put(`/cocina/pedidos/${id}`, { estado });
    toast.success(`Pedido marcado como "${estado}"`);
    load();
  };

  const eliminarPedido = async (id) => {
    const ok = await confirmDialog('¿Eliminar pedido?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/cocina/pedidos/${id}`); toast.success('Pedido eliminado'); load(); }
    catch { toast.error('Error al eliminar'); }
  };

  const imprimirDetalle = (p, items) => {
    const bycat = groupBy(items, 'categoria');
    const win = window.open('', '_blank', 'width=800,height=700');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
      <title>Pedido #${p.id} — CDI</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;padding:28px;color:#1e293b;font-size:13px}
        .header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #7c3aed;padding-bottom:14px;margin-bottom:18px}
        .logo{width:54px;height:54px;background:#7c3aed;border-radius:10px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:12px;flex-shrink:0}
        h1{font-size:18px;font-weight:900;color:#7c3aed}
        .meta{display:flex;gap:24px;margin-bottom:16px;font-size:12px;color:#64748b;flex-wrap:wrap}
        .meta span b{color:#1e293b}
        .cat-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#7c3aed;padding:6px 0 4px;border-bottom:1px solid #e2e8f0;margin:12px 0 6px}
        table{width:100%;border-collapse:collapse}
        th{background:#f1f5f9;text-align:left;padding:6px 8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#475569}
        td{padding:5px 8px;border-bottom:1px solid #f1f5f9}
        .qty{font-weight:700;color:#7c3aed}
        .status{display:inline-block;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;text-transform:uppercase;background:#dcfce7;color:#166534}
        .firma{margin-top:40px;display:grid;grid-template-columns:1fr 1fr;gap:24px}
        .firma-box{border-top:1px solid #334155;padding-top:6px;text-align:center;font-size:11px;color:#475569}
        .footer{margin-top:24px;display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:10px}
        @media print{body{padding:18px}}
      </style></head><body>
      <div class="header">
        <div class="logo">CDI</div>
        <div>
          <div style="font-size:10px;color:#7c3aed;font-weight:700;letter-spacing:1px;text-transform:uppercase">Centro de Desarrollo Integral · Sueño de Amor · IEAPES</div>
          <h1>Pedido de Insumos #${p.id}</h1>
        </div>
      </div>
      <div class="meta">
        <span><b>Título:</b> ${p.titulo || '—'}</span>
        <span><b>Período:</b> ${p.periodo || '—'}</span>
        <span><b>Fecha pedido:</b> ${formatDate(p.fecha_pedido)}</span>
        ${p.fecha_compra ? `<span><b>Fecha compra:</b> ${formatDate(p.fecha_compra)}</span>` : ''}
        <span><b>Estado:</b> <span class="status">${p.estado}</span></span>
        <span><b>Solicitado por:</b> ${p.registrado_nombre || '—'}</span>
      </div>
      ${Object.entries(bycat).sort().map(([cat, items]) => `
        <div class="cat-title">${cat}</div>
        <table>
          <thead><tr><th>Artículo</th><th>Cantidad</th><th>Unidad</th><th>Observaciones</th></tr></thead>
          <tbody>${items.map(it => `
            <tr>
              <td>${it.nombre}</td>
              <td class="qty">${it.cantidad}</td>
              <td>${it.unidad || '—'}</td>
              <td style="font-size:11px;color:#64748b">${it.observacion || ''}</td>
            </tr>`).join('')}
          </tbody>
        </table>`).join('')}
      <div class="firma">
        <div class="firma-box">Solicitado por: Cocinera<br/><b>Rosa Estela Pacheco Montano</b></div>
        <div class="firma-box">Aprobado por: Directora<br/>&nbsp;</div>
      </div>
      <div class="footer">
        <span>CENTER.DI · CDI Sueño de Amor · Total ítems: ${items.length}</span>
        <span>Impreso: ${new Date().toLocaleDateString('es-SV')}</span>
      </div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  const estadoStyle = {
    borrador:  'bg-slate-100 text-slate-600',
    enviado:   'bg-blue-100 text-blue-700',
    aprobado:  'bg-emerald-100 text-emerald-700',
    comprado:  'bg-purple-100 text-purple-700',
  };

  if (loading) return <div className="flex justify-center py-16 text-slate-400 gap-2"><RefreshCw className="h-5 w-5 animate-spin"/>Cargando...</div>;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-slate-800">Historial de Pedidos</h2>
        <button onClick={load} className="btn-secondary text-xs flex items-center gap-1"><RefreshCw className="h-3.5 w-3.5"/>Actualizar</button>
      </div>
      {pedidos.length === 0 ? (
        <div className="text-center py-16 text-slate-400"><Package className="h-12 w-12 mx-auto mb-2 opacity-30"/><p>No hay pedidos aún</p></div>
      ) : (
        pedidos.map(p => (
          <div key={p.id} className="card p-0 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50" onClick={() => loadDetalle(p.id)}>
              <div className="flex items-center gap-3 min-w-0">
                <Package className="h-5 w-5 text-amber-600 flex-shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-800 truncate">{p.titulo || `Pedido #${p.id}`}</div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>{p.periodo || '—'}</span>
                    <span>·</span>
                    <span>Pedido: {formatDate(p.fecha_pedido)}</span>
                    {p.fecha_compra && <><span>·</span><span>Compra: {formatDate(p.fecha_compra)}</span></>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${estadoStyle[p.estado] || 'bg-slate-100 text-slate-600'}`}>
                  {p.estado}
                </span>
                {expanded === p.id ? <ChevronUp className="h-4 w-4 text-slate-400"/> : <ChevronDown className="h-4 w-4 text-slate-400"/>}
              </div>
            </div>

            {expanded === p.id && detalle && (
              <div className="border-t border-slate-100 p-4 space-y-3">
                {/* Ítems del pedido */}
                {detalle.items?.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50"><tr>
                        <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Artículo</th>
                        <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Categoría</th>
                        <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Cantidad</th>
                        <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Unidad</th>
                        <th className="px-3 py-2 text-left text-xs font-bold text-slate-500 uppercase">Obs.</th>
                      </tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {detalle.items.map(it => (
                          <tr key={it.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-medium text-slate-800">{it.nombre}</td>
                            <td className="px-3 py-2 text-xs"><span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${getCatColor(it.categoria)}`}>{it.categoria}</span></td>
                            <td className="px-3 py-2 font-bold text-amber-700">{it.cantidad}</td>
                            <td className="px-3 py-2 text-slate-500 text-xs">{it.unidad}</td>
                            <td className="px-3 py-2 text-xs text-slate-400 italic">{it.observacion || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-slate-400 text-sm">Sin ítems</p>}

                {/* Acciones */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  <button onClick={() => imprimirDetalle(p, detalle.items || [])}
                    className="btn-secondary text-xs flex items-center gap-1">
                    <Printer className="h-3.5 w-3.5"/> Imprimir
                  </button>
                  {canApprove && p.estado === 'enviado' && (
                    <button onClick={() => cambiarEstado(p.id, 'aprobado')}
                      className="btn-primary text-xs flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5"/> Aprobar
                    </button>
                  )}
                  {canApprove && p.estado === 'aprobado' && (
                    <button onClick={() => cambiarEstado(p.id, 'comprado')}
                      className="text-xs px-3 py-1.5 bg-purple-600 text-white rounded-lg font-bold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5"/> Marcar comprado
                    </button>
                  )}
                  {(canApprove || user?.role === 'cocinera') && (
                    <button onClick={() => eliminarPedido(p.id)}
                      className="text-xs px-3 py-1.5 bg-red-50 text-red-600 border border-red-200 rounded-lg font-bold flex items-center gap-1 hover:bg-red-100">
                      <Trash2 className="h-3.5 w-3.5"/> Eliminar
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))
      )}
      <ConfirmDialog {...historialDialogProps} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SECCIÓN 3: MENÚ SEMANAL
// ═══════════════════════════════════════════════════════════════════════
function MenuSemanal() {
  const hoy = new Date().toISOString().split('T')[0];
  const [semanaInicio, setSemanaInicio] = useState(getLunes(hoy));
  const [menu, setMenu] = useState({}); // { 'Lunes-Desayuno': 'texto', ... }
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [semanas, setSemanas] = useState([]);

  const semanaFin = getSabado(semanaInicio);

  const loadMenu = useCallback(async () => {
    setLoading(true);
    try {
      const entries = await api.get('/cocina/menu', { semana_inicio: semanaInicio });
      const m = {};
      entries.forEach(e => { m[`${e.dia}-${e.tiempo}`] = e.descripcion; });
      setMenu(m);
    } catch {}
    setLoading(false);
  }, [semanaInicio]);

  useEffect(() => { loadMenu(); }, [loadMenu]);

  useEffect(() => {
    api.get('/cocina/menu/semanas').then(setSemanas).catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const entradas = [];
      DIAS_SEMANA.forEach(dia => {
        TIEMPOS.forEach(tiempo => {
          const val = menu[`${dia}-${tiempo}`];
          if (val?.trim()) entradas.push({ dia, tiempo, descripcion: val.trim() });
        });
      });
      await api.post('/cocina/menu', { semana_inicio: semanaInicio, semana_fin: semanaFin, entradas });
      toast.success('Menú guardado');
      api.get('/cocina/menu/semanas').then(setSemanas).catch(() => {});
    } catch { toast.error('Error al guardar menú'); }
    setSaving(false);
  };

  const imprimir = () => {
    const win = window.open('', '_blank', 'width=900,height=700');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
      <title>Menú Semanal — CDI</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;padding:24px;color:#1e293b;font-size:12px}
        .header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #16a34a;padding-bottom:12px;margin-bottom:16px}
        .logo{width:50px;height:50px;background:#16a34a;border-radius:10px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:12px;flex-shrink:0}
        h1{font-size:17px;font-weight:900;color:#16a34a}
        .period{font-size:11px;color:#64748b;margin-bottom:14px}
        table{width:100%;border-collapse:collapse}
        th{background:#dcfce7;color:#166534;font-weight:700;padding:8px 6px;text-align:center;font-size:11px;border:1px solid #bbf7d0}
        th.tiempo{background:#f0fdf4;color:#15803d;width:80px;text-align:left;padding-left:8px}
        td{padding:7px 6px;border:1px solid #e2e8f0;vertical-align:top;font-size:11px;min-height:30px}
        td.tiempo-cell{font-weight:700;color:#15803d;background:#f0fdf4;width:80px}
        .footer{margin-top:18px;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:8px}
        @media print{body{padding:16px}}
      </style></head><body>
      <div class="header">
        <div class="logo">CDI</div>
        <div>
          <div style="font-size:10px;color:#16a34a;font-weight:700;letter-spacing:1px;text-transform:uppercase">Centro de Desarrollo Integral · Sueño de Amor</div>
          <h1>Menú Semanal de Cocina</h1>
        </div>
      </div>
      <div class="period">Semana del ${formatDate(semanaInicio)} al ${formatDate(semanaFin)}</div>
      <table>
        <thead><tr>
          <th class="tiempo">Tiempo</th>
          ${DIAS_SEMANA.map(d => `<th>${d}</th>`).join('')}
        </tr></thead>
        <tbody>
          ${TIEMPOS.map(t => `
            <tr>
              <td class="tiempo-cell">${t}</td>
              ${DIAS_SEMANA.map(d => `<td>${menu[`${d}-${t}`] || ''}</td>`).join('')}
            </tr>`).join('')}
        </tbody>
      </table>
      <div class="footer">
        <span>CENTER.DI · Cocina · Rosa Estela Pacheco Montano</span>
        <span>Impreso: ${new Date().toLocaleDateString('es-SV')}</span>
      </div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="card p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-end justify-between">
        <div>
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-emerald-600" /> Menú Semanal
          </h2>
          <p className="text-slate-500 text-sm">Semana del {formatDate(semanaInicio)} al {formatDate(semanaFin)}</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div>
            <label className="label text-xs">Ir a semana:</label>
            <input type="date" className="input" value={semanaInicio}
              onChange={e => setSemanaInicio(getLunes(e.target.value))} />
          </div>
          {semanas.length > 0 && (
            <div>
              <label className="label text-xs">Semanas guardadas:</label>
              <select className="input" value={semanaInicio}
                onChange={e => setSemanaInicio(e.target.value)}>
                {semanas.map(s => (
                  <option key={s.semana_inicio} value={s.semana_inicio}>
                    {formatDate(s.semana_inicio)} — {s.total_platos} entradas
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10 text-slate-400 gap-2"><RefreshCw className="h-5 w-5 animate-spin"/>Cargando menú...</div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-emerald-50 border-b border-emerald-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-emerald-700 w-28">Tiempo</th>
                  {DIAS_SEMANA.map(d => (
                    <th key={d} className="px-3 py-3 text-xs font-bold text-emerald-700 text-center min-w-[130px]">{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIEMPOS.map((t, ti) => (
                  <tr key={t} className={ti % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}>
                    <td className="px-4 py-3 font-bold text-emerald-700 text-xs border-r border-slate-100 whitespace-nowrap">{t}</td>
                    {DIAS_SEMANA.map(d => (
                      <td key={d} className="px-2 py-2 border-r border-slate-100 last:border-r-0">
                        <textarea
                          className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs resize-none focus:outline-none focus:ring-2 focus:ring-emerald-300 focus:border-emerald-400 transition-colors min-h-[56px]"
                          placeholder="Ej: Frijoles con arroz, tortillas y fresco"
                          value={menu[`${d}-${t}`] || ''}
                          onChange={e => setMenu(prev => ({ ...prev, [`${d}-${t}`]: e.target.value }))}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex gap-2 flex-wrap">
        <button onClick={imprimir} className="btn-secondary flex items-center gap-2">
          <Printer className="h-4 w-4" /> Imprimir menú
        </button>
        <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar menú
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// SECCIÓN 4: GALERÍA DE ENTREGAS DE ALIMENTOS
// ═══════════════════════════════════════════════════════════════════════
function GaleriaEntregas() {
  const { confirm: confirmDialog, dialogProps: galeriaDialogProps } = useConfirm();
  const [fotos, setFotos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [pedidoId, setPedidoId] = useState('');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [observaciones, setObservaciones] = useState('');
  const [fotoFile, setFotoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  const loadFotos = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/cocina/fotos'),
      api.get('/cocina/pedidos'),
    ]).then(([f, p]) => {
      setFotos(f);
      setPedidos(p);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadFotos(); }, [loadFotos]);

  const handleSubir = async () => {
    if (!fotoFile) { toast.error('Selecciona una foto'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('foto', fotoFile);
      fd.append('fecha', fecha);
      fd.append('observaciones', observaciones);
      if (pedidoId) fd.append('pedido_id', pedidoId);
      await api.upload('/cocina/fotos', fd);
      toast.success('Foto de entrega guardada');
      setFotoFile(null);
      setObservaciones('');
      setPedidoId('');
      setShowForm(false);
      loadFotos();
    } catch { toast.error('Error al guardar foto'); }
    setSaving(false);
  };

  const eliminarFoto = async (id) => {
    const ok = await confirmDialog('¿Eliminar foto?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/cocina/fotos/${id}`); toast.success('Foto eliminada'); loadFotos(); }
    catch { toast.error('Error al eliminar'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-slate-800 flex items-center gap-2">
          <Image className="h-5 w-5 text-indigo-600" /> Galería de Entregas de Alimentos
        </h2>
        <button onClick={() => setShowForm(v => !v)}
          className="btn-primary flex items-center gap-2 text-sm">
          <Camera className="h-4 w-4" /> Registrar entrega
        </button>
      </div>

      {showForm && (
        <div className="card border-2 border-indigo-200 bg-indigo-50 space-y-3 p-4">
          <h3 className="font-bold text-indigo-800 flex items-center gap-2">
            <Upload className="h-4 w-4" /> Nueva foto de entrega
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Fecha de entrega</label>
              <input type="date" className="input" value={fecha}
                onChange={e => setFecha(e.target.value)} />
            </div>
            <div>
              <label className="label">Pedido asociado (opcional)</label>
              <select className="input" value={pedidoId} onChange={e => setPedidoId(e.target.value)}>
                <option value="">Sin asociar a pedido</option>
                {pedidos.filter(p => p.estado !== 'borrador').map(p => (
                  <option key={p.id} value={p.id}>{p.titulo || `Pedido #${p.id}`} — {formatDate(p.fecha_pedido)}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Observaciones</label>
            <input className="input" placeholder="Ej: Compra semanal en mercado central" value={observaciones}
              onChange={e => setObservaciones(e.target.value)} />
          </div>
          <div>
            <label className="label">Foto de la entrega *</label>
            <div onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-indigo-300 rounded-xl p-5 text-center cursor-pointer hover:border-indigo-400 transition-colors">
              {fotoFile ? (
                <div>
                  <p className="text-indigo-700 font-bold text-sm">{fotoFile.name}</p>
                  <img src={URL.createObjectURL(fotoFile)} alt="preview"
                    className="mt-2 mx-auto max-h-40 rounded-xl object-cover" />
                </div>
              ) : (
                <div className="text-slate-400">
                  <Camera className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm font-medium">Toca para seleccionar la foto</p>
                  <p className="text-xs">JPG, PNG — máx. 10MB</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => setFotoFile(e.target.files[0])} />
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
            <button onClick={handleSubir} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <RefreshCw className="h-4 w-4 animate-spin"/> : <Upload className="h-4 w-4"/>}
              Guardar foto
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400 gap-2"><RefreshCw className="h-5 w-5 animate-spin"/>Cargando...</div>
      ) : fotos.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Image className="h-12 w-12 mx-auto mb-2 opacity-30"/>
          <p>No hay fotos de entregas aún</p>
          <p className="text-sm mt-1">Registra la primera foto de entrega de alimentos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {fotos.map(f => (
            <div key={f.id} className="card p-0 overflow-hidden group">
              <div className="relative aspect-[4/3] bg-slate-100">
                <img
                  src={`${BASE_URL}${f.foto_path}`}
                  alt="Entrega de alimentos"
                  className="w-full h-full object-cover"
                  onError={e => { e.target.style.display='none'; }}
                />
                <button
                  onClick={() => eliminarFoto(f.id)}
                  className="absolute top-2 right-2 h-7 w-7 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow"
                  title="Eliminar foto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="p-3">
                <div className="text-sm font-bold text-slate-700">{formatDate(f.fecha)}</div>
                {f.pedido_titulo && (
                  <div className="text-xs text-indigo-600 font-medium truncate">{f.pedido_titulo}</div>
                )}
                {f.observaciones && (
                  <div className="text-xs text-slate-500 mt-0.5 truncate">{f.observaciones}</div>
                )}
                <div className="text-[10px] text-slate-400 mt-1">{f.registrado_nombre || '—'}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog {...galeriaDialogProps} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// PÁGINA PRINCIPAL
// ═══════════════════════════════════════════════════════════════════════
export default function Cocina() {
  const [tab, setTab] = useState('pedido');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const { user } = useAuth();

  const TABS = [
    { key: 'pedido',    label: 'Pedido de Insumos', icon: ShoppingCart, color: 'bg-amber-600' },
    { key: 'historial', label: 'Historial Pedidos',  icon: Package,      color: 'bg-blue-600'  },
    { key: 'menu',      label: 'Menú Semanal',       icon: BookOpen,     color: 'bg-emerald-600'},
    { key: 'galeria',   label: 'Entregas',            icon: Image,        color: 'bg-indigo-600'},
  ];

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Banner */}
      <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 rounded-2xl p-4 text-white shadow-sm">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
            <ChefHat className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-xl leading-tight">Módulo de Cocina</h1>
            <p className="text-white/80 text-sm">Centro de Desarrollo Integral "Sueño de Amor" · IEAPES</p>
          </div>
          <div className="ml-auto hidden sm:block text-right">
            <div className="text-white/70 text-xs font-medium">Cocinera</div>
            <div className="font-bold text-sm">Rosa E. Pacheco M.</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                tab === t.key
                  ? `${t.color} text-white shadow-sm`
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Contenido de cada tab */}
      {tab === 'pedido'    && <PedidoInsumos refreshTrigger={refreshTrigger} />}
      {tab === 'historial' && <HistorialPedidos />}
      {tab === 'menu'      && <MenuSemanal />}
      {tab === 'galeria'   && <GaleriaEntregas />}
    </div>
  );
}
