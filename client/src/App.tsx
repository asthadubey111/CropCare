import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { RequireAuth } from './components/RequireAuth';
import { AboutPage } from './pages/AboutPage';
import { CropDetailPage } from './pages/CropDetailPage';
import { DashboardPage } from './pages/DashboardPage';
import { FarmDetailPage } from './pages/FarmDetailPage';
import { FarmsPage } from './pages/FarmsPage';
import { LoginPage } from './pages/LoginPage';
import { NewObservationPage } from './pages/NewObservationPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ObservationDetailPage } from './pages/ObservationDetailPage';
import { RegisterPage } from './pages/RegisterPage';
import { TrendsPage } from './pages/TrendsPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/farms" element={<FarmsPage />} />
          <Route path="/farms/:farmId" element={<FarmDetailPage />} />
          <Route path="/crops/:cropId" element={<CropDetailPage />} />
          <Route path="/crops/:cropId/trends" element={<TrendsPage />} />
          <Route path="/crops/:cropId/observations/new" element={<NewObservationPage />} />
          <Route path="/observations/new" element={<NewObservationPage />} />
          <Route path="/observations/:observationId" element={<ObservationDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
