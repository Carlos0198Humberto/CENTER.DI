import { useState } from 'react';
import { Printer, Edit2, FileText } from 'lucide-react';

const DIAS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0'));
const MESES_ES = [
  { v: '01', l: 'enero' }, { v: '02', l: 'febrero' }, { v: '03', l: 'marzo' },
  { v: '04', l: 'abril' }, { v: '05', l: 'mayo' }, { v: '06', l: 'junio' },
  { v: '07', l: 'julio' }, { v: '08', l: 'agosto' }, { v: '09', l: 'septiembre' },
  { v: '10', l: 'octubre' }, { v: '11', l: 'noviembre' }, { v: '12', l: 'diciembre' },
];
const ANIOS = ['2025', '2026', '2027', '2028'];

function mesLabel(v) { return MESES_ES.find(m => m.v === v)?.l || v; }

const hoy = new Date();
const diaHoy = String(hoy.getDate()).padStart(2, '0');
const mesHoy = String(hoy.getMonth() + 1).padStart(2, '0');
const anioHoy = String(hoy.getFullYear());

// Primer y último día del mes anterior
const mesAnterior = hoy.getMonth() === 0 ? 12 : hoy.getMonth();
const anioMesAnterior = hoy.getMonth() === 0 ? hoy.getFullYear() - 1 : hoy.getFullYear();
const ultimoDia = new Date(anioMesAnterior, mesAnterior, 0).getDate();
const mesAnteriorStr = String(mesAnterior).padStart(2, '0');

