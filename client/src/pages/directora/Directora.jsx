import { useState, useEffect, useCallback } from 'react';
import {
  Briefcase, Receipt, FileCheck, ClipboardList, GraduationCap,
  DollarSign, FileText, FolderOpen, Users, BookOpen,
  Mail, Archive, Calculator, Building2, ChevronLeft, ChevronRight,
  Menu, X, ClipboardCheck, ChefHat, ShoppingCart, Printer,
  CheckCircle2, RefreshCw, ChevronDown, ChevronUp, Package,
} from 'lucide-react';
import { api } from '../../hooks/useApi';
import toast from 'react-hot-toast';

// Tabs existentes (mantenidos)
import TabRecibos    from './tabs/TabRecibos';
import TabISR        from './tabs/TabISR';
import TabCartaBanco from './tabs/TabCartaBanco';
import TabPermisos   from './tabs/TabPermisos';

// Componentes de slots
import DocSlotPanel from './components/DocSlotPanel';
import BLsPanel     from './components/BLsPanel';

// ── Definición de secciones de la barra lateral ───────────────────────────────
const SECCIONES = [
  {
    id: 'recibos',
    label: 'Recibos',
    icon: Receipt,
    color: 'text-violet-600',
    bg: 'bg-violet-50',
  },
  {
    id: 'vouchers',
    label: 'Vouchers',
    icon: FileCheck,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
  },
  {
    id: 'planillas',
    label: 'Planillas',
    icon: ClipboardList,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
  },
  {
    id: 'graduaciones',
    label: 'Solicitudes de Graduaciones',
    icon: GraduationCap,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
  },
  {
    id: 'presupuesto',
    label: 'Formato de Presupuesto',
    icon: DollarSign,
    color: 'text-green-600',
    bg: 'bg-green-50',
  },
  {
    id: 'bls',
    label: 'BLs',
    icon: FolderOpen,
    color: 'text-orange-600',
    bg: 'bg-orange-50',
  },
  {
    id: 'contratos',
    label: 'Contratos',
    icon: FileText,
    color: 'text-rose-600',
    bg: 'bg-rose-50',
  },
  {
    id: 'iglesia-staff',
    label: 'Iglesia / Staff',
    icon: Users,
    color: 'text-cyan-600',
    bg: 'bg-cyan-50',
  },
  {
    id: 'contrato-individual',
    label: 'Contrato Individual',
    icon: BookOpen,
    color: 'text-purple-600',
    bg: 'bg-purple-50',
  },
  {
    id: 'cartas',
    label: 'Cartas',
    icon: Mail,
    color: 'text-pink-600',
    bg: 'bg-pink-50',
  },
  {
    id: 'carpeta-informativa',
    label: 'Carpeta Informativa',
    icon: Archive,
    color: 'text-indigo-600',
    bg: 'bg-indigo-50',
  },
  {
    id: 'isr',
    label: 'Registro ISR / Renta',
    icon: Calculator,
    color: 'text-teal-600',
    bg: 'bg-teal-50',
  },
  {
    id: 'carta-banco',
    label: 'Carta Banco Hipotecario',
    icon: Building2,
    color: 'text-slate-600',
    bg: 'bg-slate-50',
  },
  {
    id: 'permisos-empleados',
    label: 'Permisos de Empleados',
    icon: ClipboardCheck,
    color: 'text-rose-700',
    bg: 'bg-rose-50',
  },
  {
    id: 'pedidos-cocina',
    label: 'Pedidos de Cocina',
    icon: ChefHat,
    color: 'text-orange-600',
    bg: 'bg-orange-50',
  },
];

// ── Slots por módulo ──────────────────────────────────────────────────────────
const SLOTS_RECIBOS = Array.from({ length: 10 }, (_, i) => ({
  id: `recibo-${i + 1}`,
  label: `Recibo ${i + 1}`,
}));

const SLOTS_VOUCHERS = [
  { id: 'reposicion-caja-chica', label: 'Reposición de Caja Chica' },
  { id: 'voucher',               label: 'Voucher' },
];

