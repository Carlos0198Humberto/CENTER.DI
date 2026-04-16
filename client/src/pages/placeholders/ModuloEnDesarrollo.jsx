import { Wrench } from 'lucide-react';

export default function ModuloEnDesarrollo({ nombre }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="h-24 w-24 rounded-3xl bg-primary-50 flex items-center justify-center mb-6">
        <Wrench className="h-12 w-12 text-primary-300" />
      </div>
      <h2 className="text-2xl font-extrabold text-slate-700 mb-2">
        Módulo en desarrollo
      </h2>
      <p className="text-slate-400 text-lg font-semibold mb-1">{nombre}</p>
      <p className="text-slate-400 text-sm max-w-sm">
        Este módulo estará disponible en una próxima versión de CENTER.DI. ¡Gracias por tu paciencia!
      </p>
      <div className="mt-8 bg-accent-50 border border-accent-200 rounded-2xl px-6 py-4">
        <p className="text-accent-700 text-sm font-semibold">🚀 Próximamente</p>
      </div>
    </div>
  );
}