export default function TabCartaBanco() {
  // Fecha de la carta
  const [diaCarta, setDiaCarta] = useState(diaHoy);
  const [mesCarta, setMesCarta] = useState(mesHoy);
  const [anioCarta, setAnioCarta] = useState(anioHoy);

  // Período del historial
  const [periodoDesde, setPeriodoDesde] = useState(`01 de ${mesLabel(mesAnteriorStr)} de ${anioMesAnterior}`);
  const [periodoHasta, setPeriodoHasta] = useState(`${ultimoDia} de ${mesLabel(mesAnteriorStr)} de ${anioMesAnterior}`);

  // Mes solicitado (solo texto del período)
  const [diaDesde, setDiaDesde] = useState('01');
  const [mesDesde, setMesDesde] = useState(mesAnteriorStr);
  const [anioDesde, setAnioDesde] = useState(String(anioMesAnterior));
  const [diaHasta, setDiaHasta] = useState(String(ultimoDia).padStart(2, '0'));
  const [mesHasta, setMesHasta] = useState(mesAnteriorStr);
  const [anioHasta, setAnioHasta] = useState(String(anioMesAnterior));

  const periodoDesdeStr = `${diaDesde} de ${mesLabel(mesDesde)} de ${anioDesde}`;
  const periodoHastaStr = `${diaHasta} de ${mesLabel(mesHasta)} de ${anioHasta}`;

  const imprimir = () => {
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Carta Banco Hipotecario — ${mesCarta}/${anioCarta}</title>
      <style>
        *{margin:0;padding:0;box-sizing:border-box}
        body{font-family:'Times New Roman',serif;padding:60px 72px;color:#000;font-size:14px;line-height:1.8}
        .fecha{text-align:right;margin-bottom:32px}
        .destinatario{margin-bottom:28px}
        .asunto{margin-bottom:28px;font-weight:bold;text-decoration:underline}
        p{margin-bottom:18px;text-align:justify}
        .firmas{display:flex;justify-content:space-between;margin-top:60px}
        .firma{text-align:center;width:220px}
        .firma .linea{border-top:1px solid #000;margin-bottom:8px}
        .firma .nombre{font-weight:bold;font-size:13px}
        .firma .dui{font-size:12px}
        @media print{button{display:none!important}}
      </style>
    </head><body>
      <div class="fecha">Usulután, ${diaCarta} de ${mesLabel(mesCarta)} del ${anioCarta}</div>

      <div class="destinatario">
        <p>Sres. Banco Cuscatlan.<br/>Presente.-</p>
      </div>

      <p>Sirva la presente para enviarle un cordial saludo y a la vez desearles exitosa en sus labores cotidianas.</p>

      <p>Por medio de la presente solicitamos el historial bancario <strong>desde ${periodoDesdeStr} hasta ${periodoHastaStr}</strong> de la cuenta corriente: <strong>IGLESIA APÓSTOLES Y PROFETAS DE EL SALVADOR</strong> Cta. Número: <strong>424-301-000-00283-5</strong></p>

      <p>Y autorizamos a solicitar y retirar dicho historial a la <strong>Sra. Yessenia De Los Angeles Velasquez De Marquez</strong> con DUI: <strong>01414833-1</strong> Extendido en Usulután, Usulután.</p>

      <p>Atentamente:</p>

      <button onclick="window.print()" style="margin:8px 0 24px;padding:8px 22px;background:#1e3a5f;color:white;border:none;border-radius:6px;cursor:pointer;font-size:13px;font-weight:700">Imprimir</button>

      <div class="firmas">
        <div class="firma">
          <div class="linea"></div>
          <div class="nombre">YESSENIA DE LOS ANGELES VELASQUEZ DE MARQUEZ</div>
          <div class="dui">Con DUI: 01414833-1 Extendido en Usulután, Usulután.</div>
          <div style="margin-top:8px">F_______________</div>
        </div>
        <div class="firma">
          <div class="linea"></div>
          <div class="nombre">JOSE ROBERTO CHAVARRIA</div>
          <div class="dui">Con DUI: 00216201-0 Extendido en Usulután, Usulután.</div>
          <div style="margin-top:8px">F_______________</div>
        </div>
      </div>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  const SelectDia = ({ value, onChange }) => (
    <select value={value} onChange={e => onChange(e.target.value)} className="input w-20 text-center">
      {DIAS.map(d => <option key={d} value={d}>{d}</option>)}
    </select>
  );
  const SelectMes = ({ value, onChange }) => (
    <select value={value} onChange={e => onChange(e.target.value)} className="input w-36">
      {MESES_ES.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
    </select>
  );
  const SelectAnio = ({ value, onChange }) => (
    <select value={value} onChange={e => onChange(e.target.value)} className="input w-24">
      {ANIOS.map(a => <option key={a} value={a}>{a}</option>)}
    </select>
  );

  return (
    <div className="space-y-5 max-w-3xl">
      <p className="text-sm text-slate-500 flex items-center gap-1.5">
        <Edit2 className="h-4 w-4 text-slate-400"/>
        Ajusta los campos editables y pulsa <strong>Imprimir carta</strong>.
      </p>

      {/* Panel de edición */}
      <div className="card p-5 space-y-5">
        <h4 className="font-bold text-slate-700 flex items-center gap-2">
          <Edit2 className="h-4 w-4 text-primary-600"/> Campos editables
        </h4>

        {/* Fecha de la carta */}
        <div className="space-y-2">
          <label className="label">Fecha de la carta</label>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-slate-500">Usulután,</span>
            <SelectDia value={diaCarta} onChange={setDiaCarta}/>
            <span className="text-sm text-slate-500">de</span>
            <SelectMes value={mesCarta} onChange={setMesCarta}/>
            <span className="text-sm text-slate-500">del</span>
            <SelectAnio value={anioCarta} onChange={setAnioCarta}/>
          </div>
        </div>

        {/* Período del historial */}
        <div className="space-y-3">
          <label className="label">Período del historial bancario</label>
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-slate-500 w-14">Desde:</span>
              <SelectDia value={diaDesde} onChange={setDiaDesde}/>
              <span className="text-sm text-slate-500">de</span>
              <SelectMes value={mesDesde} onChange={setMesDesde}/>
              <span className="text-sm text-slate-500">de</span>
              <SelectAnio value={anioDesde} onChange={setAnioDesde}/>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-slate-500 w-14">Hasta:</span>
              <SelectDia value={diaHasta} onChange={setDiaHasta}/>
              <span className="text-sm text-slate-500">de</span>
              <SelectMes value={mesHasta} onChange={setMesHasta}/>
              <span className="text-sm text-slate-500">de</span>
              <SelectAnio value={anioHasta} onChange={setAnioHasta}/>
            </div>
          </div>
        </div>
      </div>

      {/* Vista previa de la carta */}
      <div className="card p-8 border-2 border-slate-200 font-serif" style={{ fontFamily: "'Times New Roman', serif", lineHeight: '1.8', fontSize: '14px' }}>
        <div className="text-right mb-8 text-sm">
          Usulután, {diaCarta} de {mesLabel(mesCarta)} del {anioCarta}
        </div>

        <div className="mb-6 text-sm">
          <p>Sres. Banco Cuscatlan.</p>
          <p>Presente.-</p>
        </div>

        <p className="mb-4 text-sm text-justify">
          Sirva la presente para enviarle un cordial saludo y a la vez desearles exitosa en sus labores cotidianas.
        </p>

        <p className="mb-4 text-sm text-justify">
          Por medio de la presente solicitamos el historial bancario{' '}
          <span className="font-bold bg-yellow-100 px-1 rounded">desde {periodoDesdeStr} hasta {periodoHastaStr}</span>{' '}
          de la cuenta corriente: <strong>IGLESIA APÓSTOLES Y PROFETAS DE EL SALVADOR</strong> Cta. Número: <strong>424-301-000-00283-5</strong>
        </p>

        <p className="mb-4 text-sm text-justify">
          Y autorizamos a solicitar y retirar dicho historial a la <strong>Sra. Yessenia De Los Angeles Velasquez De Marquez</strong> con DUI: <strong>01414833-1</strong> Extendido en Usulután, Usulután.
        </p>

        <p className="mb-8 text-sm">Atentamente:</p>

        <div className="flex justify-between mt-12">
          <div className="text-center w-52">
            <div className="border-t border-slate-800 mb-2"></div>
            <p className="text-xs font-bold">YESSENIA DE LOS ANGELES VELASQUEZ DE MARQUEZ</p>
            <p className="text-xs text-slate-500">Con DUI: 01414833-1 Extendido en Usulután, Usulután.</p>
            <p className="text-xs mt-1">F_______________</p>
          </div>
          <div className="text-center w-52">
            <div className="border-t border-slate-800 mb-2"></div>
            <p className="text-xs font-bold">JOSE ROBERTO CHAVARRIA</p>
            <p className="text-xs text-slate-500">Con DUI: 00216201-0 Extendido en Usulután, Usulután.</p>
            <p className="text-xs mt-1">F_______________</p>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button onClick={imprimir} className="btn-primary flex items-center gap-2">
          <Printer className="h-4 w-4"/> Imprimir carta
        </button>
      </div>
    </div>
  );
}
