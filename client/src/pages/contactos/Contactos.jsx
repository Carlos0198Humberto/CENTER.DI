/**
 * Contactos – Directorio de todo el personal del CDI.
 */
import { useState, useEffect } from 'react';
import { api } from '../../hooks/useApi';
import { Phone, Mail, User, Users, Search } from 'lucide-react';

const BASE_URL = 'http://localhost:3000';

const ROLE_LABEL = {
  superadmin: 'Administrador',
  directora: 'Directora',
  tutor: 'Tutor/a',
  patrocinio: 'Patrocinio',
  cocinera: 'Cocinera',
};

const ROLE_COLOR = {
  superadmin: 'bg-purple-100 text-purple-700',
  directora:  'bg-indigo-100 text-indigo-700',
  tutor:      'bg-green-100 text-green-700',
  patrocinio: 'bg-blue-100 text-blue-700',
  cocinera:   'bg-amber-100 text-amber-700',
};

function whatsappLink(phone) {
  if (!phone) return null;
  const clean = phone.replace(/\D/g, '');
  if (!clean) return null;
  const num = clean.startsWith('503') ? clean : `503${clean}`;
  return `https://wa.me/${num}`;
}

function ContactCard({ u }) {
  const initials = u.name.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase();
  const waLink = whatsappLink(u.phone);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 hover:shadow-md transition-shadow flex flex-col gap-3">
      {/* Avatar + nombre */}
      <div className="flex items-center gap-3">
        {u.photo_path ? (
          <img src={`${BASE_URL}/archivos/${u.photo_path}`} alt={u.name}
            className="w-12 h-12 rounded-full object-cover border-2 border-slate-100 flex-shrink-0"/>
        ) : (
          <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0 font-black text-primary-700">
            {initials}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-800 truncate">{u.name}</p>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ROLE_COLOR[u.role] || 'bg-slate-100 text-slate-600'}`}>
            {ROLE_LABEL[u.role] || u.role}
          </span>
        </div>
      </div>

      {/* Info de contacto */}
      <div className="space-y-1.5 text-sm">
        {u.phone && (
          <div className="flex items-center gap-2 text-slate-600">
            <Phone size={14} className="text-slate-400 flex-shrink-0"/>
            <a href={`tel:${u.phone}`} className="hover:text-primary-600 transition">{u.phone}</a>
          </div>
        )}
        {u.email && (
          <div className="flex items-center gap-2 text-slate-600">
            <Mail size={14} className="text-slate-400 flex-shrink-0"/>
            <a href={`mailto:${u.email}`} className="hover:text-primary-600 transition truncate">{u.email}</a>
          </div>
        )}
        {u.dui && (
          <div className="flex items-center gap-2 text-slate-500 text-xs">
            <User size={13} className="text-slate-400 flex-shrink-0"/>
            <span>DUI: {u.dui}</span>
          </div>
        )}
      </div>

      {/* Botón WhatsApp */}
      {waLink && (
        <a href={waLink} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 px-3 py-2 bg-green-50 hover:bg-green-100 text-green-700 font-semibold text-xs rounded-xl border border-green-200 transition">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
            <path d="M12 0C5.373 0 0 5.373 0 12c0 2.126.556 4.12 1.527 5.847L0 24l6.335-1.654A11.955 11.955 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818c-1.97 0-3.81-.539-5.386-1.473l-.387-.23-3.762.984.999-3.676-.25-.397A9.81 9.81 0 012.182 12c0-5.421 4.397-9.818 9.818-9.818 5.421 0 9.818 4.397 9.818 9.818 0 5.422-4.397 9.818-9.818 9.818z"/>
          </svg>
          Enviar WhatsApp
        </a>
      )}
    </div>
  );
}

export default function Contactos() {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('');

  useEffect(() => {
    api.get('/users').then(data => {
      setUsuarios(data.filter(u => u.status === 'activo'));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const filtrados = usuarios.filter(u => {
    const matchRol = !filtroRol || u.role === filtroRol;
    const q = busqueda.toLowerCase();
    const matchBusq = !q ||
      u.name.toLowerCase().includes(q) ||
      (u.phone || '').includes(q) ||
      (u.email || '').toLowerCase().includes(q);
    return matchRol && matchBusq;
  });

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Users className="h-6 w-6 text-primary-600"/> Contactos
        </h1>
        <p className="text-slate-500 text-sm">Directorio del personal CDI ES-0030</p>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"/>
          <input
            value={busqueda} onChange={e => setBusqueda(e.target.value)}
            className="input pl-9" placeholder="Buscar por nombre, teléfono o email..."/>
        </div>
        <select value={filtroRol} onChange={e => setFiltroRol(e.target.value)} className="input w-auto">
          <option value="">Todos los roles</option>
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {/* Contador */}
      <p className="text-xs text-slate-400">{filtrados.length} contacto(s)</p>

      {/* Grid */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 border-4 border-primary-300 border-t-primary-600 rounded-full animate-spin"/>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          <Users className="h-12 w-12 mx-auto mb-3 opacity-30"/>
          <p>No se encontraron contactos.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtrados.map(u => <ContactCard key={u.id} u={u}/>)}
        </div>
      )}
    </div>
  );
}
