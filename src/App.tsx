import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

import { logoutAdmin, restoreAdminSession } from '@/api/auth';
import { AppLoader } from '@/components/AppLoader';
import { ROUTES } from '@/constants/routes';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AdminSignInPage } from '@/pages/AdminSignInPage';

const ACCESS_TOKEN_KEY = 'kaaamnow_admin_access_token';

function AppRoutes() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    let active = true;
    let attempts = 0;
    const resume = () => {
      void restoreAdminSession().then(result => {
        if (!active) return;
        if (result === 'retry' && attempts < 2) {
          attempts += 1;
          window.setTimeout(resume, 2000);
          return;
        }
        setSignedIn(result === 'in');
      }).catch(() => {
        if (active) setSignedIn(false);
      });
    };
    resume();
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(() => {
    setSignedIn(true);
    navigate(ROUTES.dashboard, { replace: true });
  }, [navigate]);

  const signOut = useCallback(() => {
    setSignedIn(false);
    navigate(ROUTES.login, { replace: true });
    void logoutAdmin();
  }, [navigate]);

  if (signedIn === null) return <AppLoader />;

  return (
    <Routes>
      <Route
        path={ROUTES.login}
        element={signedIn
          ? <Navigate to={ROUTES.dashboard} replace />
          : <AdminSignInPage onSignedIn={signIn} />}
      />
      <Route
        path="*"
        element={signedIn
          ? <AdminLayout accessToken="" onSignOut={signOut} />
          : <Navigate to={ROUTES.login} replace state={{ from: location }} />}
      />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter basename="/admin">
      <AppRoutes />
    </BrowserRouter>
  );
}
