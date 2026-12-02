import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { DataProvider } from './contexts/DataContext';
import { NotifyProvider } from './contexts/NotifyContext';
import { SessionProvider, useSession } from './contexts/SessionContext';
import { CheckInPage } from './pages/CheckInPage';
import { DashboardPage } from './pages/DashboardPage';
import { FinancesPage } from './pages/FinancesPage';
import { GuestsPage } from './pages/GuestsPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { TablesPage } from './pages/TablesPage';
import { RequirePermission } from './rbac/RequirePermission';
import { AppThemeProvider } from './theme/ColorModeContext';

export function App() {
  return (
    <AppThemeProvider>
      <NotifyProvider>
        <SessionProvider>
          <DataProvider>
            <BrowserRouter>
              <SignedInRoutes />
            </BrowserRouter>
          </DataProvider>
        </SessionProvider>
      </NotifyProvider>
    </AppThemeProvider>
  );
}

/** Everything sits behind the login screen; the URL is kept so a deep link opens after sign-in. */
function SignedInRoutes() {
  const { signedIn } = useSession();
  if (!signedIn) return <LoginPage />;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="dashboard" element={<Navigate to="/" replace />} />
        <Route
          path="guests"
          element={
            <RequirePermission permission="guest:list">
              <GuestsPage />
            </RequirePermission>
          }
        />
        <Route
          path="checkin"
          element={
            <RequirePermission permission="guest:checkin">
              <CheckInPage />
            </RequirePermission>
          }
        />
        <Route path="tables" element={<TablesPage />} />
        <Route
          path="finances"
          element={
            <RequirePermission permission="finance:view">
              <FinancesPage />
            </RequirePermission>
          }
        />
        <Route
          path="settings"
          element={
            <RequirePermission permission="guest:list">
              <SettingsPage />
            </RequirePermission>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
