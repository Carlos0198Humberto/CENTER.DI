import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { Gift, MessageCircle, Printer, ChevronLeft, ChevronRight, Check } from 'lucide-react';

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MESES_CORTO = ['','Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

function calcEdad(birth_date) {
  if (!birth_date) return null;
  const hoy = new Date();
  const nac = new Date(birth_date);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return edad;
}

function diaDelMes(birth_date) {
  if (!birth_date) return '';
  return new Date(birth_date + 'T12:00:00').getUTCDate();
}

function whatsappUrl(phone, nombre, mes, dia, edad) {
  if (!phone) return null;
  const num = phone.replace(/\D/g, '');
  const full = num.length === 8 ? `503${num}` : num;
  const msg = encodeURIComponent(
    `¡Hola! Le informamos que el CDI Centro de Desarrollo Integral tiene el gusto de invitarle ` +
    `a celebrar el cumpleaños de ${nombre}, quien cumple ${edad} años el ${dia} de ${MESES[mes]}. ` +
    `Los esperamos con mucho cariño. — CDI ES-0030`
  );
  return `https://wa.me/${full}?text=${msg}`;
}

export default function Cumpleanos() {
  const { user } = useAuth();
  const hoy = new Date();
  const [mesBase, setMesBase] = useState(hoy.getMonth() + 1);
  const [modo, setModo] = useState('mensual'); // 'mensual' | 'varios'
  const [mesesSel, setMesesSel] = useState(() => {
    const m = hoy.getMonth() + 1;
    return [m, m % 12 + 1, (m + 1) % 12 + 1];
  });
  const [lista, setLista] = useState([]);
  const [loading, setLoading] = useState(false);

  const mesesBuscar = modo === 'mensual' ? [mesBase] : mesesSel;

  const load = async () => {
    setLoading(true);
    try {
      const resultados = await Promise.all(
        mesesBuscar.map(m => api.get(`/beneficiaries/cumpleanos?mes=${m}&periodo=mensual`))
      );
      const todos = resultados.flat();
      // Deduplicar por id
      const map = {};
      for (const b of todos) map[b.id] = b;
      setLista(Object.values(map));
    } catch {
      toast.error('Error al cargar cumpleaños.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [mesBase, modo, mesesSel.join(',')]);

  const prevMes = () => setMesBase(m => m === 1 ? 12 : m - 1);
  const nextMes = () => setMesBase(m => m === 12 ? 1 : m + 1);

  const toggleMesSel = (m) => {
    setMesesSel(prev => {
      if (prev.includes(m)) {
        if (prev.length <= 1) return prev;
        return prev.filter(x => x !== m);
      } else {
        if (prev.length >= 6) return prev;
        return [...prev, m].sort((a, b) => a - b);
      }
    });
  };

  const generarInvitacion = async (ben) => {
    try {
      await api.post('/constancias/generar', {
        beneficiario_id: ben.id,
        tipo: 'invitacion',
        motivo: `Celebración de cumpleaños — ${diaDelMes(ben.birth_date)} de ${MESES[parseInt(ben.mes_nac)]}.`,
      });
      toast.success('Invitación generada en el expediente.');
    } catch {
      toast.error('Error al generar la invitación.');
    }
  };

  // Ordenar por mes_nac, dia_nac
  const listaSorted = [...lista].sort((a, b) => {
    const ma = parseInt(a.mes_nac) || 0, mb = parseInt(b.mes_nac) || 0;
    if (ma !== mb) return ma - mb;
    return (parseInt(a.dia_nac) || 0) - (parseInt(b.dia_nac) || 0);
  });

  // Agrupar por mes
  const porMes = listaSorted.reduce((acc, b) => {
    const m = parseInt(b.mes_nac);
    if (!m) return acc;
    if (!acc[m]) acc[m] = [];
    acc[m].push(b);
    return acc;
  }, {});

  const imprimir = () => {
    const tituloMeses = mesesBuscar.map(m => MESES[m]).join(', ');
    // Agrupar para impresión
    const seccionesMes = Object.entries(
      listaSorted.reduce((acc, b) => {
        const m = parseInt(b.mes_nac);
        if (!m) return acc;
        if (!acc[m]) acc[m] = [];
        acc[m].push(b);
        return acc;
      }, {})
    ).sort(([a], [b]) => Number(a) - Number(b));

    const rows = seccionesMes.map(([m, bens]) => {
      const encabezado = `<tr><td colspan="5" style="background:#be185d;color:white;font-weight:bold;padding:6px 8px;font-size:13px">${MESES[parseInt(m)]} — ${bens.length} cumpleaños</td></tr>`;
      const filas = bens.map(b => {
        const edad = calcEdad(b.birth_date);
        const dia = diaDelMes(b.birth_date);
        return `<tr>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:center">${dia}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-weight:600">${b.first_name} ${b.last_name}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;color:#64748b">${b.code}</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;text-align:center;color:#be185d;font-weight:bold">${edad !== null ? edad + 1 : '?'} años</td>
          <td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;color:#64748b">${b.tutor_nombre || ''}</td>
        </tr>`;
      }).join('');
      return encabezado + filas;
    }).join('');

    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Cumpleaños — ${tituloMeses}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #1e293b; }
        h2 { color: #1e3a5f; margin: 0 0 2px 0; }
        h3 { color: #be185d; margin: 2px 0 12px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { background: #1e3a5f; color: white; padding: 8px; text-align: left; }
        tr:hover { background: #f8fafc; }
        .footer { margin-top: 16px; font-size: 11px; color: #64748b; }
        @media print { button { display: none !important; } }
      </style>
    </head><body>
      <h2>Centro de Desarrollo Integral — CDI ES-0030</h2>
      <h3>Cumpleaños — ${tituloMeses}</h3>
      <button onclick="window.print()" style="margin-bottom:14px;padding:7px 18px;background:#1e3a5f;color:white;border:none;border-radius:4px;cursor:pointer;font-size:13px">🖨️ Imprimir</button>
      <table>
        <thead>
          <tr>
            <th style="width:50px">Día</th>
            <th>Nombre</th>
            <th>Código</th>
            <th style="width:80px;text-align:center">Cumple</th>
            <th>Tutor/a</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="footer">Total: ${listaSorted.length} beneficiario(s) · Generado: ${new Date().toLocaleDateString('es-SV')}</div>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.focus(), 300);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Gift className="h-6 w-6 text-rose-500" /> Cumpleaños
          </h1>
          <p className="text-slate-500 text-sm">{lista.length} beneficiario(s) encontrado(s)</p>
        </div>
        {lista.length > 0 && (
          <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" /> Imprimir listado
          </button>
        )}
      </div>

      {/* Resumen chips por mes */}
      {lista.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          {Object.entries(porMes).sort(([a],[b]) => Number(a)-Number(b)).map(([m, bens]) => (
            <div key={m} className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-3 py-1.5">
              <span className="text-xs font-bold text-rose-700">{MESES[parseInt(m)]}</span>
              <span className="bg-rose-500 text-white text-xs font-extrabold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1">
                {bens.length}
              </span>
            </div>
          ))}
          {mesesBuscar.length > 1 && (
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-300 rounded-xl px-3 py-1.5 ml-1">
              <span className="text-xs font-bold text-slate-600">Total</span>
              <span className="bg-slate-600 text-white text-xs font-extrabold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1">
                {lista.length}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Controles */}
      <div className="card p-4 space-y-3">
        {/* Modo toggle */}
        <div className="flex items-center gap-2 bg-slate-100 rounded-xl p-1 w-fit">
          {[['mensual','Un mes'],['varios','Varios meses']].map(([v,l]) => (
            <button key={v} onClick={() => setModo(v)}
              className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${modo === v ? 'bg-white shadow text-primary-700' : 'text-slate-500 hover:text-slate-700'}`}>
              {l}
            </button>
          ))}
        </div>

        {/* Modo un mes */}
        {modo === 'mensual' && (
          <div className="flex items-center gap-2">
            <button onClick={prevMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="text-lg font-bold text-slate-800 w-36 text-center">{MESES[mesBase]}</span>
            <button onClick={nextMes} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* Modo varios meses */}
        {modo === 'varios' && (
          <div>
            <p className="text-xs text-slate-500 mb-2">Selecciona los meses que quieres ver (hasta 6):</p>
            <div className="flex flex-wrap gap-2">
              {MESES.slice(1).map((nombre, i) => {
                const m = i + 1;
                const sel = mesesSel.includes(m);
                return (
                  <button key={m} onClick={() => toggleMesSel(m)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all flex items-center gap-1 ${
                      sel ? 'bg-rose-500 text-white border-rose-500 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-rose-300'
                    }`}
                  >
                    {sel && <Check className="h-3 w-3" />}
                    {nombre}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400 mt-1">{mesesSel.length} mes(es) seleccionado(s)</p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : lista.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Gift className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p>No hay cumpleaños registrados para el período seleccionado.</p>
          <p className="text-sm mt-1">Los beneficiarios necesitan fecha de nacimiento registrada.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(porMes).sort(([a],[b]) => Number(a) - Number(b)).map(([m, bens]) => (
            <div key={m}>
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-rose-500 text-white rounded-xl px-4 py-2 text-sm font-black shadow-sm">
                  {MESES[parseInt(m)]}
                </div>
                <span className="text-sm text-slate-500">{bens.length} cumpleaños</span>
              </div>
              <div className="card overflow-hidden divide-y divide-slate-100">
                {bens.map(b => {
                  const edad = calcEdad(b.birth_date);
                  const cumple = edad !== null ? edad + 1 : '?';
                  const dia = diaDelMes(b.birth_date);
                  const mesNac = parseInt(b.mes_nac);
                  const waUrl = whatsappUrl(b.whatsapp || b.phone, `${b.first_name} ${b.last_name}`, mesNac, dia, cumple);
                  return (
                    <div key={b.id} className="p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors">
                      <div className="bg-rose-500 text-white rounded-xl w-11 h-11 flex flex-col items-center justify-center flex-shrink-0 shadow-sm">
                        <span className="text-xs font-semibold opacity-80">{MESES_CORTO[mesNac]}</span>
                        <span className="text-xl font-extrabold leading-none">{dia}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-800 truncate">{b.first_name} {b.last_name}</p>
                        <p className="text-xs text-slate-500">{b.code} · Cumple <span className="font-semibold text-rose-600">{cumple} años</span></p>
                        {b.tutor_nombre && <p className="text-xs text-slate-400">Tutor/a: {b.tutor_nombre}</p>}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {waUrl && (
                          <a href={waUrl} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 bg-green-500 hover:bg-green-600 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-colors shadow-sm">
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </a>
                        )}
                        <button onClick={() => generarInvitacion(b)}
                          className="flex items-center gap-1.5 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-colors shadow-sm">
                          <Gift className="h-3.5 w-3.5" /> Invitación
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
