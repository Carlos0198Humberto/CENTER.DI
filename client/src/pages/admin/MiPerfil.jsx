import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../hooks/useApi';
import Spinner from '../../components/ui/Spinner';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import {
  Camera, Save, Lock, User, Briefcase, FolderOpen,
  GraduationCap, Plus, Trash2, Eye, X, Edit2, FileText, Image,
} from 'lucide-react';

const ROLES_LABEL = {
  superadmin: 'Super Admin', directora: 'Directora',
  patrocinio: 'Patrocinio', tutor: 'Tutor/a', cocinera: 'Cocinera',
};

const DOC_TYPES = [
  'Antecedentes penales', 'Partida de nacimiento', 'DUI', 'Título académico',
  'Referencia laboral', 'Constancia médica', 'Constancia de trabajo', 'Otro',
];

const TABS = [
  { key: 'personal',  label: 'Datos personales',  icon: User },
  { key: 'laboral',   label: 'Información laboral', icon: Briefcase },
  { key: 'expediente',label: 'Expediente',          icon: FolderOpen },
  { key: 'cursos',    label: 'Cursos realizados',   icon: GraduationCap },
];

// ─── PESTAÑA 1: DATOS PERSONALES ──────────────────────────────────────────────
function TabPersonal({ user, onUpdated }) {
  const [form, setForm] = useState({
    name: '', email: '', phone: '', dui: '', birth_date: '', address: '',
  });
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '', email: user.email || '', phone: user.phone || '',
        dui: user.dui || '', birth_date: user.birth_date || '', address: user.address || '',
      });
      setPhotoPreview(user.photo_path || null);
    }
  }, [user]);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onPhotoChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
  };

  const calcAge = () => {
    if (!form.birth_date) return null;
    return Math.floor((Date.now() - new Date(form.birth_date)) / (365.25 * 24 * 3600 * 1000));
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/users/${user.id}`, form);
      if (photoFile) {
        const fd = new FormData();
        fd.append('photo', photoFile);
        await api.upload(`/users/${user.id}/photo`, fd);
        setPhotoFile(null);
      }
      toast.success('Datos actualizados correctamente.');
      onUpdated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const age = calcAge();

  return (
    <form onSubmit={save} className="card space-y-6">
      {/* Foto de perfil */}
      <div className="flex items-center gap-6">
        <div className="relative flex-shrink-0">
          <div className="h-28 w-28 rounded-3xl bg-primary-700 flex items-center justify-center overflow-hidden shadow-lg">
            {photoPreview
              ? <img src={photoPreview} alt="perfil" className="h-full w-full object-cover" />
              : <span className="text-white font-extrabold text-4xl uppercase">{user?.name?.[0]}</span>}
          </div>
          <label className="absolute -bottom-2 -right-2 bg-accent-500 text-white rounded-full p-2 cursor-pointer shadow-md hover:bg-accent-600 transition-colors">
            <Camera className="h-4 w-4" />
            <input type="file" accept="image/*" className="hidden" onChange={onPhotoChange} />
          </label>
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-800">{user?.name}</h3>
          <span className="badge badge-blue text-xs mt-1">{ROLES_LABEL[user?.role] || user?.role}</span>
          <p className="text-xs text-slate-400 mt-2">Haz clic en la cámara para cambiar la foto</p>
        </div>
      </div>

      {/* Campos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="label">Nombre completo</label>
          <input name="name" value={form.name} onChange={handle} className="input" />
        </div>
        <div>
          <label className="label">Correo electrónico</label>
          <input name="email" type="email" value={form.email} onChange={handle} className="input" />
        </div>
        <div>
          <label className="label">Teléfono / Contacto</label>
          <input name="phone" value={form.phone} onChange={handle} className="input" placeholder="0000-0000" />
        </div>
        <div>
          <label className="label">DUI</label>
          <input name="dui" value={form.dui} onChange={handle} className="input" placeholder="00000000-0" />
        </div>
        <div>
          <label className="label">Fecha de nacimiento</label>
          <input name="birth_date" type="date" value={form.birth_date} onChange={handle} className="input" />
        </div>
        {age !== null && (
          <div>
            <label className="label">Edad (calculada)</label>
            <input value={`${age} años`} readOnly className="input bg-slate-50 text-slate-500 cursor-not-allowed" />
          </div>
        )}
        <div className={age !== null ? '' : 'sm:col-span-2'}>
          <label className="label">Lugar de residencia</label>
          <input name="address" value={form.address} onChange={handle} className="input" placeholder="Municipio, Departamento" />
        </div>
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
          {saving ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-4 w-4" />}
          Guardar datos personales
        </button>
      </div>
    </form>
  );
}

// ─── PESTAÑA 2: INFORMACIÓN LABORAL ───────────────────────────────────────────
function TabLaboral({ user, onUpdated, isSelf, isAdmin }) {
  const [form, setForm] = useState({ work_start: '08:00', work_end: '17:00', entry_date: '', role: '', status: '' });
  const [saving, setSaving] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        work_start: user.work_start || '08:00',
        work_end: user.work_end || '17:00',
        entry_date: user.entry_date || '',
        role: user.role || '',
        status: user.status || 'activo',
      });
    }
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/users/${user.id}`, form);
      toast.success('Información laboral actualizada.');
      onUpdated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm) { toast.error('Las contraseñas no coinciden.'); return; }
    if (pwdForm.new_password.length < 6) { toast.error('Mínimo 6 caracteres.'); return; }
    setSavingPwd(true);
    try {
      await api.post('/auth/change-password', {
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      toast.success('Contraseña cambiada.');
      setPwdForm({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al cambiar contraseña.');
    } finally {
      setSavingPwd(false);
    }
  };

  const yearsWorking = user?.entry_date
    ? Math.floor((Date.now() - new Date(user.entry_date)) / (365.25 * 24 * 3600 * 1000))
    : null;

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="card space-y-4">
        <h3 className="font-bold text-slate-700 flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary-600" /> Datos laborales
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Rol - solo admin puede cambiar */}
          <div>
            <label className="label">Rol en el sistema</label>
            {isAdmin
              ? <select name="role" value={form.role} onChange={e => setForm({...form, role: e.target.value})} className="input">
                  {Object.entries(ROLES_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              : <input value={ROLES_LABEL[user?.role] || user?.role} readOnly className="input bg-slate-50 text-slate-500 cursor-not-allowed" />
            }
          </div>
          <div>
            <label className="label">Fecha de ingreso</label>
            <input
              type="date"
              value={form.entry_date}
              onChange={e => setForm({...form, entry_date: e.target.value})}
              className="input"
              readOnly={!isAdmin && !isSelf}
            />
          </div>
          {yearsWorking !== null && (
            <div>
              <label className="label">Años trabajando (calculado)</label>
              <input
                value={yearsWorking === 0 ? 'Menos de 1 año' : `${yearsWorking} año${yearsWorking !== 1 ? 's' : ''}`}
                readOnly
                className="input bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>
          )}
          <div>
            <label className="label">Estado</label>
            {isAdmin
              ? <select value={form.status} onChange={e => setForm({...form, status: e.target.value})} className="input">
                  <option value="activo">Activo</option>
                  <option value="inactivo">Inactivo</option>
                </select>
              : <input value={user?.status === 'activo' ? 'Activo' : 'Inactivo'} readOnly className="input bg-slate-50 text-slate-500 cursor-not-allowed" />
            }
          </div>
        </div>

        {/* Horario */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
          <p className="text-sm font-bold text-slate-600 mb-3">Horario de trabajo</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Hora de entrada</label>
              <input
                type="time"
                value={form.work_start}
                onChange={e => setForm({...form, work_start: e.target.value})}
                className="input"
              />
            </div>
            <div>
              <label className="label">Hora de salida</label>
              <input
                type="time"
                value={form.work_end}
                onChange={e => setForm({...form, work_end: e.target.value})}
                className="input"
              />
            </div>
          </div>
          {form.work_start && form.work_end && (
            <p className="text-xs text-slate-500 mt-2">
              Trabaja de <strong>{form.work_start}</strong> a <strong>{form.work_end}</strong>
            </p>
          )}
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-4 w-4" />}
            Guardar
          </button>
        </div>
      </form>

      {/* Cambiar contraseña (solo si es el propio perfil) */}
      {isSelf && (
        <form onSubmit={changePassword} className="card space-y-4">
          <h3 className="font-bold text-slate-700 flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary-600" /> Cambiar contraseña
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Contraseña actual</label>
              <input type="password" value={pwdForm.current_password}
                onChange={e => setPwdForm({...pwdForm, current_password: e.target.value})}
                className="input" placeholder="Contraseña actual" />
            </div>
            <div>
              <label className="label">Nueva contraseña</label>
              <input type="password" value={pwdForm.new_password}
                onChange={e => setPwdForm({...pwdForm, new_password: e.target.value})}
                className="input" placeholder="Mínimo 6 caracteres" />
            </div>
            <div>
              <label className="label">Confirmar</label>
              <input type="password" value={pwdForm.confirm}
                onChange={e => setPwdForm({...pwdForm, confirm: e.target.value})}
                className="input" placeholder="Repetir contraseña" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={savingPwd} className="btn-primary text-sm flex items-center gap-2">
              {savingPwd ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Lock className="h-4 w-4" />}
              Cambiar contraseña
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ─── PESTAÑA 3: EXPEDIENTE ────────────────────────────────────────────────────
function TabExpediente({ userId }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', doc_type: '', observations: '' });
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef();

  const load = async () => {
    setLoading(true);
    const data = await api.get(`/users/${userId}/documents`);
    setDocs(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [userId]);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) { toast.error('Selecciona un archivo.'); return; }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('name', form.name || file.name);
      fd.append('doc_type', form.doc_type);
      fd.append('observations', form.observations);
      await api.upload(`/users/${userId}/documents`, fd);
      toast.success('Documento agregado al expediente.');
      setForm({ name: '', doc_type: '', observations: '' });
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al subir el archivo.');
    } finally {
      setUploading(false);
    }
  };

  const del = async (id) => {
    await api.delete(`/users/documents/${id}`);
    toast.success('Documento eliminado.');
    load();
    setConfirm(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-700 flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-primary-600" /> Expediente personal
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {docs.length} / 15 documentos — PDF, JPG, PNG
            </p>
          </div>
          {docs.length < 15 && (
            <button onClick={() => setShowForm(v => !v)} className="btn-primary text-sm flex items-center gap-2">
              <Plus className="h-4 w-4" /> Agregar documento
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-3">
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-600 rounded-full transition-all"
              style={{ width: `${(docs.length / 15) * 100}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 mt-1">{15 - docs.length} espacios disponibles</p>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <form onSubmit={upload} className="card border border-primary-200 space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-bold text-primary-700 text-sm">Nuevo documento</p>
            <button type="button" onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Nombre del documento</label>
              <input value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                className="input" placeholder="Ej: Antecedentes penales 2024" />
            </div>
            <div>
              <label className="label">Tipo de documento</label>
              <select value={form.doc_type} onChange={e => setForm({...form, doc_type: e.target.value})} className="input">
                <option value="">— Seleccionar tipo —</option>
                {DOC_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Observaciones (opcional)</label>
              <input value={form.observations} onChange={e => setForm({...form, observations: e.target.value})}
                className="input" placeholder="Notas adicionales sobre este documento" />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Archivo</label>
              <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png"
                onChange={e => setFile(e.target.files[0])} className="input" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
            <button type="submit" disabled={uploading} className="btn-primary text-sm flex items-center gap-2">
              {uploading ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Subir al expediente
            </button>
          </div>
        </form>
      )}

      {/* Docs list */}
      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : docs.length === 0 ? (
        <div className="card text-center py-12 text-slate-400">
          <FolderOpen className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">El expediente está vacío</p>
          <p className="text-sm">Agrega documentos personales como partida de nacimiento, DUI, antecedentes, etc.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {docs.map((doc, i) => (
            <div key={doc.id} className="card flex items-start gap-3 hover:shadow-md transition-shadow">
              <div className="flex-shrink-0 bg-primary-50 text-primary-600 rounded-xl p-2.5">
                {doc.file_path?.endsWith('.pdf') || doc.file_path?.includes('pdf')
                  ? <FileText className="h-6 w-6" />
                  : <Image className="h-6 w-6" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-slate-800 leading-tight">{doc.name}</p>
                    {doc.doc_type && (
                      <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full mt-1 inline-block">{doc.doc_type}</span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 flex-shrink-0 bg-slate-50 px-2 py-1 rounded-lg">#{i + 1}</span>
                </div>
                {doc.observations && (
                  <p className="text-xs text-slate-400 mt-1 italic">{doc.observations}</p>
                )}
                <p className="text-xs text-slate-400 mt-1">
                  {new Date(doc.uploaded_at).toLocaleDateString('es-SV')}
                </p>
              </div>
              <div className="flex gap-1.5 flex-shrink-0">
                <a href={doc.file_path} target="_blank" rel="noreferrer"
                  className="text-blue-400 hover:text-blue-600 p-1">
                  <Eye className="h-4 w-4" />
                </a>
                <button onClick={() => setConfirm(doc.id)} className="text-red-400 hover:text-red-600 p-1">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title="¿Eliminar documento?"
        message="El archivo se eliminará permanentemente del expediente."
        onConfirm={() => del(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

// ─── PESTAÑA 4: CURSOS REALIZADOS ────────────────────────────────────────────
function TabCursos({ userId }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ course_name: '', institution: '', date_completed: '', duration: '', observations: '' });
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const emptyForm = { course_name: '', institution: '', date_completed: '', duration: '', observations: '' };

  const load = async () => {
    setLoading(true);
    const data = await api.get(`/users/${userId}/courses`);
    setCourses(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [userId]);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openNew = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (c) => {
    setEditing(c.id);
    setForm({ course_name: c.course_name, institution: c.institution || '',
              date_completed: c.date_completed || '', duration: c.duration || '',
              observations: c.observations || '' });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.course_name) { toast.error('El nombre del curso es requerido.'); return; }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/users/courses/${editing}`, form);
        toast.success('Curso actualizado.');
      } else {
        await api.post(`/users/${userId}/courses`, form);
        toast.success('Curso registrado.');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const del = async (id) => {
    await api.delete(`/users/courses/${id}`);
    toast.success('Curso eliminado.');
    load();
    setConfirm(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-700 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary-600" /> Cursos y capacitaciones
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">{courses.length} / 30 cursos registrados</p>
          </div>
          {courses.length < 30 && (
            <button onClick={openNew} className="btn-primary text-sm flex items-center gap-2">
              <Plus className="h-4 w-4" /> Agregar curso
            </button>
          )}
        </div>
        {/* Progress bar */}
        <div className="mt-3">
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-accent-500 rounded-full transition-all" style={{ width: `${(courses.length / 30) * 100}%` }} />
          </div>
          <p className="text-xs text-slate-400 mt-1">{30 - courses.length} espacios disponibles</p>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="card border border-primary-200 space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-bold text-primary-700 text-sm">{editing ? 'Editar curso' : 'Nuevo curso'}</p>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label">Nombre del curso / capacitación *</label>
                <input name="course_name" value={form.course_name} onChange={handle}
                  className="input" placeholder="Ej: Primeros auxilios infantiles" />
              </div>
              <div>
                <label className="label">Institución que lo impartió</label>
                <input name="institution" value={form.institution} onChange={handle}
                  className="input" placeholder="Ej: Cruz Roja Salvadoreña" />
              </div>
              <div>
                <label className="label">Fecha de realización</label>
                <input name="date_completed" type="date" value={form.date_completed} onChange={handle} className="input" />
              </div>
              <div>
                <label className="label">Duración</label>
                <input name="duration" value={form.duration} onChange={handle}
                  className="input" placeholder="Ej: 40 horas, 3 días, 1 semana" />
              </div>
              <div>
                <label className="label">Observaciones</label>
                <input name="observations" value={form.observations} onChange={handle}
                  className="input" placeholder="Notas adicionales" />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm">Cancelar</button>
              <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2">
                {saving ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {editing ? 'Guardar cambios' : 'Registrar curso'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Courses list */}
      {loading ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : courses.length === 0 ? (
        <div className="card text-center py-12 text-slate-400">
          <GraduationCap className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No hay cursos registrados</p>
          <p className="text-sm">Registra los cursos y capacitaciones realizadas</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((c, i) => (
            <div key={c.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-xl bg-accent-100 text-accent-600 flex items-center justify-center font-extrabold text-sm flex-shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800">{c.course_name}</p>
                  <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-500">
                    {c.institution && <span>🏫 {c.institution}</span>}
                    {c.date_completed && <span>📅 {new Date(c.date_completed).toLocaleDateString('es-SV')}</span>}
                    {c.duration && <span>⏱ {c.duration}</span>}
                  </div>
                  {c.observations && <p className="text-xs text-slate-400 mt-1 italic">{c.observations}</p>}
                </div>
                <div className="flex gap-1.5 flex-shrink-0">
                  <button onClick={() => openEdit(c)} className="text-slate-400 hover:text-primary-600 p-1">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button onClick={() => setConfirm(c.id)} className="text-slate-400 hover:text-red-500 p-1">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title="¿Eliminar este curso?"
        message="Se eliminará el registro de este curso permanentemente."
        onConfirm={() => del(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────
export default function MiPerfil({ userId: propUserId }) {
  const { user: authUser, refreshUser } = useAuth();
  const userId = propUserId || authUser?.id;
  const isSelf = !propUserId || propUserId === authUser?.id;
  const isAdmin = authUser?.role === 'superadmin';

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('personal');

  const loadUser = async () => {
    setLoading(true);
    try {
      const data = await api.get(`/users/${userId}`);
      setUser(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadUser(); }, [userId]);

  const onUpdated = () => {
    loadUser();
    if (isSelf) refreshUser();
  };

  if (loading) return <div className="flex justify-center py-20"><Spinner size="lg" /></div>;
  if (!user) return <p className="text-slate-500 text-center py-20">Usuario no encontrado.</p>;

  const yearsWorking = user.entry_date
    ? Math.floor((Date.now() - new Date(user.entry_date)) / (365.25 * 24 * 3600 * 1000))
    : null;
  const age = user.birth_date
    ? Math.floor((Date.now() - new Date(user.birth_date)) / (365.25 * 24 * 3600 * 1000))
    : null;

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Hero card */}
      <div className="card bg-gradient-to-r from-primary-700 to-primary-800 text-white">
        <div className="flex items-center gap-5">
          <div className="h-20 w-20 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-lg">
            {user.photo_path
              ? <img src={user.photo_path} alt={user.name} className="h-full w-full object-cover" />
              : <span className="text-white font-extrabold text-3xl uppercase">{user.name?.[0]}</span>}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-extrabold truncate">{user.name}</h1>
            <p className="text-primary-200 text-sm">{ROLES_LABEL[user.role] || user.role}</p>
            <div className="flex flex-wrap gap-3 mt-2 text-xs text-primary-200">
              {age !== null && <span>🎂 {age} años</span>}
              {yearsWorking !== null && <span>💼 {yearsWorking === 0 ? 'Menos de 1 año' : `${yearsWorking} año${yearsWorking !== 1 ? 's' : ''} trabajando`}</span>}
              {user.work_start && user.work_end && <span>🕐 {user.work_start} – {user.work_end}</span>}
              {user.phone && <span>📞 {user.phone}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-1 bg-slate-100 p-1 rounded-xl">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-all flex-1 justify-center
              ${tab === key ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            <Icon className="h-4 w-4 flex-shrink-0" />
            <span className="hidden sm:block">{label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'personal'   && <TabPersonal user={user} onUpdated={onUpdated} />}
      {tab === 'laboral'    && <TabLaboral user={user} onUpdated={onUpdated} isSelf={isSelf} isAdmin={isAdmin} />}
      {tab === 'expediente' && <TabExpediente userId={userId} />}
      {tab === 'cursos'     && <TabCursos userId={userId} />}
    </div>
  );
}
