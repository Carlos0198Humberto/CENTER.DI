/**
 * ClasesVirtuales – Módulo de gestión de clases virtuales (Zoom, etc.)
 * Permite registrar clases, subir evidencias y compartir el link por WhatsApp.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import { useConfirm } from '../../hooks/useConfirm';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  Video, Plus, Trash2, Upload, Eye, Link2,
  Check, X, Pencil, ChevronDown, ChevronUp,
  Camera, Share2, Loader2, ExternalLink,
} from 'lucide-react';

const BASE_URL = 'http://localhost:3000';
const TOKEN_KEY = 'cdi_token';

const ESTADO_COLOR = {
  programada: 'bg-blue-100 text-blue-700',
  realizada:  'bg-green-100 text-green-700',
  cancelada:  'bg-red-100 text-red-700',
};

const emptyForm = {
  titulo: '',
  descripcion: '',
  fecha: '',
  hora: '',
  link_clase: '',
  plataforma: 'Zoom',
  co_tutor_id: '',
  estado: 'programada',
};

function sharingText(clase) {
  let msg = `📚 *${clase.titulo}*\n`;
  if (clase.fecha) msg += `📅 Fecha: ${clase.fecha}\n`;
  if (clase.hora)  msg += `🕐 Hora: ${clase.hora}\n`;
  if (clase.link_clase) msg += `🔗 Link: ${clase.link_clase}\n`;
  msg += `\n_CDI ES-0030 Sueño de Amor_`;
  return encodeURIComponent(msg);
}

// ─── Card de clase ─────────────────────────────────────────────────────────────
function ClaseCard({ clase, onRefresh, tutores, isAdmin }) {
  const { confirm, dialogProps } = useConfirm();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({ ...clase });
  const evidRef = useRef(null);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const guardar = async () => {
    try {
      await api.put(`/clases/${clase.id}`, form);
      toast.success('Clase actualizada.');
      setEditMode(false);
      onRefresh();
    } catch (e) { toast.error(e?.response?.data?.error || 'Error.'); }
  };

  const eliminar = async () => {
    const ok = await confirm('¿Eliminar clase?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/clases/${clase.id}`); toast.success('Clase eliminada.'); onRefresh(); }
    catch { toast.error('Error al eliminar.'); }
  };

  const subirEvidencia = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const fd = new FormData();
      fd.append('evidencia', file);
      const resp = await fetch(`${BASE_URL}/api/clases/${clase.id}/evidencia`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Error');
      toast.success('Evidencia subida.');
      onRefresh();
    } catch (e) { toast.error(e.message); }
    finally {
      setUploading(false);
      if (evidRef.current) evidRef.current.value = '';
    }
  };

  const eliminarEvidencia = async (eid) => {
    const ok = await confirm('¿Eliminar evidencia?', 'Esta acción no se puede deshacer.');
    if (!ok) return;
    try { await api.delete(`/clases/${clase.id}/evidencia/${eid}`); onRefresh(); }
    catch { toast.error('Error al eliminar.'); }
  };

  const waLink = clase.link_clase
    ? `https://wa.me/?text=${sharingText(clase)}`
    : null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Cabecera */}
      <div
        className="flex items-center gap-3 p-4 cursor-pointer hover:bg-slate-50 transition"
        onClick={() => setOpen(v => !v)}
      >
        <div className="flex-shrink-0 w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
          <Video size={20} className="text-indigo-600"/>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate">{clase.titulo}</p>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
            {clase.fecha && <span>📅 {clase.fecha}</span>}
            {clase.hora && <span>🕐 {clase.hora}</span>}
            <span className="font-semibold text-slate-600">{clase.plataforma}</span>
            {clase.tutor_nombre && <span>👩‍🏫 {clase.tutor_nombre}</span>}
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ESTADO_COLOR[clase.estado] || ''}`}>
            {clase.estado}
          </span>
          {open ? <ChevronUp size={16} className="text-slate-400"/> : <ChevronDown size={16} className="text-slate-400"/>}
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-100 p-4 space-y-4">
          {editMode ? (
            /* ── Formulario edición ── */
            <div className="space-y-3">
              <input name="titulo" value={form.titulo} onChange={handle} className="input" placeholder="Título"/>
              <textarea name="descripcion" value={form.descripcion || ''} onChange={handle} rows={2} className="input resize-none" placeholder="Descripción"/>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label text-xs">Fecha</label><input type="date" name="fecha" value={form.fecha || ''} onChange={handle} className="input"/></div>
                <div><label className="label text-xs">Hora</label><input type="time" name="hora" value={form.hora || ''} onChange={handle} className="input"/></div>
              </div>
              <input name="link_clase" value={form.link_clase || ''} onChange={handle} className="input" placeholder="Link de la clase (Zoom, Meet…)"/>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">Plataforma</label>
                  <select name="plataforma" value={form.plataforma} onChange={handle} className="input">
                    {['Zoom','Google Meet','Teams','Otro'].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label text-xs">Estado</label>
                  <select name="estado" value={form.estado} onChange={handle} className="input">
                    <option value="programada">Programada</option>
                    <option value="realizada">Realizada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              </div>
              {isAdmin && (
                <div>
                  <label className="label text-xs">Co-tutora</label>
                  <select name="co_tutor_id" value={form.co_tutor_id || ''} onChange={handle} className="input">
                    <option value="">Sin co-tutora</option>
                    {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={guardar} className="btn-primary text-sm flex items-center gap-1.5"><Check size={14}/> Guardar</button>
                <button onClick={() => { setEditMode(false); setForm({ ...clase }); }} className="btn-secondary text-sm"><X size={14}/></button>
              </div>
            </div>
          ) : (
            /* ── Vista detalle ── */
            <div className="space-y-3">
              {clase.descripcion && <p className="text-sm text-slate-600 italic">{clase.descripcion}</p>}
              {clase.co_tutor_nombre && <p className="text-sm text-slate-500">Co-tutora: <strong>{clase.co_tutor_nombre}</strong></p>}

              {/* Link clase */}
              {clase.link_clase ? (
                <div className="flex items-center gap-2 bg-indigo-50 rounded-xl p-3 border border-indigo-200">
                  <Link2 size={16} className="text-indigo-600 flex-shrink-0"/>
                  <a href={clase.link_clase} target="_blank" rel="noopener noreferrer"
                    className="text-sm text-indigo-700 font-semibold truncate hover:underline flex-1">
                    {clase.link_clase}
                  </a>
                  <a href={clase.link_clase} target="_blank" rel="noopener noreferrer"
                    className="flex-shrink-0 p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition">
                    <ExternalLink size={14}/>
                  </a>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-amber-50 rounded-xl p-3 border border-amber-200">
                  <Link2 size={16} className="text-amber-500 flex-shrink-0"/>
                  <span className="text-sm text-amber-700 italic">Link de la clase no disponible aún</span>
                </div>
              )}

              {/* Acciones */}
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setEditMode(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition">
                  <Pencil size={13}/> Editar
                </button>
                {waLink && (
                  <a href={waLink} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 transition">
                    <Share2 size={13}/> Compartir WhatsApp
                  </a>
                )}
                <button onClick={eliminar}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100 transition">
                  <Trash2 size={13}/> Eliminar
                </button>
              </div>

              {/* Evidencias */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-500 uppercase">Evidencias ({clase.evidencias?.length || 0})</p>
                  <label className="flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold border border-purple-200 transition">
                    {uploading ? <Loader2 size={13} className="animate-spin"/> : <Camera size={13}/>}
                    {uploading ? 'Subiendo…' : 'Subir captura'}
                    <input ref={evidRef} type="file" accept="image/*" className="hidden" disabled={uploading}
                      onChange={e => subirEvidencia(e.target.files[0])}/>
                  </label>
                </div>
                {(clase.evidencias || []).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {clase.evidencias.map(ev => (
                      <div key={ev.id} className="relative group">
                        <img src={`${BASE_URL}/archivos/${ev.foto_path}`} alt="Evidencia"
                          className="w-full h-24 object-cover rounded-xl border border-slate-200 cursor-pointer"
                          onClick={() => window.open(`${BASE_URL}/archivos/${ev.foto_path}`, '_blank')}/>
                        <button onClick={() => eliminarEvidencia(ev.id)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition">
                          <X size={10}/>
                        </button>
                        {ev.observaciones && <p className="text-xs text-slate-400 truncate mt-0.5">{ev.observaciones}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmDialog {...dialogProps} />
    </div>
  );
}

// ─── Componente principal ──────────────────────────────────────────────────────
export default function ClasesVirtuales() {
  const { user } = useAuth();
  const [clases, setClases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tutores, setTutores] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const isAdmin = ['superadmin', 'directora'].includes(user?.role);

  // Control de acceso: solo admin/directora o tutores con clases_virtuales_activo
  const tieneAcceso = isAdmin || (user?.clases_virtuales_activo === 1);
  if (!tieneAcceso) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-400">
        <Video className="h-16 w-16 mb-4 opacity-20" />
        <h2 className="text-lg font-bold text-slate-600 mb-1">Módulo no disponible</h2>
        <p className="text-sm text-center max-w-xs">
          El módulo de Clases Virtuales no está habilitado para tu cuenta.<br/>
          Comunícate con la administración para activarlo.
        </p>
      </div>
    );
  }

  const load = useCallback(async () => {
    setLoading(true);
    try { setClases(await api.get('/clases')); }
    catch { toast.error('Error al cargar clases.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    load();
    api.get('/users').then(data => setTutores(data.filter(u => u.role === 'tutor' && u.status === 'activo'))).catch(() => {});
  }, [load]);

  const handle = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const crear = async (e) => {
    e.preventDefault();
    try {
      await api.post('/clases', form);
      toast.success('Clase registrada.');
      setShowForm(false);
      setForm({ ...emptyForm });
      load();
    } catch (e) { toast.error(e?.response?.data?.error || 'Error.'); }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <Video className="h-6 w-6 text-indigo-600"/> Clases Virtuales
          </h1>
          <p className="text-slate-500 text-sm">Gestión de clases Zoom / Meet con evidencias</p>
        </div>
        <button onClick={() => setShowForm(v => !v)}
          className="btn-primary flex items-center gap-2">
          <Plus className="h-4 w-4"/> Nueva clase
        </button>
      </div>

      {/* Formulario */}
      {showForm && (
        <form onSubmit={crear} className="card border-2 border-indigo-200 space-y-4">
          <h3 className="font-bold text-indigo-700">Registrar nueva clase</h3>
          <input name="titulo" value={form.titulo} onChange={handle} className="input" placeholder="Título de la clase *" required/>
          <textarea name="descripcion" value={form.descripcion} onChange={handle} rows={2} className="input resize-none" placeholder="Descripción..."/>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label text-xs">Fecha</label><input type="date" name="fecha" value={form.fecha} onChange={handle} className="input"/></div>
            <div><label className="label text-xs">Hora</label><input type="time" name="hora" value={form.hora} onChange={handle} className="input"/></div>
          </div>
          <input name="link_clase" value={form.link_clase} onChange={handle} className="input" placeholder="Link de la clase (se puede agregar después)"/>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label text-xs">Plataforma</label>
              <select name="plataforma" value={form.plataforma} onChange={handle} className="input">
                {['Zoom','Google Meet','Teams','Otro'].map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            {isAdmin && (
              <div>
                <label className="label text-xs">Co-tutora</label>
                <select name="co_tutor_id" value={form.co_tutor_id} onChange={handle} className="input">
                  <option value="">Sin co-tutora</option>
                  {tutores.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-2 pt-2 border-t border-slate-100">
            <button type="submit" className="btn-primary text-sm">Guardar clase</button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
          </div>
        </form>
      )}

      {/* Lista */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 border-4 border-indigo-300 border-t-indigo-600 rounded-full animate-spin"/>
        </div>
      ) : clases.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Video className="h-12 w-12 mx-auto mb-3 opacity-30"/>
          <p>No hay clases registradas aún.</p>
          <p className="text-sm mt-1">Haz clic en "Nueva clase" para agregar la primera.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {clases.map(c => (
            <ClaseCard key={c.id} clase={c} onRefresh={load} tutores={tutores} isAdmin={isAdmin}/>
          ))}
        </div>
      )}
    </div>
  );
}
