import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import MiPerfil from './MiPerfil';

export default function PerfilEmpleado() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="space-y-4 max-w-4xl">
      <button
        onClick={() => navigate('/usuarios')}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-primary-700 font-semibold transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a Usuarios
      </button>
      <MiPerfil userId={parseInt(id)} />
    </div>
  );
}
