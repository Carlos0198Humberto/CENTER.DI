import { useState, useEffect } from 'react';
import { api } from '../../../hooks/useApi';
import toast from 'react-hot-toast';
import { Save, Camera, TreePine, Gift } from 'lucide-react';

const PARENTESCO = ['Padre', 'Madre', 'Abuelo(a)', 'Tío(a)', 'Hermano(a)', 'Otro'];
const ESCOLARIDAD = ['Kinder 1', 'Kinder 2', 'Kinder 3', 'Preparatoria', '1° grado', '2° grado', '3° grado', 'Otro'];
const ESTADOS = ['activo', 'egresado', 'inactivo'];

const REGALO_OPCIONES = [
  { value: 'ropa',            label: 'Ropa' },
  { value: 'calzado',         label: 'Calzado' },
  { value: 'utiles_escolares',label: 'Útiles escolares' },
  { value: 'juguetes',        label: 'Juguetes' },
  { value: 'otro',            label: 'Otro' },
  { value: 'sin_seleccionar', label: 'Sin seleccionar' },
];

const empty = {
  first_name: '', last_name: '', birth_date: '', gender: '',
  phone: '', whatsapp: '', guardian_name: '', guardian_relation: '',
  location: '', education_level: '', tutor_id: '',
  entry_date: '', status: 'activo',
  regalo_navideno: 'sin_seleccionar', regalo_talla: '', regalo_notas: '',
};

