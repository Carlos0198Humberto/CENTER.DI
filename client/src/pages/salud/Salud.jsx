/**
 * Módulo Salud – Centro Integral de Salud
 * Visible para: psicologa, nutricionista, doctora, laboratorista, directora, patrocinio, superadmin
 *
 * Las 4 profesionales de salud ven y gestionan los MISMOS beneficiarios.
 * Cada tarjeta muestra medallas indicando qué tipo de atención ha recibido el beneficiario.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  Stethoscope, ClipboardList, Search, Plus, Printer, X, Save,
  Upload, Eye, CheckCircle2, Circle, User, ChevronDown, RefreshCw,
  Camera, Pill, Ruler, Weight, Thermometer, HeartPulse, FileText,
  AlertCircle, Baby, Pencil, Brain, Apple, History, FlaskConical,
  Activity, ShieldCheck, UserPlus, Trash2,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio',
               'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const AÑOS = Array.from({ length: 11 }, (_, i) => 2027 + i);

// Definición de medallas por tipo de servicio
const MEDALLAS = [
  {
    key: 'consulta',
    label: 'Consulta Médica',
    icon: Stethoscope,
    color: 'bg-blue-500',
    border: 'border-blue-400',
    text: 'text-blue-700',
    bg: 'bg-blue-50',
    badgeBg: 'bg-blue-100 text-blue-700',
    tooltip: 'Ha tenido consulta médica',
  },
  {
    key: 'chequeo',
    label: 'Chequeo Médico',
    icon: ClipboardList,
    color: 'bg-emerald-500',
    border: 'border-emerald-400',
    text: 'text-emerald-700',
    bg: 'bg-emerald-50',
    badgeBg: 'bg-emerald-100 text-emerald-700',
    tooltip: 'Tiene chequeo médico registrado',
  },
  {
    key: 'psicologia',
    label: 'Psicología',
    icon: Brain,
    color: 'bg-purple-500',
    border: 'border-purple-400',
    text: 'text-purple-700',
    bg: 'bg-purple-50',
    badgeBg: 'bg-purple-100 text-purple-700',
    tooltip: 'Ha recibido atención psicológica',
  },
  {
    key: 'nutricion',
    label: 'Nutrición',
    icon: Apple,
    color: 'bg-orange-500',
    border: 'border-orange-400',
    text: 'text-orange-700',
    bg: 'bg-orange-50',
    badgeBg: 'bg-orange-100 text-orange-700',
    tooltip: 'Ha recibido atención nutricional',
  },
  {
    key: 'laboratorio',
    label: 'Laboratorio',
    icon: FlaskConical,
    color: 'bg-rose-500',
    border: 'border-rose-400',
    text: 'text-rose-700',
    bg: 'bg-rose-50',
    badgeBg: 'bg-rose-100 text-rose-700',
    tooltip: 'Tiene exámenes de laboratorio',
  },
];

// Info de rol del usuario actual
const ROL_INFO = {
  doctora:       { label: 'Doctora',        color: 'bg-blue-600',   icon: Stethoscope, desc: 'Consultas médicas y chequeos' },
  laboratorista: { label: 'Laboratorista',  color: 'bg-rose-600',   icon: FlaskConical, desc: 'Exámenes de laboratorio' },
  psicologa:     { label: 'Psicóloga',      color: 'bg-purple-600', icon: Brain, desc: 'Atención psicológica' },
  nutricionista: { label: 'Nutricionista',  color: 'bg-orange-600', icon: Apple, desc: 'Atención nutricional' },
  directora:     { label: 'Directora',      color: 'bg-slate-600',  icon: ShieldCheck, desc: 'Supervisión general' },
  patrocinio:    { label: 'Patrocinio',     color: 'bg-slate-600',  icon: ShieldCheck, desc: 'Supervisión general' },
  superadmin:    { label: 'SuperAdmin',     color: 'bg-slate-700',  icon: ShieldCheck, desc: 'Acceso total' },
};

// Colores por grupo de edad
const GRUPO_COLORS = {
  '3-5 años':   { bg: 'bg-emerald-50',  border: 'border-emerald-300', badge: 'bg-emerald-100 text-emerald-700', dot: 'text-emerald-500' },
  '6-8 años':   { bg: 'bg-teal-50',     border: 'border-teal-300',    badge: 'bg-teal-100 text-teal-700',       dot: 'text-teal-500' },
  '9-11 años':  { bg: 'bg-blue-50',     border: 'border-blue-300',    badge: 'bg-blue-100 text-blue-700',       dot: 'text-blue-500' },
  '12-14 años': { bg: 'bg-purple-50',   border: 'border-purple-300',  badge: 'bg-purple-100 text-purple-700',   dot: 'text-purple-500' },
  '15-18 años': { bg: 'bg-orange-50',   border: 'border-orange-300',  badge: 'bg-orange-100 text-orange-700',   dot: 'text-orange-500' },
  '19-22 años': { bg: 'bg-rose-50',     border: 'border-rose-300',    badge: 'bg-rose-100 text-rose-700',       dot: 'text-rose-500' },
};

function getGrupoColor(grupo) {
  if (!grupo) return { bg: 'bg-slate-50', border: 'border-slate-200', badge: 'bg-slate-100 text-slate-600', dot: 'text-slate-400' };
  const key = Object.keys(GRUPO_COLORS).find(k =>
    grupo?.toLowerCase().includes(k.replace(' años','').toLowerCase())
  );
  return GRUPO_COLORS[key] || { bg: 'bg-slate-50', border: 'border-slate-200', badge: 'bg-slate-100 text-slate-600', dot: 'text-slate-400' };
}

// ─── Medallas del beneficiario ────────────────────────────────────────────────
function MedallasBadges({ medallas }) {
  if (!medallas) return null;
  const activas = MEDALLAS.filter(m => medallas[m.key] === 1);
  if (activas.length === 0) return (
    <div className="flex items-center gap-1 mt-1.5">
      <span className="text-[10px] text-slate-400 italic">Sin registros de salud aún</span>
    </div>
  );
  return (
    <div className="flex flex-wrap gap-1 mt-1.5">
      {activas.map(m => {
        const Icon = m.icon;
        return (
          <span
            key={m.key}
            title={m.tooltip}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${m.badgeBg}`}
          >
            <Icon className="h-2.5 w-2.5" />
            {m.label}
          </span>
        );
      })}
    </div>
  );
}

// ─── Modal Laboratorio (para laboratorista) ────────────────────────────────────
function ModalLaboratorio({ beneficiario, existente, onClose, onSaved }) {
  const hoy = new Date();
  const [form, setForm] = useState(() => ({
    examen_sangre:      existente?.examen_sangre === 1 || false,
    examen_orina:       existente?.examen_orina === 1 || false,
    examen_hemoglobina: existente?.examen_hemoglobina === 1 || false,
    examen_heces:       existente?.examen_heces === 1 || false,
    examen_colesterol:  existente?.examen_colesterol === 1 || false,
    examen_glucosa:     existente?.examen_glucosa === 1 || false,
    examen_otro:        existente?.examen_otro || '',
    observaciones:      existente?.observaciones || '',
    anio:               existente?.anio || hoy.getFullYear(),
    mes:                existente?.mes || (hoy.getMonth() + 1),
  }));
  const [saving, setSaving] = useState(false);

  // 3 principales + personalizados
  const examenesPrincipales = [
    { key: 'examen_sangre',      label: 'Sangre',       color: 'rose' },
    { key: 'examen_orina',       label: 'Orina',        color: 'yellow' },
    { key: 'examen_hemoglobina', label: 'Hemoglobina',  color: 'red' },
  ];
  const examenesExtra = [
    { key: 'examen_heces',      label: 'Heces' },
    { key: 'examen_colesterol', label: 'Colesterol' },
    { key: 'examen_glucosa',    label: 'Glucosa' },
  ];

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('beneficiario_id', beneficiario.id);
      fd.append('anio', form.anio);
      fd.append('mes', form.mes);
      [...examenesPrincipales, ...examenesExtra].forEach(e => fd.append(e.key, form[e.key] ? '1' : '0'));
      fd.append('examen_otro', form.examen_otro || '');
      fd.append('observaciones', form.observaciones || '');
      if (existente) {
        await api.upload(`/salud/chequeos/${existente.id}`, fd);
      } else {
        await api.upload('/salud/chequeos', fd);
      }
      toast.success('Examen registrado correctamente');
      onSaved();
      onClose();
    } catch (e) {
      toast.error('Error al guardar examen');
    } finally {
      setSaving(false);
    }
  };

  const colorMap = { rose: 'bg-rose-50 border-rose-400 text-rose-700', yellow: 'bg-yellow-50 border-yellow-400 text-yellow-700', red: 'bg-red-50 border-red-400 text-red-700' };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-rose-600" />
            Examen de Laboratorio
          </h2>
          <button onClick={onClose}><X className="h-5 w-5 text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-5">
          {/* Datos del beneficiario (solo lectura) */}
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex gap-3 items-center">
            <FlaskConical className="h-8 w-8 text-rose-500 flex-shrink-0" />
            <div>
              <div className="font-bold text-slate-800">{beneficiario.first_name} {beneficiario.last_name}</div>
              <div className="text-xs text-slate-500">Código: <span className="font-semibold text-slate-700">{beneficiario.code}</span> · {beneficiario.edad ?? '?'} años · {beneficiario.grupo_edad}</div>
            </div>
          </div>

          {/* Fecha */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Año</label>
              <select className="input" value={form.anio} onChange={e => setForm({...form, anio: e.target.value})}>
                {Array.from({ length: 11 }, (_, i) => 2027 + i).map(y => <option key={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Mes</label>
              <select className="input" value={form.mes} onChange={e => setForm({...form, mes: e.target.value})}>
                {MESES.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
              </select>
            </div>
          </div>

          {/* 3 exámenes principales */}
          <div>
            <label className="label mb-2 flex items-center gap-1">
              <FlaskConical className="h-4 w-4 text-rose-500" /> Exámenes principales
            </label>
            <div className="grid grid-cols-3 gap-2">
              {examenesPrincipales.map(({ key, label, color }) => (
                <button
                  key={key} type="button"
                  onClick={() => setForm({ ...form, [key]: !form[key] })}
                  className={`flex flex-col items-center gap-1.5 px-3 py-3 rounded-xl border-2 text-sm font-bold transition-all ${
                    form[key]
                      ? colorMap[color]
                      : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {form[key]
                    ? <CheckCircle2 className="h-5 w-5" />
                    : <Circle className="h-5 w-5 text-slate-300" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Exámenes adicionales */}
          <div>
            <label className="label mb-2">Exámenes adicionales</label>
            <div className="grid grid-cols-3 gap-2">
              {examenesExtra.map(({ key, label }) => (
                <button
                  key={key} type="button"
                  onClick={() => setForm({ ...form, [key]: !form[key] })}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 text-xs font-medium transition-all ${
                    form[key]
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {form[key]
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0" />
                    : <Circle className="h-3.5 w-3.5 text-slate-300 flex-shrink-0" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Examen personalizado */}
          <div>
            <label className="label">Otro examen (personalizado)</label>
            <input className="input" placeholder="Ej: Tipificación, VIH, etc..." value={form.examen_otro}
              onChange={e => setForm({...form, examen_otro: e.target.value})} />
          </div>

          {/* Observaciones */}
          <div>
            <label className="label">Observaciones / Resultados</label>
            <textarea className="input" rows={3} placeholder="Anota resultados o comentarios relevantes..."
              value={form.observaciones}
              onChange={e => setForm({...form, observaciones: e.target.value})} />
          </div>

          <div className="flex gap-2 justify-end">
            <button onClick={onClose} className="btn-secondary">Cancelar</button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar Examen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Chequeo Médico ─────────────────────────────────────────────────────
function ModalChequeo({ beneficiario, existente, onClose, onSaved }) {
  const hoy = new Date();
  const [form, setForm] = useState(() => ({
    examen_sangre:      existente?.examen_sangre === 1 || false,
    examen_orina:       existente?.examen_orina === 1 || false,
    examen_hemoglobina: existente?.examen_hemoglobina === 1 || false,
    examen_heces:       existente?.examen_heces === 1 || false,
    examen_colesterol:  existente?.examen_colesterol === 1 || false,
    examen_glucosa:     existente?.examen_glucosa === 1 || false,
    examen_otro:        existente?.examen_otro || '',
    observaciones:      existente?.observaciones || '',
    anio:               existente?.anio || hoy.getFullYear(),
    mes:                existente?.mes || (hoy.getMonth() + 1),
  }));
  const [foto, setFoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  const examenes = [
    { key: 'examen_sangre',      label: 'Examen de Sangre' },
    { key: 'examen_orina',       label: 'Examen de Orina' },
    { key: 'examen_hemoglobina', label: 'Hemoglobina' },
    { key: 'examen_heces',       label: 'Examen de Heces' },
    { key: 'examen_colesterol',  label: 'Colesterol' },
    { key: 'examen_glucosa',     label: 'Glucosa' },
  ];

  const handleSubmit = async () => {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('beneficiario_id', beneficiario.id);
      fd.append('anio', form.anio);
      fd.append('mes', form.mes);
      examenes.forEach(e => fd.append(e.key, form[e.key] ? '1' : '0'));
      fd.append('examen_otro', form.examen_otro || '');
      fd.append('observaciones', form.observaciones || '');
      if (foto) fd.append('foto', foto);
      if (existente) {
        await api.upload(`/salud/chequeos/${existente.id}`, fd);
      } else {
        await api.upload('/salud/chequeos', fd);
      }
      toast.success('Chequeo guardado correctamente');
      onSaved();
      onClose();
    } catch (e) {
      toast.error('Error al guardar chequeo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-emerald-600" />
            Chequeo Médico — {beneficiario.first_name} {beneficiario.last_name}
          </h2>
          <button onClick={onClose}><X className="h-5 w-5 text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Año</label>
              <select className="input" value={form.anio} onChange={e => setForm({...form, anio: e.target.value})}>
                {AÑOS.map(y => <option key={y}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Mes</label>
              <select className="input" value={form.mes} onChange={e => setForm({...form, mes: e.target.value})}>
                {MESES.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="label mb-2">Exámenes entregados</label>
            <div className="grid grid-cols-2 gap-2">
              {examenes.map(({ key, label }) => (
                <button
                  key={key} type="button"
                  onClick={() => setForm({ ...form, [key]: !form[key] })}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all ${
                    form[key]
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {form[key]
                    ? <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    : <Circle className="h-4 w-4 text-slate-300 flex-shrink-0" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Otro examen</label>
            <input className="input" placeholder="Descripción..." value={form.examen_otro}
              onChange={e => setForm({...form, examen_otro: e.target.value})} />
          </div>
          <div>
            <label className="label">Observaciones</label>
            <textarea className="input" rows={3} value={form.observaciones}
              onChange={e => setForm({...form, observaciones: e.target.value})} />
          </div>

          <div>
            <label className="label">Foto de consulta (respaldo)</label>
            <div onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:border-emerald-400 transition-colors">
              {foto ? (
                <p className="text-sm text-emerald-700 font-semibold">{foto.name}</p>
              ) : existente?.foto_path ? (
                <p className="text-sm text-emerald-600">Ya tiene foto — subir nueva la reemplaza</p>
              ) : (
                <div className="text-slate-400 text-sm"><Camera className="h-6 w-6 mx-auto mb-1" />Toca para seleccionar</div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => setFoto(e.target.files[0])} />
          </div>

          <div className="flex gap-2 justify-end">
            <button onClick={onClose} className="btn-secondary">Cancelar</button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Consulta Médica ────────────────────────────────────────────────────
function ModalConsulta({ beneficiario, existente, onClose, onSaved }) {
  const hoy = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    fecha: hoy, peso_kg: '', talla_cm: '', temperatura: '', presion_arterial: '',
    diagnostico: '', medicamentos: '', recomendaciones: '', proxima_consulta: '',
    ...(existente || {}),
  });
  const [foto, setFoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  const handleSubmit = async () => {
    if (!form.fecha) { toast.error('La fecha es requerida'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('beneficiario_id', beneficiario.id);
      Object.entries(form).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v); });
      if (foto) fd.append('foto_comprobante', foto);
      if (existente) {
        await api.upload(`/salud/consultas/${existente.id}`, fd);
      } else {
        await api.upload('/salud/consultas', fd);
      }
      toast.success('Consulta guardada correctamente');
      onSaved();
      onClose();
    } catch (e) {
      toast.error('Error al guardar consulta');
    } finally {
      setSaving(false);
    }
  };

  const imprimir = () => {
    const ben = beneficiario;
    const win = window.open('', '_blank', 'width=750,height=700');
    win.document.write(`<!DOCTYPE html><html><head>
      <meta charset="UTF-8"/><title>Receta · ${ben.code}</title>
      <style>*{box-sizing:border-box;margin:0;padding:0}
        body{font-family:Arial,sans-serif;padding:30px;color:#222}
        .header{display:flex;align-items:center;gap:16px;border-bottom:3px solid #1e40af;padding-bottom:16px;margin-bottom:20px}
        .logo-box{width:60px;height:60px;background:#1e40af;border-radius:12px;display:flex;align-items:center;justify-content:center;color:white;font-weight:900;font-size:14px;flex-shrink:0}
        .org{color:#1e40af;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase}
        h1{font-size:20px;font-weight:900;color:#1e40af;margin:0}
        .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px;background:#f0f4ff;padding:14px;border-radius:10px}
        .field label{font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px}
        .field p{font-size:13px;font-weight:600;color:#1e293b;margin-top:2px}
        .section{margin-bottom:16px}
        .section h3{font-size:11px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px}
        .section p{font-size:13px;color:#334155;white-space:pre-wrap;background:#f8fafc;padding:10px;border-radius:8px;min-height:40px}
        .footer{margin-top:30px;border-top:2px solid #e2e8f0;padding-top:14px;display:flex;justify-content:space-between;font-size:11px;color:#94a3b8}
        @media print{body{padding:20px}.no-print{display:none}}
      </style></head><body>
      <div class="header">
        <div class="logo-box">CDI</div>
        <div><p class="org">Centro de Desarrollo Integral · Sueño de Amor · IEAPES</p><h1>Receta Médica</h1></div>
      </div>
      <div class="info-grid">
        <div class="field"><label>Código</label><p>${ben.code || '—'}</p></div>
        <div class="field"><label>Nombre</label><p>${ben.first_name} ${ben.last_name}</p></div>
        <div class="field"><label>Fecha consulta</label><p>${form.fecha || '—'}</p></div>
        <div class="field"><label>Próxima consulta</label><p>${form.proxima_consulta || '—'}</p></div>
        <div class="field"><label>Peso</label><p>${form.peso_kg ? form.peso_kg+' kg' : '—'}</p></div>
        <div class="field"><label>Talla</label><p>${form.talla_cm ? form.talla_cm+' cm' : '—'}</p></div>
        ${form.temperatura ? `<div class="field"><label>Temperatura</label><p>${form.temperatura} °C</p></div>` : ''}
        ${form.presion_arterial ? `<div class="field"><label>Presión arterial</label><p>${form.presion_arterial}</p></div>` : ''}
      </div>
      ${form.diagnostico ? `<div class="section"><h3>Diagnóstico</h3><p>${form.diagnostico}</p></div>` : ''}
      ${form.medicamentos ? `<div class="section"><h3>Medicamentos recetados</h3><p>${form.medicamentos}</p></div>` : ''}
      ${form.recomendaciones ? `<div class="section"><h3>Recomendaciones</h3><p>${form.recomendaciones}</p></div>` : ''}
      <div class="footer"><span>CENTER.DI · CDI Sueño de Amor · IEAPES</span><span>Generado: ${new Date().toLocaleDateString('es-SV')}</span></div>
      <script>window.onload=()=>{window.print()}</script></body></html>`);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-blue-600" />
            Consulta Médica — {beneficiario.first_name} {beneficiario.last_name}
            <span className="text-xs text-slate-400 font-normal">({beneficiario.code})</span>
          </h2>
          <div className="flex gap-2">
            <button onClick={imprimir} className="btn-secondary text-xs flex items-center gap-1 py-1.5">
              <Printer className="h-3.5 w-3.5" /> Imprimir
            </button>
            <button onClick={onClose}><X className="h-5 w-5 text-slate-400" /></button>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="label">Fecha consulta *</label>
              <input type="date" className="input" value={form.fecha}
                onChange={e => setForm({...form, fecha: e.target.value})} />
            </div>
            <div>
              <label className="label flex items-center gap-1"><Weight className="h-3.5 w-3.5" />Peso (kg)</label>
              <input type="number" step="0.1" className="input" placeholder="ej: 25.5" value={form.peso_kg}
                onChange={e => setForm({...form, peso_kg: e.target.value})} />
            </div>
            <div>
              <label className="label flex items-center gap-1"><Ruler className="h-3.5 w-3.5" />Talla (cm)</label>
              <input type="number" step="0.1" className="input" placeholder="ej: 115" value={form.talla_cm}
                onChange={e => setForm({...form, talla_cm: e.target.value})} />
            </div>
            <div>
              <label className="label flex items-center gap-1"><Thermometer className="h-3.5 w-3.5" />Temperatura (°C)</label>
              <input type="number" step="0.1" className="input" placeholder="ej: 36.5" value={form.temperatura}
                onChange={e => setForm({...form, temperatura: e.target.value})} />
            </div>
            <div>
              <label className="label flex items-center gap-1"><HeartPulse className="h-3.5 w-3.5" />Presión arterial</label>
              <input className="input" placeholder="ej: 120/80" value={form.presion_arterial}
                onChange={e => setForm({...form, presion_arterial: e.target.value})} />
            </div>
            <div>
              <label className="label">Próxima consulta</label>
              <input type="date" className="input" value={form.proxima_consulta}
                onChange={e => setForm({...form, proxima_consulta: e.target.value})} />
            </div>
          </div>

          <div>
            <label className="label flex items-center gap-1"><AlertCircle className="h-3.5 w-3.5" />Diagnóstico</label>
            <textarea className="input" rows={2} value={form.diagnostico}
              onChange={e => setForm({...form, diagnostico: e.target.value})} />
          </div>
          <div>
            <label className="label flex items-center gap-1"><Pill className="h-3.5 w-3.5" />Medicamentos recetados</label>
            <textarea className="input" rows={3} placeholder="Nombre, dosis, frecuencia..." value={form.medicamentos}
              onChange={e => setForm({...form, medicamentos: e.target.value})} />
          </div>
          <div>
            <label className="label">Recomendaciones</label>
            <textarea className="input" rows={2} value={form.recomendaciones}
              onChange={e => setForm({...form, recomendaciones: e.target.value})} />
          </div>

          <div>
            <label className="label flex items-center gap-1"><Camera className="h-3.5 w-3.5" />Foto comprobante medicamento</label>
            <div onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:border-blue-400 transition-colors">
              {foto ? (
                <p className="text-sm text-blue-700 font-semibold">{foto.name}</p>
              ) : existente?.foto_comprobante_path ? (
                <p className="text-sm text-emerald-600">Ya tiene foto — subir nueva la reemplaza</p>
              ) : (
                <div className="text-slate-400 text-sm"><Upload className="h-6 w-6 mx-auto mb-1" />Toca para seleccionar</div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => setFoto(e.target.files[0])} />
          </div>

          <div className="flex gap-2 justify-end">
            <button onClick={onClose} className="btn-secondary">Cancelar</button>
            <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
              <Printer className="h-4 w-4" /> Imprimir receta
            </button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Historial Completo ─────────────────────────────────────────────────
function ModalHistorial({ beneficiario, medallas, onClose, onChequeo, onConsulta }) {
  const [historial, setHistorial] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const esRolSalud = ['doctora','laboratorista','psicologa','nutricionista','superadmin','directora','patrocinio'].includes(user?.role);

  useEffect(() => {
    api.get(`/salud/historial/${beneficiario.id}`)
      .then(setHistorial)
      .catch(() => toast.error('Error al cargar historial'))
      .finally(() => setLoading(false));
  }, [beneficiario.id]);

  const seccion = (titulo, colorClass, icon, items, renderItem) => (
    <div className="mb-5">
      <div className={`flex items-center gap-2 mb-2 pb-1.5 border-b ${colorClass}`}>
        {icon}
        <span className="font-bold text-sm text-slate-700">{titulo}</span>
        <span className="ml-auto bg-slate-200 text-slate-600 text-xs font-bold rounded-full px-2 py-0.5">
          {items?.length || 0}
        </span>
      </div>
      {!items?.length ? (
        <p className="text-xs text-slate-400 pl-1 italic">Sin registros aún</p>
      ) : (
        <div className="space-y-2">{items.map(renderItem)}</div>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] flex flex-col" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="font-extrabold text-slate-800 flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-600" />
              Historial Integral de Salud
            </h2>
            <p className="text-sm text-slate-500 truncate">
              {beneficiario.first_name} {beneficiario.last_name}
              <span className="text-slate-400"> · {beneficiario.code}</span>
            </p>
            {/* Medallas en el historial */}
            <MedallasBadges medallas={medallas} />
          </div>
          <button onClick={onClose} className="ml-3 p-2 rounded-xl hover:bg-slate-100 transition-colors flex-shrink-0">
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        {/* Botones de acción rápida (solo roles de salud) */}
        {esRolSalud && (
          <div className="flex gap-2 px-5 py-3 bg-slate-50 border-b flex-wrap">
            {['doctora','laboratorista','superadmin','directora','patrocinio'].includes(user?.role) && (
              <>
                <button
                  onClick={() => { onChequeo(beneficiario); onClose(); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors"
                >
                  <ClipboardList className="h-3.5 w-3.5" /> Nuevo Chequeo
                </button>
                <button
                  onClick={() => { onConsulta(beneficiario); onClose(); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
                >
                  <Stethoscope className="h-3.5 w-3.5" /> Nueva Consulta
                </button>
              </>
            )}
            {['psicologa','nutricionista','superadmin','directora','patrocinio'].includes(user?.role) && (
              <a href="/intervenciones" className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold hover:bg-purple-700 transition-colors">
                <Brain className="h-3.5 w-3.5" /> Ir a Intervenciones
              </a>
            )}
          </div>
        )}

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5">
          {loading ? (
            <div className="flex justify-center py-10 text-slate-400">
              <RefreshCw className="h-5 w-5 animate-spin mr-2" /> Cargando historial...
            </div>
          ) : !historial ? (
            <p className="text-slate-400 text-center py-10">No se pudo cargar el historial.</p>
          ) : (
            <>
              {seccion('Consultas Médicas', 'border-blue-200', <Stethoscope className="h-4 w-4 text-blue-600" />, historial.consultas, c => (
                <div key={c.id} className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-blue-700">{c.fecha}</span>
                    <span className="text-slate-400 text-[10px]">{c.registrado_nombre || '—'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-1 text-slate-600">
                    {c.peso_kg && <span>Peso: <b>{c.peso_kg}kg</b></span>}
                    {c.talla_cm && <span>Talla: <b>{c.talla_cm}cm</b></span>}
                    {c.temperatura && <span>Temp: <b>{c.temperatura}°C</b></span>}
                    {c.presion_arterial && <span>PA: <b>{c.presion_arterial}</b></span>}
                  </div>
                  {c.diagnostico && <p className="mt-1"><span className="font-semibold text-blue-700">Dx:</span> {c.diagnostico}</p>}
                  {c.medicamentos && <p className="mt-0.5 text-slate-500"><span className="font-semibold">Medicamentos:</span> {c.medicamentos}</p>}
                  {c.proxima_consulta && <p className="mt-0.5 text-blue-500 font-medium">Próxima: {c.proxima_consulta}</p>}
                </div>
              ))}

              {seccion('Chequeos Médicos / Laboratorio', 'border-emerald-200', <FlaskConical className="h-4 w-4 text-emerald-600" />, historial.chequeos, c => (
                <div key={c.id} className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-700">{MESES[c.mes]} {c.anio}</span>
                    <span className="text-slate-400 text-[10px]">{c.registrado_nombre || '—'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {['examen_sangre','examen_orina','examen_hemoglobina','examen_heces','examen_colesterol','examen_glucosa'].map(k => (
                      c[k] === 1 ? (
                        <span key={k} className="bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded font-medium capitalize">
                          {k.replace('examen_','').replace(/_/g,' ')}
                        </span>
                      ) : null
                    ))}
                    {c.examen_otro && <span className="bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded">{c.examen_otro}</span>}
                  </div>
                  {c.observaciones && <p className="text-slate-500 mt-1 italic">{c.observaciones}</p>}
                </div>
              ))}

              {seccion('Sesiones de Psicología', 'border-purple-200', <Brain className="h-4 w-4 text-purple-600" />, historial.psicologia, s => (
                <div key={s.id} className="bg-purple-50 border border-purple-200 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-purple-700">{s.fecha}</span>
                    <span className="text-slate-400 text-[10px]">{s.profesional_nombre || '—'}</span>
                  </div>
                  {s.motivo && <p className="mt-0.5 text-slate-600"><span className="font-semibold">Motivo:</span> {s.motivo}</p>}
                  {s.diagnostico && <p className="mt-0.5 text-slate-600"><span className="font-semibold">Diagnóstico:</span> {s.diagnostico}</p>}
                  {s.observaciones && <p className="mt-0.5 text-slate-500 italic">{s.observaciones}</p>}
                  {s.plan_siguiente && <p className="mt-0.5 text-purple-600"><span className="font-semibold">Plan siguiente:</span> {s.plan_siguiente}</p>}
                </div>
              ))}

              {seccion('Sesiones de Nutrición', 'border-orange-200', <Apple className="h-4 w-4 text-orange-500" />, historial.nutricion, s => (
                <div key={s.id} className="bg-orange-50 border border-orange-200 rounded-xl px-3 py-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-orange-700">{s.fecha}</span>
                    <span className="text-slate-400 text-[10px]">{s.profesional_nombre || '—'}</span>
                  </div>
                  {s.motivo && <p className="mt-0.5 text-slate-600"><span className="font-semibold">Motivo:</span> {s.motivo}</p>}
                  {s.observaciones && <p className="mt-0.5 text-slate-500 italic">{s.observaciones}</p>}
                  {s.plan_siguiente && <p className="mt-0.5 text-orange-600"><span className="font-semibold">Plan:</span> {s.plan_siguiente}</p>}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta de beneficiario con medallas ─────────────────────────────────────
function BenefCard({ b, chequeoMes, consultaReciente, medallas, onChequeo, onConsulta, onHistorial, onDeleteChequeo, userRole }) {
  const col = getGrupoColor(b.grupo_edad);
  const tieneAlgoEsteMes = !!chequeoMes;
  const tieneConsulta = !!consultaReciente;

  const puedeChequeo = ['doctora','laboratorista','superadmin','directora','patrocinio'].includes(userRole);
  const puedeConsulta = ['doctora','superadmin','directora','patrocinio'].includes(userRole);
  const puedeEliminarChequeo = ['doctora','laboratorista','superadmin','directora'].includes(userRole);

  // Contar medallas activas
  const totalMedallas = medallas ? MEDALLAS.filter(m => medallas[m.key] === 1).length : 0;

  return (
    <div className={`card border-2 ${col.border} ${col.bg} hover:shadow-md transition-all relative`}>
      {/* Contador de medallas (esquina superior derecha) */}
      {totalMedallas > 0 && (
        <div className="absolute -top-2 -right-2 h-6 w-6 bg-gradient-to-br from-amber-400 to-amber-600 rounded-full border-2 border-white shadow-sm flex items-center justify-center" title={`${totalMedallas} tipo(s) de atención recibida`}>
          <span className="text-white text-[10px] font-extrabold">{totalMedallas}</span>
        </div>
      )}

      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className={`relative h-11 w-11 rounded-2xl ${col.bg} border-2 ${col.border} flex items-center justify-center flex-shrink-0`}>
          <Baby className={`h-5 w-5 ${col.dot}`} />
          {tieneAlgoEsteMes && (
            <span className="absolute -top-1 -right-1 h-4 w-4 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center">
              <CheckCircle2 className="h-2.5 w-2.5 text-white" />
            </span>
          )}
          {tieneConsulta && !tieneAlgoEsteMes && (
            <span className="absolute -top-1 -right-1 h-4 w-4 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center">
              <Stethoscope className="h-2.5 w-2.5 text-white" />
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm text-slate-800 truncate">{b.first_name} {b.last_name}</div>
          <div className="text-xs text-slate-500">{b.code} · {b.edad ?? '?'} años</div>
          {b.grupo_edad && (
            <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${col.badge}`}>
              {b.grupo_edad}
            </span>
          )}
          {/* Medallas */}
          <MedallasBadges medallas={medallas} />
        </div>

        {/* Botón historial */}
        <button
          onClick={() => onHistorial(b)}
          title="Ver historial integral de salud"
          className="flex-shrink-0 p-1.5 rounded-lg hover:bg-white/80 text-slate-400 hover:text-blue-600 transition-colors"
        >
          <History className="h-4 w-4" />
        </button>
      </div>

      {/* Botones de acción */}
      <div className="mt-3 flex gap-2">
        {puedeChequeo && (
          <div className="flex-1 flex gap-1">
            <button
              onClick={() => onChequeo(b)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                chequeoMes
                  ? (userRole === 'laboratorista' ? 'bg-rose-100 text-rose-700 hover:bg-rose-200' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200')
                  : (userRole === 'laboratorista' ? 'bg-white border-2 border-slate-200 text-slate-600 hover:border-rose-400 hover:text-rose-700' : 'bg-white border-2 border-slate-200 text-slate-600 hover:border-emerald-400 hover:text-emerald-700')
              }`}
            >
              {userRole === 'laboratorista' ? <FlaskConical className="h-3.5 w-3.5" /> : <ClipboardList className="h-3.5 w-3.5" />}
              {userRole === 'laboratorista' ? (chequeoMes ? 'Ver examen' : 'Examen') : (chequeoMes ? 'Ver chequeo' : 'Chequeo')}
            </button>
            {chequeoMes && puedeEliminarChequeo && (
              <button
                onClick={(e) => { e.stopPropagation(); onDeleteChequeo(chequeoMes); }}
                title="Eliminar chequeo"
                className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-400 hover:text-red-600 border-2 border-red-100 transition-all"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        {puedeConsulta && (
          <button
            onClick={() => onConsulta(b)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
              consultaReciente
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                : 'bg-white border-2 border-slate-200 text-slate-600 hover:border-blue-400 hover:text-blue-700'
            }`}
          >
            <Stethoscope className="h-3.5 w-3.5" />
            Consulta
          </button>
        )}
        {/* Si es psicologa o nutricionista, solo muestra el botón historial expandido */}
        {['psicologa','nutricionista'].includes(userRole) && (
          <button
            onClick={() => onHistorial(b)}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold bg-white border-2 border-slate-200 text-slate-600 hover:border-purple-400 hover:text-purple-700 transition-all"
          >
            <Activity className="h-3.5 w-3.5" />
            Ver atención
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function Salud() {
  const { confirm, dialogProps } = useConfirm();
  const hoy = new Date();
  const anioDefault = Math.max(2027, hoy.getFullYear());
  const [tab, setTab] = useState('chequeo');
  const [beneficiarios, setBeneficiarios] = useState([]);
  const [chequeos, setChequeos] = useState([]);
  const [consultas, setConsultas] = useState([]);
  const [medallas, setMedallas] = useState({}); // { [id]: { consulta, chequeo, psicologia, nutricion, laboratorio } }
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [anio, setAnio] = useState(anioDefault);
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [modalChequeo, setModalChequeo]       = useState(null);
  const [modalConsulta, setModalConsulta]     = useState(null);
  const [modalHistorial, setModalHistorial]   = useState(null);
  const [modalLaboratorio, setModalLaboratorio] = useState(null);
  const [filterTutor, setFilterTutor] = useState('');
  const [tutores, setTutores] = useState([]);
  const [soloConRegistros, setSoloConRegistros] = useState(true);
  const [idsConRegistro, setIdsConRegistro] = useState(new Set());
  const { user } = useAuth();

  const puedeVerTodos = ['superadmin','directora','patrocinio','doctora','laboratorista','psicologa','nutricionista'].includes(user?.role);
  const rolInfo = ROL_INFO[user?.role] || { label: user?.role, color: 'bg-slate-600', icon: User, desc: '' };
  const RolIcon = rolInfo.icon;

  // Para el laboratorista, mostrar todos los beneficiarios por defecto (no solo los que tienen registros)
  useEffect(() => {
    if (user?.role === 'laboratorista') {
      setSoloConRegistros(false);
    }
  }, [user?.role]);

  const loadBenef = useCallback(async () => {
    try {
      const data = await api.get('/salud/beneficiarios');
      setBeneficiarios(data);
    } catch { toast.error('Error cargando beneficiarios'); }
  }, []);

  const loadChequeos = useCallback(async () => {
    try {
      const data = await api.get('/salud/chequeos', { anio, mes });
      setChequeos(data);
    } catch {}
  }, [anio, mes]);

  const loadConsultas = useCallback(async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (filterTutor) params.tutor_id = filterTutor;
      const data = await api.get('/salud/consultas', params);
      setConsultas(data);
    } catch {}
  }, [search, filterTutor]);

  const loadMedallas = useCallback(async () => {
    try {
      const data = await api.get('/salud/medallas');
      setMedallas(data);
    } catch {}
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([loadBenef(), loadChequeos(), loadConsultas(), loadMedallas()])
      .finally(() => setLoading(false));
  }, [loadBenef, loadChequeos, loadConsultas, loadMedallas]);

  useEffect(() => {
    if (puedeVerTodos) {
      api.get('/users/tutors').then(setTutores).catch(() => {});
    }
  }, [puedeVerTodos]);

  useEffect(() => {
    api.get('/salud/con-registros')
      .then(ids => setIdsConRegistro(new Set(ids)))
      .catch(() => {});
  }, []);

  const handleDeleteChequeo = async (chequeo) => {
    const ok = await confirm(
      'Eliminar chequeo',
      `¿Eliminar el chequeo de ${MESES[chequeo.mes] || ''} ${chequeo.anio}? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    try {
      await api.delete(`/salud/chequeos/${chequeo.id}`);
      toast.success('Chequeo eliminado');
      loadChequeos();
      loadMedallas();
      api.get('/salud/con-registros').then(ids => setIdsConRegistro(new Set(ids))).catch(()=>{});
    } catch {
      toast.error('Error al eliminar el chequeo');
    }
  };

  const chequeoMap = {};
  chequeos.forEach(c => { chequeoMap[c.beneficiario_id] = c; });

  const consultaMap = {};
  consultas.forEach(c => {
    if (!consultaMap[c.beneficiario_id]) consultaMap[c.beneficiario_id] = c;
  });

  const filtered = beneficiarios.filter(b => {
    if (search && !`${b.first_name} ${b.last_name} ${b.code}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterTutor && String(b.tutor_id) !== String(filterTutor)) return false;
    if (soloConRegistros && !idsConRegistro.has(b.id)) return false;
    return true;
  });

  const conChequeo = filtered.filter(b => chequeoMap[b.id]).length;
  const totalEnAtencion = idsConRegistro.size;

  // Leyenda de medallas
  const medallaLegenda = [
    { label: 'Consulta Médica', color: 'bg-blue-500' },
    { label: 'Chequeo / Lab',   color: 'bg-emerald-500' },
    { label: 'Psicología',      color: 'bg-purple-500' },
    { label: 'Nutrición',       color: 'bg-orange-500' },
    { label: 'Laboratorio',     color: 'bg-rose-500' },
  ];

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Modales */}
      {modalLaboratorio && (
        <ModalLaboratorio
          beneficiario={modalLaboratorio.beneficiario}
          existente={modalLaboratorio.existente}
          onClose={() => setModalLaboratorio(null)}
          onSaved={() => { loadChequeos(); loadMedallas();
            api.get('/salud/con-registros').then(ids => setIdsConRegistro(new Set(ids))).catch(()=>{}); }}
        />
      )}
      {modalChequeo && (
        <ModalChequeo
          beneficiario={modalChequeo.beneficiario}
          existente={modalChequeo.existente}
          onClose={() => setModalChequeo(null)}
          onSaved={() => { loadChequeos(); loadMedallas();
            api.get('/salud/con-registros').then(ids => setIdsConRegistro(new Set(ids))).catch(()=>{}); }}
        />
      )}
      {modalConsulta && (
        <ModalConsulta
          beneficiario={modalConsulta.beneficiario}
          existente={modalConsulta.existente}
          onClose={() => setModalConsulta(null)}
          onSaved={() => { loadConsultas(); loadMedallas();
            api.get('/salud/con-registros').then(ids => setIdsConRegistro(new Set(ids))).catch(()=>{}); }}
        />
      )}
      {modalHistorial && (
        <ModalHistorial
          beneficiario={modalHistorial}
          medallas={medallas[modalHistorial.id]}
          onClose={() => setModalHistorial(null)}
          onChequeo={ben => setModalChequeo({ beneficiario: ben, existente: chequeoMap[ben.id] || null })}
          onConsulta={ben => setModalConsulta({ beneficiario: ben, existente: null })}
        />
      )}

      {/* Banner de rol actual */}
      <div className={`${rolInfo.color} rounded-2xl p-4 text-white flex items-center gap-4 shadow-sm`}>
        <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
          <RolIcon className="h-6 w-6 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-extrabold text-lg leading-tight">Centro Integral de Salud</div>
          <div className="text-white/80 text-sm">
            {rolInfo.label} · {rolInfo.desc}
          </div>
        </div>
        <div className="flex-shrink-0 text-right hidden sm:block">
          <div className="text-white/70 text-xs">Beneficiarios en atención</div>
          <div className="text-2xl font-extrabold">{totalEnAtencion}</div>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-800 flex items-center gap-2">
            <Stethoscope className="h-6 w-6 text-blue-600" /> Módulo de Salud
          </h1>
          <p className="text-slate-500 text-sm">
            {filtered.length} beneficiarios visibles · {conChequeo} con chequeo este mes
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setTab('chequeo')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${tab === 'chequeo' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <ClipboardList className="h-4 w-4 inline mr-1" /> Chequeos
          </button>
          <button
            onClick={() => setTab('consultas')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${tab === 'consultas' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <Stethoscope className="h-4 w-4 inline mr-1" /> Consultas
          </button>
        </div>
      </div>

      {/* Barra de búsqueda y filtros */}
      <div className="card flex flex-col sm:flex-row gap-3 p-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar beneficiario por nombre o código..."
            className="input pl-9"
          />
        </div>
        {tab === 'chequeo' && (
          <>
            <select className="input w-auto" value={anio} onChange={e => setAnio(parseInt(e.target.value))}>
              {AÑOS.map(y => <option key={y}>{y}</option>)}
            </select>
            <select className="input w-auto" value={mes} onChange={e => setMes(parseInt(e.target.value))}>
              {MESES.slice(1).map((m, i) => <option key={i+1} value={i+1}>{m}</option>)}
            </select>
          </>
        )}
        {puedeVerTodos && tutores.length > 0 && (
          <select className="input w-auto" value={filterTutor} onChange={e => setFilterTutor(e.target.value)}>
            <option value="">Todos los grupos</option>
            {tutores.map(t => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
          </select>
        )}
        <button
          onClick={() => setSoloConRegistros(v => !v)}
          title={soloConRegistros ? 'Mostrando solo con registros — clic para ver todos' : 'Clic para mostrar solo en atención'}
          className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap flex items-center gap-1.5 ${
            soloConRegistros
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-slate-500 border-slate-200 hover:border-blue-300'
          }`}
        >
          {soloConRegistros ? (
            <><Activity className="h-3.5 w-3.5" /> En atención</>
          ) : (
            <><UserPlus className="h-3.5 w-3.5" /> Todos</>
          )}
        </button>
      </div>

      {/* Leyenda de medallas */}
      <div className="flex flex-wrap gap-2 text-xs items-center">
        <span className="text-slate-500 font-semibold">Medallas:</span>
        {MEDALLAS.map(m => {
          const Icon = m.icon;
          return (
            <div key={m.key} className={`flex items-center gap-1 px-2 py-1 rounded-full ${m.badgeBg}`}>
              <Icon className="h-3 w-3" />
              {m.label}
            </div>
          );
        })}
        <span className="text-slate-400 ml-1">· El número en la esquina indica cuántos tipos de atención ha recibido</span>
      </div>

      {/* Contenido */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400 gap-2">
          <RefreshCw className="h-5 w-5 animate-spin" /> Cargando...
        </div>
      ) : tab === 'chequeo' ? (
        filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <User className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p className="font-semibold">No se encontraron beneficiarios</p>
            {soloConRegistros && (
              <p className="text-sm mt-1">
                Activa "Todos" para buscar cualquier beneficiario y agregar su primer registro
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map(b => (
              <BenefCard
                key={b.id}
                b={b}
                chequeoMes={chequeoMap[b.id]}
                consultaReciente={consultaMap[b.id]}
                medallas={medallas[b.id]}
                userRole={user?.role}
                onChequeo={ben => {
                  if (user?.role === 'laboratorista') {
                    setModalLaboratorio({ beneficiario: ben, existente: chequeoMap[ben.id] || null });
                  } else {
                    setModalChequeo({ beneficiario: ben, existente: chequeoMap[ben.id] || null });
                  }
                }}
                onConsulta={ben => setModalConsulta({ beneficiario: ben, existente: null })}
                onHistorial={ben => setModalHistorial(ben)}
                onDeleteChequeo={handleDeleteChequeo}
              />
            ))}
          </div>
        )
      ) : (
        /* ── TABLA CONSULTAS ── */
        <div className="space-y-4">
          {consultas.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <Stethoscope className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>No hay consultas registradas</p>
            </div>
          ) : (
            <div className="card p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      {['Beneficiario','Código','Edad','Grupo/Tutor','Fecha','Peso','Talla','Diagnóstico','Médallas',''].map(h => (
                        <th key={h} className="px-4 py-3 text-xs font-bold text-slate-500 uppercase whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {consultas.map(c => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-sm text-slate-800 whitespace-nowrap">
                          {c.first_name} {c.last_name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{c.code}</td>
                        <td className="px-4 py-3 text-sm">{c.edad ?? '?'}</td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{c.tutor_name || '—'}</td>
                        <td className="px-4 py-3 text-sm">{c.fecha}</td>
                        <td className="px-4 py-3 text-sm">{c.peso_kg ? `${c.peso_kg} kg` : '—'}</td>
                        <td className="px-4 py-3 text-sm">{c.talla_cm ? `${c.talla_cm} cm` : '—'}</td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-[160px] truncate">{c.diagnostico || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex gap-0.5">
                            {medallas[c.beneficiario_id] && MEDALLAS.filter(m => medallas[c.beneficiario_id][m.key] === 1).map(m => {
                              const Icon = m.icon;
                              return (
                                <span key={m.key} title={m.label} className={`inline-flex items-center justify-center h-5 w-5 rounded-full ${m.color}`}>
                                  <Icon className="h-2.5 w-2.5 text-white" />
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                const ben = beneficiarios.find(b => b.id === c.beneficiario_id) || {
                                  id: c.beneficiario_id, first_name: c.first_name,
                                  last_name: c.last_name, code: c.code
                                };
                                setModalConsulta({ beneficiario: ben, existente: c });
                              }}
                              className="text-blue-600 hover:text-blue-800 text-xs font-semibold whitespace-nowrap"
                            >
                              Ver/Imprimir
                            </button>
                            <button
                              onClick={async () => {
                                const ok = await confirm(`¿Eliminar consulta?`, `${c.first_name} ${c.last_name} · ${c.fecha}`);
                                if (!ok) return;
                                try {
                                  await api.delete(`/salud/consultas/${c.id}`);
                                  toast.success('Consulta eliminada');
                                  loadConsultas();
                                  loadMedallas();
                                } catch { toast.error('Error al eliminar'); }
                              }}
                              className="text-red-500 hover:text-red-700 text-xs font-semibold whitespace-nowrap"
                              title="Eliminar consulta"
                            >
                              Eliminar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}
