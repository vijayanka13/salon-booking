import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute, { GuestRoute } from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Services from './pages/Services';
import Book from './pages/Book';
import MyAppointments from './pages/MyAppointments';
import NotFound from './pages/NotFound';
import AdminAppointments from './pages/admin/AdminAppointments';
import AdminServices from './pages/admin/AdminServices';
import AdminAvailability from './pages/admin/AdminAvailability';

function Home() {
  const { user, initialising } = useAuth();
  if (initialising) return null;
  return <Navigate to={user?.role === 'admin' ? '/admin/appointments' : '/services'} replace />;
}

export default function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/services" element={<Services />} />

          <Route element={<GuestRoute />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          <Route element={<ProtectedRoute roles={['user']} />}>
            <Route path="/book" element={<Book />} />
            <Route path="/my-appointments" element={<MyAppointments />} />
          </Route>

          <Route path="/admin" element={<ProtectedRoute roles={['admin']} />}>
            <Route index element={<Navigate to="appointments" replace />} />
            <Route path="appointments" element={<AdminAppointments />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="availability" element={<AdminAvailability />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
}
