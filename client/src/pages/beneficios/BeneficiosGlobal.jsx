import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import { Gift, AlertCircle, MessageCircle, ChevronRight } from 'lucide-react';

const TIPOS = [
  { value: 'regalo_regular',      label: 'Regalo regular',      color: 'bg-blue-100 text-blue-700',   emoji: '🎁' },
  { value: 'regalo_extraordinario',label: 'Regalo extraordinario',color: 'bg-purple-100 text-purple-700', emoji: '🎀' },
  { value: 'medicina',             label: 'Medicina',            color: 'bg-red-100 text-red-700',     emoji: '💊' },
  { value: 'utiles_escolares',     label: 'Útiles escolares',    color: 'bg-yellow-100 text-yellow-700',emoji: '✏️' },
  { value: 'ayuda_especial',       label: 'Ayuda especial',      color: 'bg-green-100 text-green-700', emoji: '🤝' },
  { value: 'otro',                 label: 'Otro',                color: 'bg-slate-100 text-slate-700', emoji: '📦' },
];

const tipoInfo = (tipo) => TIPOS.find(t => t.value === tipo) || TIPOS[5];

export default function BeneficiosGlobal() {
  const { user } = useAuth();
  const [sinRegalo, setSinRegalo] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tutores, setTutores] = useState([]);
  const [tutorFiltro, setTutorFiltro] = useState('');

  const isAdmin = user?.role === 'superadmin' || user?.role === 'directora';

  useEffect(() => {
    if (isAdmin) {
      api.get('/users').then(u => setTutores(u.filter(x => x.role === 'tutor'))).catch(() => {});
    }
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/beneficios/pendientes/sin-regalo');
      setSinRegalo(data);
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtrados = tutorFiltro
    ? sinRegalo.filter(b => String(b.tutor_id) === tutorFiltro)
    : sinRegalo;

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Gift className="h-6 w-6 text-primary-600" /> Beneficios
        </h1>
        <p className="text-slate-500 text-sm">
          Registro de beneficios entregados a beneficiarios. Gestiona cada beneficio desde la carpeta individual.
        </p>
      </div>

      {/* Alerta: sin regalo regular */}
      <div className="card border-l-4 border-l-orange-400">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-orange-500 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold text-slate-800 flex items-center gap-2">
              Beneficiarios sin regalo regular (últimos 3 meses)
              <span className="text-sm font-normal text-slate-500">{sinRegalo.length} pendientes</span>
            </div>

            {isAdmin && tutores.length > 0 && (
              <div className="mt-2">
                <select
                  value={tutorFiltro}
                  onChange={e => setTutorFiltro(e.target.value)}
                  className="input text-sm w-auto"
                >
                  <option value="">Todos los tutores</option>
                  {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : filtrados.length === 0 ? (
          <div className="mt-4 py-6 text-center text-green-600 font-semibold text-sm">
            ✅ ¡Todos los beneficiarios tienen su regalo regular al día!
          </div>
        ) : (
          <div className="mt-4 space-y-2 max-h-96 overflow-y-auto">
            {filtrados.map(b => {
              const waPhone = b.whatsapp || b.phone;
              const waNumber = waPhone ? waPhone.replace(/\D/g, '') : null;
              const waUrl = waNumber
                ? `https://wa.me/503${waNumber}?text=Hola, te contactamos del CDI Sueño de Amor. Queremos informarte que corresponde el regalo regular de ${b.first_name} ${b.last_name} (${b.code}).`
                : null;

              return (
                <div key={b.id} className="flex items-center gap-3 bg-orange-50 rounded-xl p-3">
                  <span className="text-xl">🎁</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-slate-800 truncate">
                      {b.first_name} {b.last_name}
                    </div>
                    <div className="text-xs text-slate-500">
                      {b.code}
                      {b.ultimo_regalo
                        ? ` · Último regalo: ${b.ultimo_regalo}`
                        : ' · Sin regalos registrados'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {waUrl && (
                      <a href={waUrl} target="_blank" rel="noopener noreferrer"
                        title="Enviar recordatorio WhatsApp"
                        className="text-green-500 hover:text-green-600 p-1">
                        <MessageCircle className="h-4 w-4" />
                      </a>
                    )}
                    <Link to={`/archivero/${b.id}`}
                      className="text-primary-500 hover:text-primary-700 p-1"
                      title="Abrir carpeta">
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tipos de beneficios */}
      <div className="card">
        <h3 className="font-bold text-slate-800 mb-3">Tipos de beneficios disponibles</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {TIPOS.map(t => (
            <div key={t.value} className={`rounded-xl p-3 ${t.color}`}>
              <div className="text-2xl mb-1">{t.emoji}</div>
              <div className="font-semibold text-sm">{t.label}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-500 mt-3">
          Para registrar un beneficio, abre la carpeta del beneficiario y ve a la pestaña <strong>Beneficios</strong>.
        </p>
      </div>
    </div>
  );
}
