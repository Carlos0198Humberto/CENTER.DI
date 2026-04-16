import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../hooks/useApi';
import Spinner from '../../components/ui/Spinner';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { Plus, Edit2, X, Save, User, Eye } from 'lucide-react';

const ROLES = ['superadmin', 'directora', 'patrocinio', 'tutor', 'cocinera', 'psicologa', 'nutricionista'];
const ROLES_LABEL = {
  superadmin:    'Super Admin',
  directora:     'Directora',
  patrocinio:    'Patrocinio',
  tutor:         'Tutor/a',
  cocinera:      'Cocinera',
  psicologa:     'Psicóloga',
  nutricionista: 'Nutricionista',
};

const emptyForm = {
  name: '', email: '', username: '', password: '',
  role: 'tutor', phone: '', dui: '', entry_date: '',
  status: 'activo', clases_virtuales_activo: 0,
};

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.get('/users');
      setUsers(data);
    } catch (err) {
      toast.error('No se pudieron cargar los usuarios. Verifica la conexión con el servidor.');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (u) => {
    setEditing(u.id);
    setForm({
      name: u.name, email: u.email, username: u.username,
      password: '', role: u.role, phone: u.phone || '',
      dui: u.dui || '', entry_date: u.entry_date || '', status: u.status,
      clases_virtuales_activo: u.clases_virtuales_activo || 0,
    });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.username || (!editing && !form.password)) {
      toast.error('Completa todos los campos requeridos.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/users/${editing}`, form);
        toast.success('Usuario actualizado.');
      } else {
        await api.post('/users', form);
        toast.success('Usuario creado correctamente.');
      }
      setShowForm(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Usuarios del sistema</h1>
          <p className="text-slate-500 text-sm">{users.length} usuario{users.length !== 1 ? 's' : ''} registrado{users.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2">
          <Plus className="h-4 w-4" /> Nuevo usuario
        </button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-800">{editing ? 'Editar usuario' : 'Nuevo usuario'}</h2>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={submit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="label">Nombre completo *</label>
                  <input name="name" value={form.name} onChange={handle} className="input" placeholder="Ej: Ana María García" />
                </div>
                <div>
                  <label className="label">Usuario *</label>
                  <input name="username" value={form.username} onChange={handle} className="input" placeholder="Ej: agarcia" disabled={!!editing} />
                </div>
                <div>
                  <label className="label">Rol *</label>
                  <select name="role" value={form.role} onChange={handle} className="input">
                    {ROLES.map(r => <option key={r} value={r}>{ROLES_LABEL[r]}</option>)}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="label">Correo electrónico *</label>
                  <input name="email" type="email" value={form.email} onChange={handle} className="input" placeholder="correo@ejemplo.com" />
                </div>
                <div>
                  <label className="label">{editing ? 'Nueva contraseña (dejar vacío para mantener)' : 'Contraseña *'}</label>
                  <input name="password" type="password" value={form.password} onChange={handle} className="input" placeholder={editing ? 'Nueva contraseña' : 'Mínimo 6 caracteres'} />
                </div>
                <div>
                  <label className="label">Teléfono</label>
                  <input name="phone" value={form.phone} onChange={handle} className="input" placeholder="0000-0000" />
                </div>
                <div>
                  <label className="label">DUI</label>
                  <input name="dui" value={form.dui} onChange={handle} className="input" placeholder="00000000-0" />
                </div>
                <div>
                  <label className="label">Fecha de ingreso</label>
                  <input name="entry_date" type="date" value={form.entry_date} onChange={handle} className="input" />
                </div>
                {editing && (
                  <div>
                    <label className="label">Estado</label>
                    <select name="status" value={form.status} onChange={handle} className="input">
                      <option value="activo">Activo</option>
                      <option value="inactivo">Inactivo</option>
                    </select>
                  </div>
                )}
                {/* Toggle Clases Virtuales — solo para tutores */}
                {form.role === 'tutor' && (
                  <div className="col-span-2">
                    <label className="flex items-center gap-3 cursor-pointer select-none">
                      <div className="relative">
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={form.clases_virtuales_activo === 1}
                          onChange={e => setForm(f => ({ ...f, clases_virtuales_activo: e.target.checked ? 1 : 0 }))}
                        />
                        <div className={`w-11 h-6 rounded-full transition-colors ${form.clases_virtuales_activo ? 'bg-indigo-600' : 'bg-slate-200'}`}/>
                        <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.clases_virtuales_activo ? 'translate-x-5' : ''}`}/>
                      </div>
                      <span className="text-sm font-semibold text-slate-700">
                        Habilitar módulo Clases Virtuales
                        <span className="text-xs text-slate-400 font-normal ml-2">(Solo tutoras con clases por Zoom)</span>
                      </span>
                    </label>
                  </div>
                )}
              </div>
              <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancelar</button>
                <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
                  {saving ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Save className="h-4 w-4" />}
                  {editing ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Users table */}
      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Usuario', 'Rol', 'Teléfono', 'Estado', 'Acciones'].map(h => (
                    <th key={h} className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-xl bg-primary-700 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {u.photo_path
                            ? <img src={u.photo_path} alt="" className="h-full w-full object-cover" />
                            : <User className="h-4 w-4 text-white" />}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-slate-800">{u.name}</div>
                          <div className="text-xs text-slate-400">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize inline-block w-fit
                          ${u.role === 'psicologa' ? 'bg-indigo-100 text-indigo-700' :
                            u.role === 'nutricionista' ? 'bg-emerald-100 text-emerald-700' :
                            'bg-primary-50 text-primary-700'}`}>
                          {ROLES_LABEL[u.role] || u.role}
                        </span>
                        {u.role === 'tutor' && u.clases_virtuales_activo ? (
                          <span className="text-xs bg-violet-100 text-violet-600 px-2 py-0.5 rounded-full inline-block w-fit font-medium">
                            📹 Clases virtuales
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">{u.phone || '—'}</td>
                    <td className="px-4 py-3"><Badge status={u.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/usuarios/${u.id}/perfil`)}
                          title="Ver perfil completo"
                          className="text-slate-400 hover:text-primary-600 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(u)}
                          title="Editar datos básicos"
                          className="text-slate-400 hover:text-primary-600 transition-colors"
                        >
                          <Edit2 className="h-4 w-4" />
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
  );
}
