import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import SettingsPage from "@/pages/settings";
import ReportsPage from "@/pages/reports";
import BackupPage from "@/pages/backup";
import AnnouncementsPage from "@/pages/announcements";
import LivePage from "@/pages/live";
import DataViewerPage from "@/pages/data-viewer";

const AUTH_KEY = "administrator_panel_auth";
const USERNAME = "muratsen";
const PASSWORD = "15406978Ms";

export function isAuthenticated(): boolean {
  return localStorage.getItem(AUTH_KEY) === "1";
}

export function login(u: string, p: string): boolean {
  if (u === USERNAME && p === PASSWORD) {
    localStorage.setItem(AUTH_KEY, "1");
    return true;
  }
  return false;
}

export function logout(): void {
  localStorage.removeItem(AUTH_KEY);
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const [, navigate] = useLocation();
  if (!isAuthenticated()) {
    navigate("/login");
    return null;
  }
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/settings" component={() => <ProtectedRoute component={SettingsPage} />} />
      <Route path="/reports" component={() => <ProtectedRoute component={ReportsPage} />} />
      <Route path="/backup" component={() => <ProtectedRoute component={BackupPage} />} />
      <Route path="/announcements" component={() => <ProtectedRoute component={AnnouncementsPage} />} />
      <Route path="/live" component={() => <ProtectedRoute component={LivePage} />} />
      <Route path="/data-viewer" component={() => <ProtectedRoute component={DataViewerPage} />} />
      <Route path="/" component={() => <ProtectedRoute component={DashboardPage} />} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Router />
      <Toaster />
    </WouterRouter>
  );
}

export default App;
