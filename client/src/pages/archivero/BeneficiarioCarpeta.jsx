import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import Spinner from '../../components/ui/Spinner';
import Badge from '../../components/ui/Badge';
import DatosGenerales from './tabs/DatosGenerales';
import IndicadoresSalud from './tabs/IndicadoresSalud';
import Planificacion from './tabs/Planificacion';
import Documentos from './tabs/Documentos';
import TabIndicadoresCDI from './tabs/TabIndicadoresCDI';
import TabEscolaridad from './tabs/TabEscolaridad';
import TabBeneficios from './tabs/TabBeneficios';
import TabFotografias from './tabs/TabFotografias';
import TabConstancias from './tabs/TabConstancias';
import {
  ChevronLeft, ClipboardList, HeartPulse, BookOpen,
  FolderOpen, GraduationCap, Gift, Camera, FileText, Activity,
  MessageCircle,
} from 'lucide-react';

const TABS = [
  { key: 'datos',        label: 'Datos',         icon: ClipboardList },
  { key: 'indicadores',  label: 'Indicadores',   icon: Activity },
  { key: 'peso_talla',   label: 'Peso y Talla',  icon: HeartPulse },
  { key: 'escolaridad',  label: 'Escolaridad',   icon: GraduationCap },
  { key: 'beneficios',   label: 'Beneficios',    icon: Gift },
  { key: 'planificacion',label: 'Planificación', icon: BookOpen },
  { key: 'fotografias',  label: 'Fotos',         icon: Camera },
  { key: 'constancias',  label: 'Documentos',    icon: FileText },
  { key: 'archivos',     label: 'Archivos',      icon: FolderOpen },
];

export default function BeneficiarioCarpeta() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isNew = id === 'nuevo';
  const [tab, setTab] = useState('datos');
  const [beneficiario, setBeneficiario] = useState(null);
  const [loading, setLoading] = useState(!isNew);

  const load = async () => {
    if (isNew) return;
    setLoading(true);
    try {
      const data = await api.get(`/beneficiaries/${id}`);
      setBeneficiario(data);
    } catch {
      navigate('/archivero');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;

  const fullName = beneficiario ? `${beneficiario.first_name} ${beneficiario.last_name}` : 'Nuevo beneficiario';

  // Construir URL de WhatsApp
  const waPhone = beneficiario?.whatsapp || beneficiario?.phone;
  const waNumber = waPhone ? waPhone.replace(/\D/g, '') : null;
  const waUrl = waNumber
    ? `https://wa.me/503${waNumber}?text=Hola, te contactamos del CDI Sueño de Amor. Asunto relacionado a ${fullName} (${beneficiario?.code}).`
    : null;

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <Link to="/archivero" className="flex items-center gap-1 text-sm text-slate-500 hover:text-primary-700 font-semibold">
          <ChevronLeft className="h-4 w-4" />
          Archivero
        </Link>
        <span className="text-slate-300">/</span>
        <span className="text-sm font-bold text-slate-700">{fullName}</span>
      </div>

      {/* Header card */}
      {!isNew && beneficiario && (
        <div className="card flex items-center gap-5">
          <div className="h-16 w-16 rounded-2xl bg-primary-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
            {beneficiario.photo_path
              ? <img src={beneficiario.photo_path} alt={fullName} className="h-full w-full object-cover" />
              : <span className="text-white font-extrabold text-xl">
                  {beneficiario.first_name?.[0]}{beneficiario.last_name?.[0]}
                </span>
            }
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-800">{fullName}</h1>
              <Badge status={beneficiario.status} />
              <span className="text-xs font-semibold bg-slate-100 text-slate-600 px-2 py-1 rounded-full capitalize">
                {beneficiario.gender || '—'}
              </span>
            </div>
            <div className="flex gap-4 mt-1 text-sm text-slate-500 flex-wrap">
              <span>Código: <strong className="text-slate-700">{beneficiario.code}</strong></span>
              <span>Edad: <strong className="text-slate-700">{beneficiario.age ?? '—'} años</strong></span>
              {beneficiario.tutor_name && (
                <span>Tutor: <strong className="text-slate-700">{beneficiario.tutor_name}</strong></span>
              )}
              {beneficiario.guardian_name && (
                <span>Responsable: <strong className="text-slate-700">{beneficiario.guardian_name}</strong></span>
              )}
            </div>
          </div>
          {/* WhatsApp button */}
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Enviar recordatorio por WhatsApp"
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors flex-shrink-0"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="hidden sm:block">WhatsApp</span>
            </a>
          )}
        </div>
      )}

      {/* Tabs — scroll horizontal en móvil */}
      {!isNew && (
        <div className="flex overflow-x-auto gap-1 bg-slate-100 p-1 rounded-xl">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all
                ${tab === key
                  ? 'bg-white text-primary-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'}`}
            >
              <Icon className="h-3.5 w-3.5 flex-shrink-0" />
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Tab content */}
      {(isNew || tab === 'datos') && (
        <DatosGenerales
          beneficiario={isNew ? null : beneficiario}
          onSaved={(saved) => {
            if (isNew) navigate(`/archivero/${saved.id}`, { replace: true });
            else load();
          }}
        />
      )}
      {!isNew && tab === 'indicadores'   && <TabIndicadoresCDI beneficiarioId={id} />}
      {!isNew && tab === 'peso_talla'    && <IndicadoresSalud beneficiarioId={id} />}
      {!isNew && tab === 'escolaridad'   && <TabEscolaridad beneficiarioId={id} />}
      {!isNew && tab === 'beneficios'    && <TabBeneficios beneficiarioId={id} beneficiario={beneficiario} />}
      {!isNew && tab === 'planificacion' && <Planificacion beneficiarioId={id} beneficiario={beneficiario} />}
      {!isNew && tab === 'fotografias'   && <TabFotografias beneficiarioId={id} beneficiario={beneficiario} />}
      {!isNew && tab === 'constancias'   && <TabConstancias beneficiarioId={id} beneficiario={beneficiario} />}
      {!isNew && tab === 'archivos'      && <Documentos beneficiarioId={id} />}
    </div>
  );
}
