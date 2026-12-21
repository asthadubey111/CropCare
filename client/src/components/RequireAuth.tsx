import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LeafIcon } from './ui/Icons';

function SplashScreen() {
  return (
    <div className="splash">
      <span className="splash-mark">
        <LeafIcon size={30} />
      </span>
      <p>Loading CropCare Insight…</p>
      <span className="spinner" aria-hidden="true" />
    </div>
  );
}

export function RequireAuth() {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) return <SplashScreen />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}
