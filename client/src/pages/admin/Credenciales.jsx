import { useState, useEffect, useRef } from 'react';
import { api } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import toast from 'react-hot-toast';
import { KeyRound, Eye, EyeOff, ShieldAlert, Lock, RefreshCw, Copy, Printer } from 'lucide-react';

const MASTER_KEY = 'D1osmeama';

const ROL_LABEL = {
  superadmin:    { label: 'Administrador',  color: 'bg-purple-100 text-purple-700'  },
  directora:     { label: 'Directora',      color: 'bg-blue-100 text-blue-700'      },
  patrocinio:    { label: 'Patrocinio',     color: 'bg-cyan-100 text-cyan-700'      },
  tutor:         { label: 'Tutor/a',        color: 'bg-green-100 text-green-700'    },
  cocinera:      { label: 'Cocina',         color: 'bg-orange-100 text-orange-700'  },
  psicologa:     { label: 'Psicóloga',      color: 'bg-pink-100 text-pink-700'      },
  nutricionista: { label: 'Nutricionista',  color: 'bg-teal-100 text-teal-700'      },
  doctora:       { label: 'Doctora',        color: 'bg-red-100 text-red-700'        },
  laboratorista: { label: 'Laboratorista',  color: 'bg-yellow-100 text-yellow-700'  },
};

const MODULOS_POR_ROL = {
  superadmin:    ['Inicio','Archivero','Asistencia','Beneficios','Fotografías','Cumpleaños','Planificación','Currículas','Salud','Agenda','Clases Virtuales','Intervenciones Prof.','Limpieza','Tarjetas de Regalo','Tickets','Contactos','Directora','Usuarios','Credenciales','Patrocinio','Cocina'],
  directora:     ['Inicio','Archivero','Asistencia','Beneficios','Fotografías','Cumpleaños','Planificación','Currículas','Salud','Agenda','Clases Virtuales','Intervenciones Prof.','Limpieza','Tarjetas de Regalo','Tickets','Contactos','Directora'],
  patrocinio:    ['Inicio','Fotografías','Salud (lectura)','Agenda','Limpieza','Tarjetas de Regalo','Contactos','Directora','Patrocinio'],
  tutor:         ['Inicio','Archivero','Asistencia','Beneficios','Fotografías','Cumpleaños','Planificación','Currículas (grupo propio)','Salud','Agenda','Clases Virtuales (si habilitado)','Limpieza','Tarjetas de Regalo','Tickets','Contactos'],
  cocinera:      ['Inicio','Limpieza','Contactos','Cocina'],
  psicologa:     ['Inicio','Currículas','Salud','Intervenciones Prof.','Contactos'],
  nutricionista: ['Inicio','Currículas','Salud','Intervenciones Prof.','Contactos'],
  doctora:       ['Inicio','Salud','Contactos'],
  laboratorista: ['Inicio','Salud','Contactos'],
};