const SLOTS_GRADUACIONES = [
  { id: 'solicitud-graduacion', label: 'Solicitud de Graduación' },
];

const SLOTS_PRESUPUESTO = [
  { id: 'formato-presupuesto', label: 'Formato de Presupuesto' },
];

const SLOTS_BLS = Array.from({ length: 6 }, (_, i) => ({
  id: `bl-${i + 1}`,
  label: `BL ${i + 1}`,
}));

const SLOTS_CONTRATOS = Array.from({ length: 8 }, (_, i) => ({
  id: `contrato-${i + 1}`,
  label: `Contrato ${i + 1}`,
}));

const SLOTS_IGLESIA_STAFF = [
  { id: 'documentos-registro-iglesia', label: 'Documentos de Registro de la Iglesia' },
  { id: 'estructura-staff',            label: 'Estructura del Staff' },
];

const SLOTS_CONTRATO_INDIVIDUAL = [
  { id: 'contrato-general',    label: 'Contrato' },
  { id: 'contrato-individual', label: 'Contrato Individual' },
];

const SLOTS_CARTAS = [
  { id: 'carta-natacion-compassion',   label: 'Carta Competencia Natación Compassion' },
  { id: 'permiso-escuela',             label: 'Permiso en la Escuela' },
  { id: 'permiso-asistir-taller',      label: 'Por Asistir a Taller' },
  { id: 'permiso-actividad-cdi',       label: 'Actividad del CDI' },
  { id: 'permiso-chequeo-medico',      label: 'Chequeo Médico' },
  { id: 'permiso-consulta-medica',     label: 'Consulta Médica' },
];

const SLOTS_CARPETA = [
  { id: 'contenido-expediente',        label: 'Contenido de Expediente' },
  { id: 'ppi',                         label: 'PPI' },
  { id: 'exencion-responsabilidades',  label: 'Exención de Responsabilidades' },
  { id: 'gdpr',                        label: 'GDPR' },
  { id: 'hoja-servicio-voluntario',    label: 'Hoja de Servicio Voluntario' },
  { id: 'permisos-empleados',          label: 'Permisos de Empleados' },
  { id: 'plan-protocolo-bioseguridad', label: 'Plan de Protocolo y Bioseguridad' },
];

const MESES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];

