import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { CheckSquare, Calendar, ChevronLeft, ChevronRight, Save, Users, Printer, X as XIcon } from 'lucide-react';

const YEARS = Array.from({ length: 11 }, (_, i) => 2027 + i); // 2027–2037
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const ESTADOS = {
  presente:    { label: 'P', color: 'bg-green-500 text-white',        title: 'Presente'   },
  ausente:     { label: 'A', color: 'bg-red-400 text-white',          title: 'Ausente'    },
  justificada: { label: 'J', color: 'bg-yellow-400 text-white',       title: 'Justificada'},
  feriado:     { label: 'F', color: 'bg-slate-300 text-slate-700',    title: 'Feriado'    },
  '':          { label: '·', color: 'bg-slate-100 text-slate-400',    title: 'Sin marcar' },
};

// Días hábiles de lunes a viernes en un mes dado
function diasHabiles(anio, mes) {
  const dias = [];
  const diasEnMes = new Date(anio, mes, 0).getDate();
  for (let d = 1; d <= diasEnMes; d++) {
    const dow = new Date(anio, mes - 1, d).getDay();
    if (dow >= 1 && dow <= 5) dias.push(d);
  }
  return dias;
}

function nextEstado(actual) {
  const ciclo = ['presente', 'ausente', 'justificada', 'feriado', ''];
  const idx = ciclo.indexOf(actual || '');
  return ciclo[(idx + 1) % ciclo.length];
}

