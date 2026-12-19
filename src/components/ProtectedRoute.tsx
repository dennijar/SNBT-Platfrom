import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Alert, Button, LoadingPage } from './Ui';
import { safeInternalPath } from '../lib/utils';

export function ProtectedRoute() {
  const { user, loading, error, reload } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingPage label="Memeriksa sesi..." />;
  if (error) {
    return (
      <main className="mx-auto max-w-lg p-8">
        <Alert tone="error">{error}</Alert>
        <Button className="mt-4" onClick={() => void reload()}>Coba Lagi</Button>
      </main>
    );
  }
  if (!user) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <LoadingPage label="Memeriksa sesi..." />;
  if (user) {
    const state = location.state as { from?: unknown } | null;
    return <Navigate to={safeInternalPath(state?.from)} replace />;
  }
  return <Outlet />;
}
