import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Ticket, ChevronDown, Check, X, Eye, Clock, FileText } from 'lucide-react';

const STATUS = {
  pendiente:   { label: 'Pendiente',   cls: 'badge-yellow', icon: Clock },
  en_revision: { label: 'En revisión', cls: 'badge-blue',   icon: Eye },
  aprobado:    { label: 'Aprobado',    cls: 'badge-green',  icon: Check },
  rechazado:   { label: 'Rechazado',   cls: 'badge-red',    icon: X },
};

const MESES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

function TicketCard({ ticket, isAdmin, onChangeStatus }) {
  const [open, setOpen] = useState(false);
  const [obs, setObs] = useState('');
  const [changing, setChanging] = useState(false);
  const st = STATUS[ticket.status] || STATUS.pendiente;

  const change = async (status) => {
    if (status === 'rechazado' && !obs.trim()) {
      toast.error('Debes ingresar una observación al rechazar.');
      return;
    }
    setChanging(true);
    try {
      await api.put(`/tickets/${ticket.id}/status`, { status, director_observations: obs });
      toast.success('Estado actualizado.');
      onChangeStatus();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al actualizar.');
    } finally {
      setChanging(false);
    }
  };

  const materials = ticket.materials || [];

  return (
    <div className="card hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-800">{ticket.tutor_name}</span>
            <span className={`badge ${st.cls}`}>{st.label}</span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Solicitud de {MESES[ticket.month]} {ticket.year} ·{' '}
            {new Date(ticket.created_at).toLocaleDateString('es-SV')}
          </p>
        </div>
        <button onClick={() => setOpen(v => !v)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
          <ChevronDown className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          {/* Materials table */}
          {materials.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50">
                  <tr>
                    {['Material', 'Cantidad', 'Unidad', 'Justificación'].map(h => (
                      <th key={h} className="px-3 py-2 text-xs font-bold text-slate-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {materials.map((m, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 font-semibold text-slate-700">{m.nombre}</td>
                      <td className="px-3 py-2">{m.cantidad}</td>
                      <td className="px-3 py-2 text-slate-500">{m.unidad}</td>
                      <td className="px-3 py-2 text-slate-500">{m.justificacion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Observación del director */}
          {ticket.director_observations && (
            <div className="bg-red-50 rounded-xl p-3 border border-red-100">
              <p className="text-xs font-bold text-red-600 mb-1">Observación de dirección:</p>
              <p className="text-sm text-red-700">{ticket.director_observations}</p>
            </div>
          )}

          {/* Admin actions */}
          {isAdmin && !['aprobado', 'rechazado'].includes(ticket.status) && (
            <div className="bg-slate-50 rounded-xl p-3 space-y-3 border border-slate-200">
              <p className="text-xs font-bold text-slate-600">Cambiar estado:</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => change('en_revision')} disabled={changing}
                  className="btn-secondary text-xs flex items-center gap-1">
                  <Eye className="h-3 w-3" /> En revisión
                </button>
                <button onClick={() => change('aprobado')} disabled={changing}
                  className="text-xs btn-primary flex items-center gap-1">
                  <Check className="h-3 w-3" /> Aprobar
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  value={obs}
                  onChange={e => setObs(e.target.value)}
                  placeholder="Observación (requerida para rechazar)"
                  className="input flex-1 text-xs"
                />
                <button onClick={() => change('rechazado')} disabled={changing}
                  className="btn-danger text-xs flex items-center gap-1 flex-shrink-0">
                  <X className="h-3 w-3" /> Rechazar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TicketsLista() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');
  const isAdmin = ['superadmin', 'directora'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStatus) params.status = filterStatus;
      const [t, p] = await Promise.all([
        api.get('/tickets', params),
        api.get('/tickets/period/status'),
      ]);
      setTickets(t);
      setPeriod(p);
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Tickets de materiales</h1>
          <p className="text-slate-500 text-sm">{tickets.length} solicitud{tickets.length !== 1 ? 'es' : ''}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {user?.role === 'tutor' && (
            <Link
              to="/tickets/nuevo"
              className={`btn-primary flex items-center gap-2 self-start ${period && !period.open ? 'opacity-50 pointer-events-none' : ''}`}
            >
              <Plus className="h-4 w-4" />
              Nueva solicitud
            </Link>
          )}
          <Link
            to="/tickets/permiso"
            className="btn-secondary flex items-center gap-2 self-start"
          >
            <FileText className="h-4 w-4" />
            Pedir Permiso
          </Link>
        </div>
      </div>

      {/* Period alert */}
      {period && (
        <div className={`rounded-xl p-4 flex items-center gap-3 ${period.open ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
          <div className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${period.open ? 'bg-green-500' : 'bg-amber-400'}`} />
          <p className={`text-sm font-semibold ${period.open ? 'text-green-700' : 'text-amber-700'}`}>
            {period.message}
          </p>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-3">
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input w-auto">
          <option value="">Todos los estados</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : tickets.length === 0 ? (
        <div className="card text-center py-16 text-slate-400">
          <Ticket className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No hay tickets</p>
          {user?.role === 'tutor' && period?.open && (
            <p className="text-sm mt-1">Puedes enviar tu solicitud hasta el día 5</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map(t => (
            <TicketCard key={t.id} ticket={t} isAdmin={isAdmin} onChangeStatus={load} />
          ))}
        </div>
      )}
    </div>
  );
}