// ── Sección Planillas (mensual) ───────────────────────────────────────────────
function SeccionPlanillas() {
  const anio = new Date().getFullYear();
  const [anioSel, setAnioSel] = useState(anio);

  const slots = MESES.map((m, i) => ({
    id: `${String(i + 1).padStart(2, '0')}-${anioSel}`,
    label: `${m} ${anioSel}`,
  }));

  return (
    <div className="space-y-4">
      {/* Selector de año */}
      <div className="flex items-center gap-3">
        <button onClick={() => setAnioSel(a => a - 1)}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition">
          <ChevronLeft size={18} />
        </button>
        <span className="font-bold text-slate-700 text-lg min-w-[80px] text-center">{anioSel}</span>
        <button onClick={() => setAnioSel(a => a + 1)}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition">
          <ChevronRight size={18} />
        </button>
      </div>
      <DocSlotPanel
        key={anioSel}
        modulo={`planillas-${anioSel}`}
        slots={slots}
        title=""
      />
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDateDirect(str) {
  if (!str) return '—';
  const [y, m, d] = str.split('-');
  return `${d}/${m}/${y}`;
}
function groupByCat(arr, key) {
  return arr.reduce((acc, item) => {
    (acc[item[key]] = acc[item[key]] || []).push(item);
    return acc;
  }, {});
}

// ── Sección: Pedidos de Cocina ────────────────────────────────────────────────
function SeccionPedidosCocina() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [filtroEstado, setFiltroEstado] = useState('enviado');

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
    try {
      await api.put(`/cocina/pedidos/${id}`, { estado });
      const labels = { aprobado: 'aprobado ✓', comprado: 'marcado como comprado ✓' };
      toast.success(`Pedido ${labels[estado] || estado}`);
      load();
    } catch { toast.error('Error al actualizar estado'); }
  };

  const estadoStyle = {
    borrador: 'bg-slate-100 text-slate-600',
    enviado:  'bg-blue-100 text-blue-700',
    aprobado: 'bg-emerald-100 text-emerald-700',
    comprado: 'bg-purple-100 text-purple-700',
  };

  const imprimir = (p, items) => {
    const bycat = groupByCat(items || [], 'categoria');
    const win = window.open('', '_blank', 'width=820,height=750');
    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
      <title>Pedido Cocina #${p.id}</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;padding:30px;color:#1e293b;font-size:13px}
        .header{display:flex;align-items:center;gap:16px;border-bottom:3px solid #ea580c;padding-bottom:14px;margin-bottom:18px}
        .logo{width:56px;height:56px;background:#ea580c;border-radius:12px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:13px;flex-shrink:0}
        h1{font-size:18px;font-weight:900;color:#ea580c}
        .sub{font-size:10px;color:#ea580c;font-weight:700;text-transform:uppercase;letter-spacing:1px}
        .meta{display:flex;gap:20px;margin-bottom:18px;font-size:12px;color:#64748b;flex-wrap:wrap;background:#fff7ed;padding:10px 14px;border-radius:8px}
        .meta span b{color:#1e293b}
        .cat-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#ea580c;padding:6px 0 4px;border-bottom:1px solid #fed7aa;margin:14px 0 5px}
        table{width:100%;border-collapse:collapse}
        th{background:#fff7ed;text-align:left;padding:7px 8px;font-size:10px;font-weight:700;text-transform:uppercase;color:#9a3412}
        td{padding:6px 8px;border-bottom:1px solid #fef3c7}
        tr:last-child td{border-bottom:none}
        .qty{font-weight:700;color:#ea580c;font-size:14px}
        .firma{margin-top:40px;display:grid;grid-template-columns:1fr 1fr;gap:24px}
        .firma-box{border-top:2px solid #334155;padding-top:8px;text-align:center;font-size:11px;color:#475569}
        .footer{margin-top:20px;display:flex;justify-content:space-between;font-size:10px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:8px}
        .badge{display:inline-block;padding:2px 10px;border-radius:20px;font-size:10px;font-weight:700;text-transform:uppercase;background:#dbeafe;color:#1e40af}
        @media print{body{padding:18px}}
      </style></head><body>
      <div class="header">
        <div class="logo">CDI</div>
        <div>
          <div class="sub">Centro de Desarrollo Integral · Sueño de Amor · IEAPES</div>
          <h1>Pedido de Insumos — Cocina</h1>
        </div>
      </div>
      <div class="meta">
        <span><b>Título:</b> ${p.titulo || `Pedido #${p.id}`}</span>
        <span><b>Período:</b> ${p.periodo || '—'}</span>
        <span><b>Fecha pedido:</b> ${formatDateDirect(p.fecha_pedido)}</span>
        ${p.fecha_compra ? `<span><b>Fecha compra:</b> ${formatDateDirect(p.fecha_compra)}</span>` : ''}
        <span><b>Solicitado por:</b> ${p.registrado_nombre || 'Rosa E. Pacheco M.'}</span>
        <span><b>Estado:</b> <span class="badge">${p.estado}</span></span>
      </div>
      ${Object.entries(bycat).sort().map(([cat, catItems]) => `
        <div class="cat-title">${cat || 'General'}</div>
        <table>
          <thead><tr>
            <th>Artículo</th><th style="width:90px">Cantidad</th>
            <th style="width:90px">Unidad</th><th>Observaciones</th>
          </tr></thead>
          <tbody>
            ${catItems.map(it => `<tr>
              <td>${it.nombre}</td>
              <td class="qty">${it.cantidad}</td>
              <td>${it.unidad || '—'}</td>
              <td style="font-size:11px;color:#64748b">${it.observacion || ''}</td>
            </tr>`).join('')}
          </tbody>
        </table>`).join('')}
      <div class="firma">
        <div class="firma-box">
          Solicitado por · Cocinera<br/>
          <b>Rosa Estela Pacheco Montano</b><br/><br/>
          Firma: _______________________
        </div>
        <div class="firma-box">
          Revisado y aprobado por · Directora<br/>
          <b>Yessenia de los Ángeles de Márquez</b><br/><br/>
          Firma: _______________________
        </div>
      </div>
      <div class="footer">
        <span>CENTER.DI · CDI Sueño de Amor · ${items?.length || 0} artículos solicitados</span>
        <span>Impreso: ${new Date().toLocaleDateString('es-SV', {day:'2-digit',month:'long',year:'numeric'})}</span>
      </div>
      <script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  };

  const pendientes = pedidos.filter(p => p.estado === 'enviado').length;
  const filtrados = filtroEstado === 'todos' ? pedidos : pedidos.filter(p => p.estado === filtroEstado);

  if (loading) return (
    <div className="flex justify-center py-16 text-slate-400 gap-2">
      <RefreshCw className="h-5 w-5 animate-spin"/>Cargando pedidos...
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header con contador de pendientes */}
      <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl p-4 text-white flex items-center gap-4 shadow-sm">
        <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
          <ChefHat className="h-6 w-6 text-white" />
        </div>
        <div className="flex-1">
          <h2 className="font-extrabold text-lg leading-tight">Pedidos de Cocina</h2>
          <p className="text-white/80 text-sm">Solicitudes de insumos de Rosa Estela Pacheco M.</p>
        </div>
        {pendientes > 0 && (
          <div className="flex-shrink-0 text-right">
            <div className="text-3xl font-extrabold">{pendientes}</div>
            <div className="text-white/80 text-xs font-bold">pendiente{pendientes !== 1 ? 's' : ''} de revisar</div>
          </div>
        )}
      </div>

      {/* Filtros de estado */}
      <div className="flex flex-wrap gap-2 items-center">
        <span className="text-xs text-slate-500 font-semibold">Mostrar:</span>
        {[
          { key: 'enviado',  label: 'Pendientes', color: 'bg-blue-600' },
          { key: 'aprobado', label: 'Aprobados',  color: 'bg-emerald-600' },
          { key: 'comprado', label: 'Comprados',  color: 'bg-purple-600' },
          { key: 'borrador', label: 'Borradores', color: 'bg-slate-500'  },
          { key: 'todos',    label: 'Todos',      color: 'bg-slate-700'  },
        ].map(f => (
          <button key={f.key} onClick={() => setFiltroEstado(f.key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              filtroEstado === f.key ? `${f.color} text-white shadow-sm` : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}>
            {f.label}
            {f.key !== 'todos' && (
              <span className="ml-1 opacity-70">({pedidos.filter(p => p.estado === f.key).length})</span>
            )}
          </button>
        ))}
        <button onClick={load} className="ml-auto btn-secondary text-xs flex items-center gap-1">
          <RefreshCw className="h-3.5 w-3.5"/>Actualizar
        </button>
      </div>

      {/* Lista de pedidos */}
      {filtrados.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Package className="h-12 w-12 mx-auto mb-2 opacity-30"/>
          <p className="font-semibold">No hay pedidos con este estado</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map(p => {
            const isOpen = expanded === p.id;
            return (
              <div key={p.id} className={`card p-0 overflow-hidden border-l-4 ${
                p.estado === 'enviado'  ? 'border-l-blue-400' :
                p.estado === 'aprobado'? 'border-l-emerald-400' :
                p.estado === 'comprado'? 'border-l-purple-400' : 'border-l-slate-300'
              }`}>
                {/* Cabecera del pedido */}
                <div
                  className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => loadDetalle(p.id)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ShoppingCart className="h-5 w-5 text-orange-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-800 truncate">
                        {p.titulo || `Pedido #${p.id}`}
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap gap-1.5 items-center">
                        {p.periodo && <span>{p.periodo}</span>}
                        {p.periodo && <span>·</span>}
                        <span>Solicitado: {formatDateDirect(p.fecha_pedido)}</span>
                        {p.fecha_compra && (
                          <><span>·</span><span className="text-emerald-600 font-medium">Compra: {formatDateDirect(p.fecha_compra)}</span></>
                        )}
                        <span>·</span>
                        <span className="text-slate-400">{p.registrado_nombre || 'Rosa E. Pacheco M.'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize ${
                      { borrador: 'bg-slate-100 text-slate-600', enviado: 'bg-blue-100 text-blue-700',
                        aprobado: 'bg-emerald-100 text-emerald-700', comprado: 'bg-purple-100 text-purple-700' }[p.estado] || 'bg-slate-100 text-slate-600'
                    }`}>{p.estado}</span>
                    {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400"/> : <ChevronDown className="h-4 w-4 text-slate-400"/>}
                  </div>
                </div>

                {/* Detalle expandido */}
                {isOpen && detalle && (
                  <div className="border-t border-slate-100 bg-slate-50/50">
                    {/* Acciones rápidas */}
                    <div className="flex flex-wrap gap-2 px-4 py-3 border-b border-slate-100 bg-white">
                      <button
                        onClick={() => imprimir(p, detalle.items || [])}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded-lg text-xs font-bold hover:bg-orange-700 transition-colors shadow-sm"
                      >
                        <Printer className="h-3.5 w-3.5"/> Imprimir listado
                      </button>
                      {p.estado === 'enviado' && (
                        <button
                          onClick={() => cambiarEstado(p.id, 'aprobado')}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5"/> Aprobar pedido
                        </button>
                      )}
                      {p.estado === 'aprobado' && (
                        <button
                          onClick={() => cambiarEstado(p.id, 'comprado')}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-700 transition-colors shadow-sm"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5"/> Marcar como comprado
                        </button>
                      )}
                    </div>

                    {/* Tabla de ítems */}
                    <div className="p-4">
                      {!detalle.items?.length ? (
                        <p className="text-slate-400 text-sm text-center py-4">Sin ítems registrados</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-sm bg-white">
                            <thead className="bg-orange-50 border-b border-orange-100">
                              <tr>
                                <th className="px-4 py-2.5 text-left text-xs font-bold text-orange-700 uppercase">Artículo</th>
                                <th className="px-3 py-2.5 text-left text-xs font-bold text-orange-700 uppercase">Categoría</th>
                                <th className="px-3 py-2.5 text-left text-xs font-bold text-orange-700 uppercase">Cantidad</th>
                                <th className="px-3 py-2.5 text-left text-xs font-bold text-orange-700 uppercase">Unidad</th>
                                <th className="px-3 py-2.5 text-left text-xs font-bold text-orange-700 uppercase">Obs.</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {detalle.items.map(it => (
                                <tr key={it.id} className="hover:bg-orange-50/40 transition-colors">
                                  <td className="px-4 py-2.5 font-semibold text-slate-800">{it.nombre}</td>
                                  <td className="px-3 py-2.5">
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                      {it.categoria || '—'}
                                    </span>
                                  </td>
                                  <td className="px-3 py-2.5 font-extrabold text-orange-700 text-base">{it.cantidad}</td>
                                  <td className="px-3 py-2.5 text-slate-500 text-xs">{it.unidad || '—'}</td>
                                  <td className="px-3 py-2.5 text-slate-400 text-xs italic">{it.observacion || ''}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function Directora() {
  const [seccion, setSeccion] = useState('recibos');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const seccionActual = SECCIONES.find(s => s.id === seccion);
  const Icon = seccionActual?.icon || Briefcase;

  function renderContenido() {
    switch (seccion) {
      case 'recibos':
        return (
          <div className="space-y-6">
            {/* Registro digital de recibos */}
            <div>
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-3">
                Crear / Registrar Recibo de Egreso
              </h3>
              <TabRecibos />
            </div>
            {/* Archivos Word guardados */}
            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wide mb-1">
                Archivos de Recibos Guardados
              </h3>
              <p className="text-xs text-slate-400 mb-3">Sube los archivos Word/PDF de cada recibo.</p>
              <DocSlotPanel modulo="recibos" slots={SLOTS_RECIBOS} title="" />
            </div>
          </div>
        );

      case 'vouchers':
        return (
          <DocSlotPanel
            modulo="vouchers"
            slots={SLOTS_VOUCHERS}
            title="Vouchers"
          />
        );

      case 'planillas':
        return <SeccionPlanillas />;

      case 'graduaciones':
        return (
          <DocSlotPanel
            modulo="graduaciones"
            slots={SLOTS_GRADUACIONES}
            title="Solicitudes de Graduaciones"
          />
        );

      case 'presupuesto':
        return (
          <DocSlotPanel
            modulo="presupuesto"
            slots={SLOTS_PRESUPUESTO}
            title="Formato de Presupuesto"
          />
        );

      case 'bls':
        return <BLsPanel />;

      case 'contratos':
        return (
          <DocSlotPanel
            modulo="contratos"
            slots={SLOTS_CONTRATOS}
            title="Contratos"
          />
        );

      case 'iglesia-staff':
        return (
          <DocSlotPanel
            modulo="iglesia-staff"
            slots={SLOTS_IGLESIA_STAFF}
            title="Documentos de Registro Iglesia / Estructura del Staff"
          />
        );

      case 'contrato-individual':
        return (
          <DocSlotPanel
            modulo="contrato-individual"
            slots={SLOTS_CONTRATO_INDIVIDUAL}
            title="Contrato y Contrato Individual"
          />
        );

      case 'cartas':
        return (
          <DocSlotPanel
            modulo="cartas"
            slots={SLOTS_CARTAS}
            title="Cartas"
          />
        );

      case 'carpeta-informativa':
        return (
          <DocSlotPanel
            modulo="carpeta-informativa"
            slots={SLOTS_CARPETA}
            title="Carpeta Informativa"
          />
        );

      case 'isr':
        return <TabISR />;

      case 'carta-banco':
        return <TabCartaBanco />;

      case 'permisos-empleados':
        return <TabPermisos />;

      case 'pedidos-cocina':
        return <SeccionPedidosCocina />;

      default:
        return <p className="text-slate-400">Selecciona una sección.</p>;
    }
  }

  return (
    <div className="flex h-full min-h-[calc(100vh-80px)]">
      {/* ── Sidebar overlay en móvil ─────────────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-40 lg:z-auto
        w-64 bg-white border-r border-slate-200 flex flex-col
        transform transition-transform duration-200 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Encabezado sidebar */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary-600 flex-shrink-0" />
            <span className="font-extrabold text-slate-800 text-sm">Módulo Directora</span>
          </div>
          <button className="lg:hidden text-slate-400 hover:text-slate-600"
            onClick={() => setSidebarOpen(false)}>
            <X size={18} />
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 overflow-y-auto py-2">
          {SECCIONES.map(s => {
            const SIcon = s.icon;
            const active = seccion === s.id;
            return (
              <button
                key={s.id}
                onClick={() => { setSeccion(s.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all text-left
                  ${active
                    ? `${s.bg} ${s.color} border-r-2 border-current font-bold`
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                <SIcon size={17} className={active ? s.color : 'text-slate-400'} />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ── Contenido principal ──────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-auto">
        {/* Barra de título del contenido */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
          {/* Botón hamburguesa en móvil */}
          <button className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
            onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>

          <div className={`flex items-center justify-center w-9 h-9 rounded-xl flex-shrink-0 ${seccionActual?.bg || 'bg-slate-50'}`}>
            <Icon size={19} className={seccionActual?.color || 'text-slate-500'} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800 leading-tight text-base">
              {seccionActual?.label || ''}
            </h2>
            <p className="text-xs text-slate-400">Módulo Directora · CENTER.DI</p>
          </div>
        </div>

        {/* Área de contenido */}
        <div className="flex-1 p-5">
          {renderContenido()}
        </div>
      </div>
    </div>
  );
}
