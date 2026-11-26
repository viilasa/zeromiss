import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { RequireAuth } from './components/app/Guards.tsx';
import './index.css';
import { AuthProvider } from './lib/auth.tsx';
import AppLayout from './pages/app/AppLayout.tsx';
import Leads from './pages/app/Leads.tsx';
import Overview from './pages/app/Overview.tsx';
import { AgentsPage, ListingsPage, SettingsPage, TestChatPage } from './pages/app/simple.tsx';
import AuthPage from './pages/auth/AuthPage.tsx';
import Landing from './pages/Landing.tsx';
import DataDeletion from './pages/legal/DataDeletion.tsx';
import Privacy from './pages/legal/Privacy.tsx';
import Terms from './pages/legal/Terms.tsx';
import NotFound from './pages/NotFound.tsx';
import Onboarding from './pages/onboarding/Onboarding.tsx';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/data-deletion" element={<DataDeletion />} />
            <Route
              path="/onboarding"
              element={
                <RequireAuth needs="onboarding">
                  <Onboarding />
                </RequireAuth>
              }
            />
            <Route
              path="/app"
              element={
                <RequireAuth needs="live">
                  <AppLayout />
                </RequireAuth>
              }
            >
              <Route index element={<Overview />} />
              <Route path="leads" element={<Leads />} />
              <Route path="leads/:id" element={<Leads />} />
              <Route path="test" element={<TestChatPage />} />
              <Route path="agents" element={<AgentsPage />} />
              <Route path="listings" element={<ListingsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