export default function DatosGenerales({ beneficiario, onSaved }) {
  const [form, setForm] = useState(empty);
  const [tutors, setTutors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  useEffect(() => {
    api.get('/users/tutors').then(setTutors).catch(() => {});
  }, []);

  useEffect(() => {
    if (beneficiario) {
      setForm({
        first_name: beneficiario.first_name || '',
        last_name: beneficiario.last_name || '',
        birth_date: beneficiario.birth_date || '',
        gender: beneficiario.gender || '',
        phone: beneficiario.phone || '',
        whatsapp: beneficiario.whatsapp || '',
        guardian_name: beneficiario.guardian_name || '',
        guardian_relation: beneficiario.guardian_relation || '',
        location: beneficiario.location || '',
        education_level: beneficiario.education_level || '',
        tutor_id: beneficiario.tutor_id || '',
        entry_date: beneficiario.entry_date || '',
        status: beneficiario.status || 'activo',
        regalo_navideno: beneficiario.regalo_navideno || 'sin_seleccionar',
        regalo_talla: beneficiario.regalo_talla || '',
        regalo_notas: beneficiario.regalo_notas || '',
      });
      if (beneficiario.photo_path) setPhotoPreview(beneficiario.photo_path);
    }
  }, [beneficiario]);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onPhotoChange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    setPhotoFile(f);
    setPhotoPreview(URL.createObjectURL(f));
  };

  const calcAge = () => {
    if (!form.birth_date) return null;
    const diff = Date.now() - new Date(form.birth_date).getTime();
    return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.first_name || !form.last_name) {
      toast.error('Nombre y apellido son requeridos.');
      return;
    }
    setSaving(true);
    try {
      let saved;
      if (beneficiario) {
        await api.put(`/beneficiaries/${beneficiario.id}`, form);
        saved = { id: beneficiario.id };
        toast.success('Datos actualizados correctamente.');
      } else {
        saved = await api.post('/beneficiaries', form);
        toast.success('Beneficiario registrado correctamente.');
      }
      if (photoFile) {
        const fd = new FormData();
        fd.append('photo', photoFile);
        await api.upload(`/beneficiaries/${saved.id}/photo`, fd);
      }
      onSaved?.(saved);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  const age = calcAge();

  return (
    <form onSubmit={submit} className="card space-y-6">
      {/* Foto */}
      <div className="flex items-center gap-5">
        <div className="relative">
          <div className="h-24 w-24 rounded-2xl bg-primary-100 border-2 border-primary-200 flex items-center justify-center overflow-hidden">
            {photoPreview
              ? <img src={photoPreview} alt="foto" className="h-full w-full object-cover" />
              : <Camera className="h-8 w-8 text-primary-400" />}
          </div>
          <label className="absolute -bottom-2 -right-2 bg-accent-500 text-white rounded-full p-1.5 cursor-pointer shadow-md hover:bg-accent-600 transition-colors">
            <Camera className="h-3.5 w-3.5" />
            <input type="file" accept="image/*" className="hidden" onChange={onPhotoChange} />
          </label>
        </div>
        <div>
          <p className="font-semibold text-slate-700">Foto del beneficiario</p>
          <p className="text-xs text-slate-400">JPG, PNG o WEBP — sin límite de tamaño</p>
          {beneficiario && (
            <p className="text-xs font-mono text-slate-500 mt-1 bg-slate-100 px-2 py-0.5 rounded">{beneficiario.code}</p>
          )}
        </div>
      </div>

      {/* Nombre */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Nombres *</label>
          <input name="first_name" value={form.first_name} onChange={handle} className="input" placeholder="Ej: María José" required />
        </div>
        <div>
          <label className="label">Apellidos *</label>
          <input name="last_name" value={form.last_name} onChange={handle} className="input" placeholder="Ej: García López" required />
        </div>
      </div>

      {/* Fecha / Edad / Género */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="label">Fecha de nacimiento</label>
          <input name="birth_date" type="date" value={form.birth_date} onChange={handle} className="input" />
        </div>
        <div>
          <label className="label">Edad calculada</label>
          <input value={age !== null ? `${age} años` : '—'} readOnly className="input bg-slate-50 text-slate-500 cursor-not-allowed" />
        </div>
        <div>
          <label className="label">Género</label>
          <select name="gender" value={form.gender} onChange={handle} className="input">
            <option value="">— Seleccionar —</option>
            <option value="masculino">Masculino</option>
            <option value="femenino">Femenino</option>
          </select>
        </div>
      </div>

      {/* Encargado */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="label">Nombre del encargado</label>
          <input name="guardian_name" value={form.guardian_name} onChange={handle} className="input" placeholder="Nombre completo" />
        </div>
        <div>
          <label className="label">Parentesco</label>
          <select name="guardian_relation" value={form.guardian_relation} onChange={handle} className="input">
            <option value="">— Seleccionar —</option>
            {PARENTESCO.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Teléfono / WhatsApp</label>
          <input name="phone" value={form.phone} onChange={handle} className="input" placeholder="0000-0000" />
        </div>
      </div>

      {/* Ubicación / Escolaridad */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="label">Dirección / Ubicación</label>
          <input name="location" value={form.location} onChange={handle} className="input" placeholder="Municipio, Departamento" />
        </div>
        <div>
          <label className="label">Escolaridad</label>
          <select name="education_level" value={form.education_level} onChange={handle} className="input">
            <option value="">— Seleccionar —</option>
            {ESCOLARIDAD.map(e => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
      </div>

      {/* Tutor / Fecha ingreso / Estado */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="label">Tutor CDI asignado</label>
          <select name="tutor_id" value={form.tutor_id} onChange={handle} className="input">
            <option value="">— Sin asignar —</option>
            {tutors.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Fecha de ingreso</label>
          <input name="entry_date" type="date" value={form.entry_date} onChange={handle} className="input" />
        </div>
        <div>
          <label className="label">Estado</label>
          <select name="status" value={form.status} onChange={handle} className="input">
            {ESTADOS.map(s => (
              <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ─── SECCIÓN REGALO NAVIDEÑO ─────────────────────────────────────── */}
      <div className="border-t border-slate-100 pt-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-3">
          <TreePine className="h-4 w-4 text-red-500" />
          Preferencia de Regalo Navideño
        </h3>
        <div className="bg-gradient-to-r from-red-50 to-green-50 border border-red-100 rounded-xl p-4 space-y-4">
          <div>
            <label className="label">Tipo de regalo deseado</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {REGALO_OPCIONES.map(op => (
                <button
                  key={op.value} type="button"
                  onClick={() => setForm(f => ({ ...f, regalo_navideno: op.value }))}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${
                    form.regalo_navideno === op.value
                      ? 'bg-red-500 text-white border-red-500 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-red-300'
                  }`}
                >
                  {op.value === 'sin_seleccionar' && <Gift className="h-3.5 w-3.5 inline mr-1 opacity-50" />}
                  {op.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">Talla (si aplica)</label>
              <input
                name="regalo_talla"
                value={form.regalo_talla}
                onChange={handle}
                className="input"
                placeholder="Ej: 4, 6, 8, 10, 28, M, L..."
              />
            </div>
            <div>
              <label className="label">Notas adicionales</label>
              <input
                name="regalo_notas"
                value={form.regalo_notas}
                onChange={handle}
                className="input"
                placeholder="Ej: Prefiere color azul, marca específica..."
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
          {saving
            ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <Save className="h-4 w-4" />}
          {beneficiario ? 'Guardar cambios' : 'Registrar beneficiario'}
        </button>
      </div>
    </form>
  );
}
