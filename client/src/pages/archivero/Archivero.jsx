import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Badge from '../../components/ui/Badge';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import {
  Search, Plus, LayoutGrid, List, User, FileSpreadsheet,
  Download, Upload, X, MessageCircle, CheckCircle2, AlertCircle,
} from 'lucide-react';

function AvatarImg({ src, name }) {
  const initials = name?.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  return src
    ? <img src={src} alt={name} className="h-full w-full object-cover" />
    : <span className="font-bold text-white text-sm">{initials}</span>;
}

function BeneficiarioCard({ b }) {
  const waPhone = b.whatsapp || b.phone;
  const waNumber = waPhone ? waPhone.replace(/\D/g, '') : null;
  const waUrl = waNumber
    ? `https://wa.me/503${waNumber}?text=Hola, te contactamos del CDI Sueño de Amor. Asunto relacionado a ${b.first_name} ${b.last_name} (${b.code}).`
    : null;

  return (
    <div className="card hover:shadow-md transition-shadow flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className="h-14 w-14 rounded-2xl bg-primary-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
          <AvatarImg src={b.photo_path} name={`${b.first_name} ${b.last_name}`} />
        </div>
        <div className="overflow-hidden flex-1">
          <div className="font-bold text-slate-800 leading-tight truncate">
            {b.first_name} {b.last_name}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">{b.code}</div>
          <div className="flex items-center gap-1.5 mt-1">
            <Badge status={b.status} />
            <span className="text-xs text-slate-400 capitalize">{b.gender || ''}</span>
          </div>
        </div>
      </div>
      <div className="text-xs text-slate-500 space-y-1">
        <div className="flex justify-between">
          <span>Edad</span>
          <span className="font-semibold text-slate-700">{b.age ?? '—'} años</span>
        </div>
        <div className="flex justify-between">
          <span>Tutor</span>
          <span className="font-semibold text-slate-700 truncate max-w-[120px]">{b.tutor_name || '—'}</span>
        </div>
      </div>
      <div className="flex gap-2 mt-auto">
        <Link to={`/archivero/${b.id}`} className="btn-primary text-xs text-center py-2 flex-1">
          Abrir carpeta
        </Link>
        {waUrl && (
          <a href={waUrl} target="_blank" rel="noopener noreferrer"
            title="Enviar mensaje de WhatsApp"
            className="bg-green-500 hover:bg-green-600 text-white rounded-xl px-2.5 py-2 flex items-center justify-center transition-colors">
            <MessageCircle className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}

function BeneficiarioRow({ b }) {
  const waPhone = b.whatsapp || b.phone;
  const waNumber = waPhone ? waPhone.replace(/\D/g, '') : null;
  const waUrl = waNumber
    ? `https://wa.me/503${waNumber}?text=Hola, te contactamos del CDI Sueño de Amor. Asunto relacionado a ${b.first_name} ${b.last_name} (${b.code}).`
    : null;

  return (
    <tr className="hover:bg-slate-50 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
            <AvatarImg src={b.photo_path} name={`${b.first_name} ${b.last_name}`} />
          </div>
          <div>
            <div className="font-semibold text-sm text-slate-800">{b.first_name} {b.last_name}</div>
            <div className="text-xs text-slate-400">{b.code}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-sm text-slate-600">{b.age ?? '—'} años</td>
      <td className="px-4 py-3 text-sm text-slate-600 capitalize">{b.gender || '—'}</td>
      <td className="px-4 py-3 text-sm text-slate-600">{b.tutor_name || '—'}</td>
      <td className="px-4 py-3"><Badge status={b.status} /></td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Link to={`/archivero/${b.id}`} className="text-primary-600 font-semibold text-xs hover:underline">
            Abrir
          </Link>
          {waUrl && (
            <a href={waUrl} target="_blank" rel="noopener noreferrer" title="WhatsApp">
              <MessageCircle className="h-4 w-4 text-green-500 hover:text-green-600" />
            </a>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── MODAL DE IMPORTACIÓN EXCEL ───────────────────────────────────────────────
function ImportModal({ onClose, onSuccess }) {
  const { user } = useAuth();
  const [tutores, setTutores] = useState([]);
  const [tutorId, setTutorId] = useState(user?.role === 'tutor' ? user.id : '');
  const [file, setFile] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef();

  const isAdmin = user?.role === 'superadmin' || user?.role === 'directora';

  useEffect(() => {
    if (isAdmin) {
      api.get('/users').then(u => {
        const tuts = u.filter(x => x.role === 'tutor');
        setTutores(tuts);
      }).catch(() => {});
    }
  }, []);

  const descargarPlantilla = async () => {
    const a = document.createElement('a');
    a.href = '/api/beneficiaries/plantilla-excel';
    a.download = 'plantilla-beneficiarios.xlsx';
    a.click();
  };

  const importar = async () => {
    if (!file) { toast.error('Selecciona un archivo Excel.'); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('excel', file);
      if (tutorId) fd.append('tutor_id', tutorId);
      const resp = await api.upload('/beneficiaries/importar-excel', fd);
      setResultado(resp);
      if (resp.creados > 0) {
        toast.success(`${resp.creados} beneficiario(s) importados.`);
        onSuccess?.();
      }
    } catch (e) {
      toast.error(e.response?.data?.error || 'Error al importar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-bold text-slate-800 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary-600" />
            Importar beneficiarios desde Excel
          </h2>
          <button onClick={onClose}><X className="h-5 w-5 text-slate-400 hover:text-slate-600" /></button>
        </div>

        <div className="p-6 space-y-5">
          {/* Instrucciones */}
          <div className="bg-blue-50 rounded-xl p-4 text-sm text-blue-800 space-y-1">
            <p className="font-semibold">📋 El archivo Excel debe tener estas columnas:</p>
            <p><code className="bg-blue-100 px-1 rounded">nombre</code> · <code className="bg-blue-100 px-1 rounded">codigo</code> (opcional) · <code className="bg-blue-100 px-1 rounded">fecha_nacimiento</code> · <code className="bg-blue-100 px-1 rounded">genero</code></p>
            <button onClick={descargarPlantilla} className="flex items-center gap-1.5 text-blue-700 font-semibold mt-1 hover:underline">
              <Download className="h-4 w-4" /> Descargar plantilla
            </button>
          </div>

          {/* Tutor */}
          {isAdmin && tutores.length > 0 && (
            <div>
              <label className="label">Asignar tutor/a</label>
              <select value={tutorId} onChange={e => setTutorId(e.target.value)} className="input">
                <option value="">Sin asignar</option>
                {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}

          {/* File picker */}
          <div>
            <label className="label">Archivo Excel (.xlsx, .xls)</label>
            <div
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer hover:border-primary-400 transition-colors"
            >
              {file ? (
                <div className="flex items-center justify-center gap-2 text-primary-700">
                  <FileSpreadsheet className="h-6 w-6" />
                  <span className="font-semibold">{file.name}</span>
                </div>
              ) : (
                <div className="text-slate-400">
                  <Upload className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">Toca para seleccionar el archivo</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
              onChange={e => { setFile(e.target.files[0]); setResultado(null); }} />
          </div>

          {/* Resultados */}
          {resultado && (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-green-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-extrabold text-green-600">{resultado.creados}</div>
                  <div className="text-xs text-green-700">Creados</div>
                </div>
                <div className="bg-yellow-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-extrabold text-yellow-600">{resultado.omitidos}</div>
                  <div className="text-xs text-yellow-700">Omitidos</div>
                </div>
                <div className="bg-red-50 rounded-xl p-3 text-center">
                  <div className="text-2xl font-extrabold text-red-500">{resultado.errores}</div>
                  <div className="text-xs text-red-600">Errores</div>
                </div>
              </div>

              {resultado.detalle_errores?.length > 0 && (
                <div className="bg-red-50 rounded-xl p-3 text-xs space-y-1">
                  <div className="font-bold text-red-700">Errores:</div>
                  {resultado.detalle_errores.map((e, i) => (
                    <div key={i} className="text-red-600">Fila {e.fila}: {e.nombre} — {e.razon}</div>
                  ))}
                </div>
              )}
              {resultado.detalle_omitidos?.length > 0 && (
                <div className="bg-yellow-50 rounded-xl p-3 text-xs space-y-1">
                  <div className="font-bold text-yellow-700">Omitidos:</div>
                  {resultado.detalle_omitidos.map((e, i) => (
                    <div key={i} className="text-yellow-700">Fila {e.fila}: {e.nombre || '—'} — {e.razon}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <button onClick={onClose} className="btn-secondary">Cerrar</button>
            <button onClick={importar} disabled={loading || !file} className="btn-primary flex items-center gap-2">
              {loading
                ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Upload className="h-4 w-4" />}
              Importar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── PÁGINA PRINCIPAL ─────────────────────────────────────────────────────────
export default function Archivero() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [beneficiarios, setBeneficiarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('cards');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('activo');
  const [tutors, setTutors] = useState([]);
  const [filterTutor, setFilterTutor] = useState('');
  const [showImport, setShowImport] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (filterStatus) params.status = filterStatus;
      if (filterTutor) params.tutor_id = filterTutor;
      const data = await api.get('/beneficiaries', params);
      setBeneficiarios(data);
    } catch (err) {
      toast.error('No se pudieron cargar los beneficiarios. Verifica la conexión con el servidor.');
      setBeneficiarios([]);
    } finally {
      setLoading(false);
    }
  }, [search, filterStatus, filterTutor]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    if (['superadmin', 'directora'].includes(user?.role)) {
      api.get('/users/tutors').then(setTutors).catch(() => {});
    }
  }, [user]);

  return (
    <div className="space-y-5 max-w-7xl">
      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onSuccess={() => { setShowImport(false); loadData(); }}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">El Archivero</h1>
          <p className="text-slate-500 text-sm">
            {beneficiarios.length} beneficiario{beneficiarios.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowImport(true)}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Importar Excel
          </button>
          <button
            onClick={() => navigate('/archivero/nuevo')}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Nuevo beneficiario
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="card flex flex-col sm:flex-row gap-3 p-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre o código..."
            className="input pl-9"
          />
        </div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input w-auto">
          <option value="">Todos los estados</option>
          <option value="activo">Activos</option>
          <option value="egresado">Egresados</option>
          <option value="inactivo">Inactivos</option>
        </select>
        {tutors.length > 0 && (
          <select value={filterTutor} onChange={e => setFilterTutor(e.target.value)} className="input w-auto">
            <option value="">Todos los tutores</option>
            {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <div className="flex border border-slate-200 rounded-lg overflow-hidden">
          <button onClick={() => setView('cards')} className={`px-3 py-2 ${view === 'cards' ? 'bg-primary-700 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button onClick={() => setView('table')} className={`px-3 py-2 ${view === 'table' ? 'bg-primary-700 text-white' : 'bg-white text-slate-500 hover:bg-slate-50'}`}>
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : beneficiarios.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <User className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No se encontraron beneficiarios</p>
          <p className="text-sm">Prueba cambiando los filtros o regístralos individualmente / por Excel</p>
        </div>
      ) : view === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {beneficiarios.map(b => <BeneficiarioCard key={b.id} b={b} />)}
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Nombre', 'Edad', 'Género', 'Tutor', 'Estado', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {beneficiarios.map(b => <BeneficiarioRow key={b.id} b={b} />)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
