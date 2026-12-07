import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate
} from 'react-router-dom';
import { ProtectedRoute, RoleRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { KanbanPage } from './pages/KanbanPage';
import { LeadsPage } from './pages/LeadsPage';
import { LoginPage } from './pages/LoginPage';
import { SectionPlaceholderPage } from './pages/SectionPlaceholderPage';
import { TeamPage } from './pages/TeamPage';
import type { NavigationSection } from './types/domain';

const SECTION_ROUTES: Record<NavigationSection, string> = {
  dashboard: '/dashboard',
  kanban: '/kanban',
  leads: '/leads',
  team: '/equipe'
};

const SECTION_TITLES: Record<
  NavigationSection,
  { title: string; subtitle: string }
> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Visão geral da operação comercial'
  },
  kanban: {
    title: 'Funil Kanban',
    subtitle: 'Acompanhamento visual das etapas do funil'
  },
  leads: {
    title: 'Leads',
    subtitle: 'Carteira e gestão de oportunidades'
  },
  team: {
    title: 'Equipe',
    subtitle: 'Administração de usuários vendedores'
  }
};

function resolveSectionFromPath(pathname: string): NavigationSection {
  if (pathname.startsWith('/kanban')) {
    return 'kanban';
  }
  if (pathname.startsWith('/leads')) {
    return 'leads';
  }
  if (pathname.startsWith('/equipe')) {
    return 'team';
  }
  return 'dashboard';
}

function AuthenticatedLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const activeSection = resolveSectionFromPath(location.pathname);
  const headerCopy = SECTION_TITLES[activeSection];

  function handleSelectSection(section: NavigationSection): void {
    navigate(SECTION_ROUTES[section]);
  }

  function handleLogout(): void {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <AppShell
      currentUser={user}
      activeSection={activeSection}
      onSelectSection={handleSelectSection}
      onLogout={handleLogout}
      title={headerCopy.title}
      subtitle={headerCopy.subtitle}
    >
      <Outlet />
    </AppShell>
  );
}

function RootRedirect() {
  const { isAuthenticated } = useAuth();
  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <ProtectedRoute>
                <AuthenticatedLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard"
              element={<SectionPlaceholderPage section="dashboard" />}
            />
            <Route
              path="/kanban"
              element={<KanbanPage />}
            />
            <Route
              path="/leads"
              element={<LeadsPage />}
            />
            <Route
              path="/equipe"
              element={
                <RoleRoute allowedRoles={['GESTOR']}>
                  <TeamPage />
                </RoleRoute>
              }
            />
          </Route>

          <Route path="/" element={<RootRedirect />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
