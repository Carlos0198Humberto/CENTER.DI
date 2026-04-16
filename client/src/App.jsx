import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';
import Login from './pages/auth/Login';
import Dashboard from './pages/dashboard/Dashboard';
import Archivero from './pages/archivero/Archivero';
import BeneficiarioCarpeta from './pages/archivero/BeneficiarioCarpeta';
import TicketsLista from './pages/tickets/TicketsLista';
import TicketForm from './pages/tickets/TicketForm';
import PermisoForm from './pages/tickets/PermisoForm';
import Agenda from './pages/agenda/Agenda';
import Contactos from './pages/contactos/Contactos';
import ClasesVirtuales from './pages/clases/ClasesVirtuales';
import Usuarios from './pages/admin/Usuarios';
import MiPerfil from './pages/admin/MiPerfil';
import PerfilEmpleado from './pages/admin/PerfilEmpleado';
import Asistencia from './pages/asistencia/Asistencia';
import Fotografias from './pages/fotografias/Fotografias';
import BeneficiosGlobal from './pages/beneficios/BeneficiosGlobal';
import Cumpleanos from './pages/cumpleanos/Cumpleanos';
import Planificacion from './pages/planificacion/Planificacion';
import Recibos from './pages/recibos/Recibos';
import Directora from './pages/directora/Directora';
import IntervencionesProfesionales from './pages/intervenciones/IntervencionesProfesionales';
import Limpieza from './pages/limpieza/Limpieza';
import TarjetasRegalo from './pages/tarjetas/TarjetasRegalo';
import Credenciales from './pages/admin/Credenciales';
import ModuloEnDesarrollo from './pages/placeholders/ModuloEnDesarrollo';
import Salud from './pages/salud/Salud';
import Curriculas from './pages/curriculas/Curriculas';
import Cocina from './pages/cocina/Cocina';
import Spinner from './components/ui/Spinner';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex h-screen items-center justify-center"><Spinner size="lg" /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-primary-700">
        <div className="text-center text-white">
          <div className="h-20 w-20 rounded-3xl bg-white mx-auto mb-4 p-2 shadow-lg flex items-center justify-center">
            <img src="/logo-cdi.png" alt="Logo CDI" className="h-full w-full object-contain" />
          </div>
          <div className="text-2xl font-extrabold mb-3">CENTER.DI</div>
          <Spinner size="md" color="white" />
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

      <Route path="/" element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }>
        <Route index element={<Dashboard />} />
        <Route path="archivero" element={<Archivero />} />
        <Route path="archivero/:id" element={<BeneficiarioCarpeta />} />
        <Route path="tickets" element={<TicketsLista />} />
        <Route path="tickets/nuevo" element={
          <ProtectedRoute roles={['tutor', 'superadmin']}>
            <TicketForm />
          </ProtectedRoute>
        } />
        <Route path="tickets/permiso" element={<PermisoForm />} />
        <Route path="perfil" element={<MiPerfil />} />
        <Route path="asistencia" element={<Asistencia />} />
        <Route path="fotografias" element={<Fotografias />} />
        <Route path="beneficios" element={<BeneficiosGlobal />} />
        <Route path="cumpleanos" element={<Cumpleanos />} />
        <Route path="planificacion" element={<Planificacion />} />
        <Route path="recibos" element={<Recibos />} />
        <Route path="usuarios" element={
          <ProtectedRoute roles={['superadmin']}>
            <Usuarios />
          </ProtectedRoute>
        } />
        <Route path="credenciales" element={
          <ProtectedRoute roles={['superadmin']}>
            <Credenciales />
          </ProtectedRoute>
        } />
        <Route path="usuarios/:id/perfil" element={
          <ProtectedRoute roles={['superadmin']}>
            <PerfilEmpleado />
          </ProtectedRoute>
        } />
        <Route path="directora" element={
          <ProtectedRoute roles={['superadmin','directora','patrocinio']}>
            <Directora />
          </ProtectedRoute>
        } />
        <Route path="agenda" element={<Agenda />} />
        <Route path="contactos" element={<Contactos />} />
        <Route path="clases" element={<ClasesVirtuales />} />
        <Route path="intervenciones" element={
          <ProtectedRoute roles={['superadmin','directora','psicologa','nutricionista']}>
            <IntervencionesProfesionales />
          </ProtectedRoute>
        } />
        <Route path="limpieza" element={<Limpieza />} />
        <Route path="tarjetas-regalo" element={
          <ProtectedRoute roles={['superadmin','directora','patrocinio','tutor']}>
            <TarjetasRegalo />
          </ProtectedRoute>
        } />
        <Route path="salud" element={
          <ProtectedRoute roles={['superadmin','directora','patrocinio','tutor','psicologa','nutricionista','doctora','laboratorista']}>
            <Salud />
          </ProtectedRoute>
        } />
        <Route path="curriculas" element={
          <ProtectedRoute roles={['superadmin','directora','tutor']}>
            <Curriculas />
          </ProtectedRoute>
        } />
        <Route path="patrocinio" element={<ModuloEnDesarrollo nombre="Patrocinio y Compras" />} />
        <Route path="cocina" element={
          <ProtectedRoute roles={['superadmin','directora','patrocinio','cocinera']}>
            <Cocina />
          </ProtectedRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