export default function Credenciales() {
  const { user } = useAuth();

  // Gate de llave maestra
  const [unlocked, setUnlocked]       = useState(false);
  const [masterInput, setMasterInput] = useState('');
  const [masterError, setMasterError] = useState('');
  const [showMaster, setShowMaster]   = useState(false);
  const masterRef                     = useRef(null);

  // Datos
  const [usuarios, setUsuarios]       = useState([]);
  const [loading, setLoading]         = useState(false);

  // Mostrar/ocultar contraseñas individuales
  const [visibles, setVisibles]       = useState({});

  // Reset password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPass, setNewPass]         = useState('');
  const [resetting, setResetting]     = useState(false);

  useEffect(() => {
    if (unlocked) loadUsuarios();
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked) setTimeout(() => masterRef.current?.focus(), 100);
  }, [unlocked]);

  const handleUnlock = (e) => {
    e.preventDefault();
    if (masterInput === MASTER_KEY) {
      setUnlocked(true);
      setMasterError('');
    } else {
      setMasterError('Llave incorrecta. Acceso denegado.');
      setMasterInput('');
      masterRef.current?.focus();
    }
  };

  const loadUsuarios = async () => {
    setLoading(true);
    try {
      const data = await api.get('/credenciales');
      setUsuarios(data);
    } catch {
      toast.error('Error al cargar credenciales.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVisible = (id) => {
    setVisibles(v => ({ ...v, [id]: !v[id] }));
  };

  const copiar = (texto, label) => {
    navigator.clipboard.writeText(texto).then(
      () => toast.success(`${label} copiado`),
      () => toast.error('No se pudo copiar')
    );
  };

  const handleReset = async () => {
    if (!newPass || newPass.length < 4) { toast.error('Mínimo 4 caracteres.'); return; }
    setResetting(true);
    try {
      await api.put(`/users/${resetTarget.id}/reset-password`, { new_password: newPass });
      toast.success(`Contraseña de ${resetTarget.name} actualizada.`);
      setResetTarget(null);
      setNewPass('');
      loadUsuarios();
    } catch (err) {
      toast.error(err?.message || 'Error al actualizar.');
    } finally {
      setResetting(false);
    }
  };

  const imprimir = () => {
    const rows = usuarios.map(u => {
      const rol = ROL_LABEL[u.role] || { label: u.role };
      const mods = (MODULOS_POR_ROL[u.role] || []).join(', ');
      return `<tr>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0">${u.name}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace">${u.username}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-family:monospace">${u.password_plain || '(no registrada)'}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0">${rol.label}</td>
        <td style="padding:7px 10px;border-bottom:1px solid #e2e8f0;font-size:11px;color:#475569">${mods}</td>
      </tr>`;
    }).join('');
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Credenciales CDI — CONFIDENCIAL</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; font-size: 13px; }
        h2 { color: #1e3a5f; margin-bottom: 4px; }
        .sub { color: #64748b; font-size: 11px; margin-bottom: 16px; }
        .warn { background: #fef3c7; border: 1px solid #f59e0b; border-radius: 6px; padding: 8px 12px; margin-bottom: 16px; font-size: 12px; color: #92400e; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #1e3a5f; color: white; padding: 8px 10px; text-align: left; font-size: 12px; }
        tr:nth-child(even) { background: #f8fafc; }
        @media print { button { display: none; } }
      </style>
    </head><body>
      <h2>🔐 CDI "Sueño de Amor" — Credenciales de Acceso</h2>
      <div class="sub">Generado: ${new Date().toLocaleString('es-SV')} · Por: ${user?.name}</div>
      <div class="warn">⚠️ DOCUMENTO CONFIDENCIAL — No compartir con personas no autorizadas</div>
      <button onclick="window.print()" style="margin-bottom:12px;padding:6px 14px;background:#1e3a5f;color:white;border:none;border-radius:6px;cursor:pointer">🖨️ Imprimir</button>
      <table>
        <thead><tr><th>Nombre</th><th>Usuario</th><th>Contraseña</th><th>Rol</th><th>Módulos accesibles</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 400);
  };

  // ── GATE: llave maestra ────────────────────────────────────────────────────
  if (!unlocked) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="card p-8 max-w-sm w-full text-center shadow-lg">
          <div className="h-16 w-16 rounded-full bg-primary-100 flex items-center justify-center mx-auto mb-4">
            <Lock className="h-8 w-8 text-primary-600" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-800 mb-1">Módulo Protegido</h2>
          <p className="text-slate-500 text-sm mb-6">
            Este módulo requiere la <strong>llave maestra</strong> para acceder a las credenciales del sistema.
          </p>
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                ref={masterRef}
                type={showMaster ? 'text' : 'password'}
                value={masterInput}
                onChange={e => { setMasterInput(e.target.value); setMasterError(''); }}
                placeholder="Ingresa la llave maestra…"
                className={`input pl-9 pr-9 w-full text-center tracking-widest ${masterError ? 'border-red-400 focus:ring-red-400' : ''}`}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowMaster(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showMaster ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {masterError && (
              <div className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <ShieldAlert className="h-4 w-4 flex-shrink-0" />
                {masterError}
              </div>
            )}
            <button type="submit" className="btn-primary w-full flex items-center justify-center gap-2">
              <KeyRound className="h-4 w-4" /> Desbloquear
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── CONTENIDO: credenciales ────────────────────────────────────────────────
  return (
    <div className="space-y-5 max-w-5xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-primary-600" /> Credenciales de Acceso
          </h1>
          <p className="text-slate-500 text-sm">{usuarios.length} usuarios en el sistema</p>
        </div>
        <div className="flex gap-2">
          <button onClick={loadUsuarios} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw className="h-4 w-4" /> Actualizar
          </button>
          <button onClick={imprimir} className="btn-secondary flex items-center gap-2 text-sm">
            <Printer className="h-4 w-4" /> Imprimir
          </button>
          <button onClick={() => setUnlocked(false)} className="btn-secondary text-sm text-slate-500">
            <Lock className="h-4 w-4 inline mr-1" /> Bloquear
          </button>
        </div>
      </div>

      {/* Aviso confidencial */}
      <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex items-center gap-3 text-sm text-amber-800">
        <ShieldAlert className="h-5 w-5 flex-shrink-0 text-amber-500" />
        <span><strong>Documento confidencial.</strong> No compartas esta pantalla ni la lista impresa con personal no autorizado.</span>
      </div>

      {loading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-primary-700 text-white">
                <th className="text-left px-4 py-3 font-semibold">Nombre</th>
                <th className="text-left px-4 py-3 font-semibold">Usuario</th>
                <th className="text-left px-4 py-3 font-semibold">Contraseña</th>
                <th className="text-left px-4 py-3 font-semibold">Rol</th>
                <th className="text-left px-4 py-3 font-semibold">Módulos accesibles</th>
                <th className="px-4 py-3 text-center font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuarios.map(u => {
                const rolInfo = ROL_LABEL[u.role] || { label: u.role, color: 'bg-slate-100 text-slate-600' };
                const visible = visibles[u.id];
                const pass = u.password_plain || '(no registrada)';
                const mods = MODULOS_POR_ROL[u.role] || [];
                return (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-accent-100 text-accent-700 font-bold text-xs flex items-center justify-center flex-shrink-0 uppercase overflow-hidden">
                          {u.photo_path
                            ? <img src={u.photo_path} alt={u.name} className="h-full w-full object-cover" />
                            : u.name?.[0]}
                        </div>
                        <span className="font-medium text-slate-800">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <code className="bg-slate-100 px-2 py-0.5 rounded text-xs font-mono text-slate-700">{u.username}</code>
                        <button
                          onClick={() => copiar(u.username, 'Usuario')}
                          title="Copiar usuario"
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <code className={`px-2 py-0.5 rounded text-xs font-mono ${visible ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-300'}`}>
                          {visible ? pass : '••••••••'}
                        </code>
                        <button
                          onClick={() => toggleVisible(u.id)}
                          title={visible ? 'Ocultar' : 'Mostrar'}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        {visible && (
                          <button
                            onClick={() => copiar(pass, 'Contraseña')}
                            title="Copiar contraseña"
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${rolInfo.color}`}>
                        {rolInfo.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="flex flex-wrap gap-1">
                        {mods.map((m, i) => (
                          <span key={i} className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium whitespace-nowrap">
                            {m}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {u.id !== user?.id && (
                        <button
                          onClick={() => { setResetTarget(u); setNewPass(''); }}
                          className="btn-secondary text-xs py-1 px-3 flex items-center gap-1 mx-auto"
                          title="Cambiar contraseña"
                        >
                          <RefreshCw className="h-3 w-3" /> Cambiar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal reset password */}
      {resetTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <h3 className="font-extrabold text-slate-800 text-lg mb-1 flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-primary-600" /> Cambiar contraseña
            </h3>
            <p className="text-slate-500 text-sm mb-4">
              Usuario: <strong>{resetTarget.name}</strong> (<code>{resetTarget.username}</code>)
            </p>
            <div className="space-y-3">
              <div>
                <label className="label">Nueva contraseña</label>
                <input
                  type="text"
                  value={newPass}
                  onChange={e => setNewPass(e.target.value)}
                  placeholder="Mínimo 4 caracteres"
                  className="input w-full font-mono"
                  autoFocus
                  onKeyDown={e => e.key === 'Enter' && handleReset()}
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="btn-primary flex-1 flex items-center justify-center gap-2"
                >
                  {resetting
                    ? <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <RefreshCw className="h-4 w-4" />}
                  Guardar
                </button>
                <button
                  onClick={() => { setResetTarget(null); setNewPass(''); }}
                  className="btn-secondary flex-1"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