export default function Asistencia() {
  const { user } = useAuth();
  const hoy = new Date();
  const [anio, setAnio] = useState(YEARS.includes(hoy.getFullYear()) ? hoy.getFullYear() : YEARS[0]);
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [tutores, setTutores] = useState([]);
  const [tutorId, setTutorId] = useState(null);
  const [data, setData] = useState({ beneficiarios: [], mapaAsistencia: {} });
  const [loading, setLoading] = useState(false);
  const [pendientes, setPendientes] = useState({}); // cambios locales antes de guardar
  const [saving, setSaving] = useState(false);

  const isAdmin = user?.role === 'superadmin' || user?.role === 'directora';
  const dias = diasHabiles(anio, mes);

  // Cargar tutores si es admin
  useEffect(() => {
    if (isAdmin) {
      api.get('/users/tutors').then(tutoresArr => {
        setTutores(tutoresArr);
        if (tutoresArr.length > 0 && !tutorId) setTutorId(tutoresArr[0].id);
      }).catch(() => {});
    } else {
      setTutorId(user?.id);
    }
  }, []);

  // Cargar asistencia del grupo
  const load = async () => {
    if (!tutorId) return;
    setLoading(true);
    try {
      const d = await api.get(`/asistencia/grupo/${tutorId}/${anio}/${mes}`);
      setData(d);
      setPendientes({});
    } catch { toast.error('Error al cargar asistencia.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [tutorId, anio, mes]);

  // Click en celda → cicla el estado
  const toggleCelda = (beneficiarioId, dia) => {
    const key = `${beneficiarioId}_${dia}`;
    const actual = pendientes[key] ?? data.mapaAsistencia[beneficiarioId]?.[dia] ?? '';
    const siguiente = nextEstado(actual);
    setPendientes(p => ({ ...p, [key]: siguiente }));
  };

  // Quitar marca directamente (sin pasar por el ciclo)
  const quitarMarca = (beneficiarioId, dia) => {
    const key = `${beneficiarioId}_${dia}`;
    setPendientes(p => ({ ...p, [key]: '' }));
  };

  // Guardar todos los cambios pendientes (incluye eliminaciones cuando estado='')
  const guardar = async () => {
    const registros = Object.entries(pendientes).map(([key, estado]) => {
      const [beneficiario_id, dia] = key.split('_');
      return { beneficiario_id: parseInt(beneficiario_id), anio, mes, dia: parseInt(dia), estado };
    }).filter(({ estado, beneficiario_id, dia }) => {
      // Incluir si: tiene estado (guardar/actualizar) O si existía en la BD (para eliminación)
      if (estado) return true;
      const bId = beneficiario_id;
      return !!(data.mapaAsistencia[bId]?.[dia]);
    });

    if (registros.length === 0) { toast('Sin cambios que guardar.'); return; }

    setSaving(true);
    try {
      const res = await api.post('/asistencia/marcar-grupo', { registros });
      const eli = res?.eliminados || 0;
      const gua = res?.guardados || registros.length;
      toast.success(`${gua} guardado(s)${eli ? `, ${eli} quitado(s)` : ''}.`);
      load();
    } catch { toast.error('Error al guardar.'); }
    finally { setSaving(false); }
  };

  // Marcar todos presentes para un día
  const marcarTodosPresentes = (dia) => {
    const updates = {};
    for (const b of data.beneficiarios) {
      updates[`${b.id}_${dia}`] = 'presente';
    }
    setPendientes(p => ({ ...p, ...updates }));
  };

  const estadoCelda = (bId, dia) => {
    const key = `${bId}_${dia}`;
    if (pendientes[key] !== undefined) return pendientes[key];
    return data.mapaAsistencia[bId]?.[dia] ?? '';
  };

  // Totales por beneficiario
  const totalesBen = (bId) => {
    const counts = { presente: 0, ausente: 0, justificada: 0, feriado: 0 };
    for (const dia of dias) {
      const e = estadoCelda(bId, dia);
      if (counts[e] !== undefined) counts[e]++;
    }
    return counts;
  };

  const prevMes = () => {
    if (mes === 1) { if (anio > YEARS[0]) { setAnio(a => a - 1); setMes(12); } }
    else setMes(m => m - 1);
  };
  const nextMes = () => {
    if (mes === 12) { if (anio < YEARS[YEARS.length - 1]) { setAnio(a => a + 1); setMes(1); } }
    else setMes(m => m + 1);
  };

  const hayCambios = Object.keys(pendientes).length > 0;

  // ── Función de impresión ─────────────────────────────────────────────────────
  const imprimir = () => {
    const tutorNombre = tutores.find(t => t.id === tutorId)?.name || (user?.name || '');
    const totalP = data.beneficiarios.reduce((s, b) => s + totalesBen(b.id).presente, 0);
    const totalA = data.beneficiarios.reduce((s, b) => s + totalesBen(b.id).ausente, 0);

    const rows = data.beneficiarios.map(b => {
      const tot = totalesBen(b.id);
      const celdas = dias.map(d => {
        const e = estadoCelda(b.id, d);
        const color = e === 'presente' ? '#22c55e' : e === 'ausente' ? '#ef4444' : e === 'justificada' ? '#eab308' : e === 'feriado' ? '#94a3b8' : '#f1f5f9';
        const label = (ESTADOS[e] || ESTADOS['']).label;
        return `<td style="text-align:center;padding:2px;font-size:11px;background:${color};color:${e?'white':'#94a3b8'}">${label}</td>`;
      }).join('');
      return `<tr><td style="padding:4px 8px;font-size:12px;white-space:nowrap">${b.code}</td><td style="padding:4px 8px;font-size:12px;white-space:nowrap">${b.first_name} ${b.last_name}</td>${celdas}<td style="padding:4px 8px;font-size:12px;text-align:center;background:#dcfce7">${tot.presente}</td><td style="padding:4px 8px;font-size:12px;text-align:center;background:#fee2e2">${tot.ausente}</td><td style="padding:4px 8px;font-size:12px;text-align:center;background:#fef9c3">${tot.justificada}</td></tr>`;
    }).join('');
    const diasHeaders = dias.map(d => `<th style="padding:2px 4px;font-size:11px;min-width:22px">${d}</th>`).join('');

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Asistencia ${MESES[mes-1]} ${anio}</title>
      <style>body{font-family:Arial,sans-serif;padding:15px;font-size:12px}table{border-collapse:collapse;width:100%}th{background:#1e3a5f;color:white;padding:4px 6px;font-size:11px}tr:nth-child(even){background:#f8fafc}@media print{button{display:none}}</style>
    </head><body>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
        <div><strong style="font-size:16px">Centro de Desarrollo Integral — CDI ES-0030</strong><br>
        <span style="font-size:13px">Control de Asistencia — ${MESES[mes-1]} ${anio}</span><br>
        <span style="font-size:11px;color:#64748b">Tutor/a: ${tutorNombre} · ${data.beneficiarios.length} beneficiarios</span></div>
      </div>
      <button onclick="window.print()" style="margin-bottom:10px;padding:6px 14px;background:#1e3a5f;color:white;border:none;border-radius:4px;cursor:pointer">Imprimir</button>
      <table>
        <thead><tr><th>Código</th><th>Nombre</th>${diasHeaders}<th style="background:#16a34a">P</th><th style="background:#dc2626">A</th><th style="background:#ca8a04">J</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="2" style="padding:4px 8px;font-weight:bold;font-size:11px">Totales</td>${dias.map(()=>'<td></td>').join('')}<td style="padding:4px;text-align:center;font-weight:bold;background:#dcfce7">${totalP}</td><td style="padding:4px;text-align:center;font-weight:bold;background:#fee2e2">${totalA}</td><td></td></tr></tfoot>
      </table>
      <p style="margin-top:16px;font-size:10px;color:#64748b">Generado: ${new Date().toLocaleDateString('es-SV')}</p>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="space-y-4 max-w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <CheckSquare className="h-6 w-6 text-primary-600" /> Asistencia
          </h1>
          <p className="text-slate-500 text-sm">{data.beneficiarios.length} beneficiarios</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" /> Imprimir mes
          </button>
          {hayCambios && (
            <button onClick={guardar} disabled={saving} className="btn-primary flex items-center gap-2 text-sm">
              {saving ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar ({Object.keys(pendientes).length})
            </button>
          )}
        </div>
      </div>

      {/* Controles */}
      <div className="card p-4 flex flex-wrap gap-4 items-center">
        {/* Selector de año */}
        <div>
          <label className="label">Año</label>
          <select value={anio} onChange={e => setAnio(parseInt(e.target.value))} className="input w-28">
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>

        {/* Selector de mes */}
        <div className="flex items-end gap-1">
          <button onClick={prevMes} className="btn-secondary p-2"><ChevronLeft className="h-4 w-4" /></button>
          <div>
            <label className="label">Mes</label>
            <select value={mes} onChange={e => setMes(parseInt(e.target.value))} className="input w-36">
              {MESES.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <button onClick={nextMes} className="btn-secondary p-2"><ChevronRight className="h-4 w-4" /></button>
        </div>

        {/* Selector de tutor (solo admin) */}
        {isAdmin && tutores.length > 0 && (
          <div>
            <label className="label">Tutor/a</label>
            <select value={tutorId || ''} onChange={e => setTutorId(parseInt(e.target.value))} className="input">
              {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        )}

        {/* Leyenda */}
        <div className="flex gap-2 flex-wrap ml-auto">
          {Object.entries(ESTADOS).filter(([k]) => k).map(([k, v]) => (
            <span key={k} className={`text-xs font-bold px-2 py-1 rounded-lg ${v.color}`}>{v.label} {v.title}</span>
          ))}
          <span className="text-xs font-bold px-2 py-1 rounded-lg bg-rose-100 text-rose-600 border border-rose-300">× Quitar marca</span>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : data.beneficiarios.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No hay beneficiarios activos para este tutor.</p>
        </div>
      ) : (
        <>
          {/* Instrucción */}
          <p className="text-xs text-slate-500 text-center">
            Toca cada celda para cambiar el estado: <strong>P</strong>resente → <strong>A</strong>usente → <strong>J</strong>ustificada → <strong>F</strong>eriado → sin marcar.
            Pasa el cursor sobre una celda marcada y toca <strong>×</strong> para quitarla directamente.
            Luego toca <strong>Guardar</strong>.
          </p>

          {/* Tabla de asistencia con scroll horizontal */}
          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="text-xs border-collapse min-w-full">
                <thead>
                  <tr className="bg-primary-700 text-white">
                    <th className="sticky left-0 bg-primary-700 px-3 py-2 text-left font-bold min-w-[160px] z-10">
                      Beneficiario
                    </th>
                    {dias.map(d => (
                      <th key={d} className="px-1 py-1 text-center font-bold min-w-[28px] cursor-pointer hover:bg-primary-600"
                          title={`Marcar todos presentes el día ${d}`}
                          onClick={() => marcarTodosPresentes(d)}>
                        {d}
                      </th>
                    ))}
                    <th className="px-2 py-2 text-center font-bold min-w-[60px]">P</th>
                    <th className="px-2 py-2 text-center font-bold min-w-[60px]">A</th>
                    <th className="px-2 py-2 text-center font-bold min-w-[60px]">J</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.beneficiarios.map((b, idx) => {
                    const tots = totalesBen(b.id);
                    return (
                      <tr key={b.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="sticky left-0 bg-inherit px-3 py-1.5 font-medium text-slate-700 border-r border-slate-200 z-10">
                          <div className="truncate max-w-[155px]" title={`${b.first_name} ${b.last_name}`}>
                            {b.first_name} {b.last_name}
                          </div>
                          <div className="text-slate-400 font-normal text-xs">{b.code}</div>
                        </td>
                        {dias.map(d => {
                          const e = estadoCelda(b.id, d);
                          const info = ESTADOS[e] || ESTADOS[''];
                          const isPending = pendientes[`${b.id}_${d}`] !== undefined;
                          const tieneEstado = !!e;
                          return (
                            <td key={d} className="p-0.5 text-center">
                              <div className="relative group inline-block">
                                <button
                                  onClick={() => toggleCelda(b.id, d)}
                                  title={info.title}
                                  className={`w-6 h-6 rounded text-xs font-bold transition-all ${info.color} ${isPending ? 'ring-2 ring-accent-500' : ''}`}
                                >
                                  {info.label}
                                </button>
                                {tieneEstado && (
                                  <button
                                    onClick={ev => { ev.stopPropagation(); quitarMarca(b.id, d); }}
                                    title="Quitar marca"
                                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-rose-500 text-white rounded-full text-[8px] font-bold leading-none items-center justify-center hidden group-hover:flex z-20"
                                  >×</button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-2 py-1 text-center font-bold text-green-600">{tots.presente}</td>
                        <td className="px-2 py-1 text-center font-bold text-red-500">{tots.ausente}</td>
                        <td className="px-2 py-1 text-center font-bold text-yellow-600">{tots.justificada}</td>
                      </tr>
                    );
                  })}
                </tbody>
                {/* Totales por día */}
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-300">
                    <td className="sticky left-0 bg-slate-100 px-3 py-1.5 font-bold text-slate-600 border-r border-slate-200 z-10">
                      Totales presentes
                    </td>
                    {dias.map(d => {
                      const presentes = data.beneficiarios.filter(b => estadoCelda(b.id, d) === 'presente').length;
                      return (
                        <td key={d} className="px-0.5 py-1 text-center text-xs font-bold text-green-600">
                          {presentes || ''}
                        </td>
                      );
                    })}
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Botón guardar flotante si hay cambios */}
          {hayCambios && (
            <div className="fixed bottom-6 right-6 z-40">
              <button
                onClick={guardar}
                disabled={saving}
                className="btn-primary shadow-2xl flex items-center gap-2 px-6 py-3 text-base rounded-2xl"
              >
                {saving ? <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-5 w-5" />}
                Guardar {Object.keys(pendientes).length} cambio(s)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
