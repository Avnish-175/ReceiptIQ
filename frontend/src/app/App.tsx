import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './queryClient';
import { ProtectedRoute, PublicOnlyRoute } from './RouteGuards';
import { AppLayout } from '../components/layout/AppLayout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ReceiptsPage } from '../pages/ReceiptsPage';
import { PurchasesPage } from '../pages/PurchasesPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { IntelligencePage } from '../pages/IntelligencePage';
import { SearchPage } from '../pages/SearchPage';
import { WarrantiesPage } from '../pages/WarrantiesPage';
import { RemindersPage } from '../pages/RemindersPage';
import { SettingsPage } from '../pages/SettingsPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/receipts" element={<ReceiptsPage />} />
              <Route path="/purchases" element={<PurchasesPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/intelligence" element={<IntelligencePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/warranties" element={<WarrantiesPage />} />
              <Route path="/reminders" element={<RemindersPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
