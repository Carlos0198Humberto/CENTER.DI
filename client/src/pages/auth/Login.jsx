import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.username || !form.password) {
      toast.error('Ingresa tu usuario y contraseña.');
      return;
    }
    setLoading(true);
    try {
      await login(form.username, form.password);
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err.response?.data?.error || 'Error al iniciar sesión.';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 p-4">
      <div className="w-full max-w-sm">
        {/* Logo card */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-24 w-24 rounded-3xl bg-white shadow-xl mb-5 p-2">
            <img src="/logo-cdi.png" alt="CDI" className="h-full w-full object-contain" />
          </div>
          {/* Nombre tipográfico */}
          <div className="flex items-center justify-center gap-0 mb-1">
            <span className="text-4xl font-black tracking-[0.12em] text-white">CENTER</span>
            <span className="text-4xl font-black text-accent-400 mx-0.5">.</span>
            <span className="text-4xl font-black tracking-[0.12em] text-white">DI</span>
          </div>
          <p className="text-primary-300 text-xs tracking-widest uppercase font-semibold">
            Centro de Desarrollo Integral
          </p>
        </div>

        {/* Login form */}
        <div className="bg-white rounded-3xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-slate-700 mb-6 text-center">Bienvenido/a</h2>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Usuario</label>
              <input
                name="username"
                value={form.username}
                onChange={handle}
                placeholder="Escribe tu usuario"
                className="input"
                autoComplete="username"
                autoFocus
              />
            </div>
            <div>
              <label className="label">Contraseña</label>
              <div className="relative">
                <input
                  name="password"
                  type={showPwd ? 'text' : 'password'}
                  value={form.password}
                  onChange={handle}
                  placeholder="Escribe tu contraseña"
                  className="input pr-10"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full mt-2 flex items-center justify-center gap-2 py-3"
            >
              {loading ? (
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Ingresar
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-primary-400 text-xs mt-6">
          CENTER.DI · Centro de Desarrollo Integral · El Salvador
        </p>
      </div>
    </div>
  );
}
