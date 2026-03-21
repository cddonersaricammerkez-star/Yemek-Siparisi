import { useState } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";

import Dashboard from "@/pages/dashboard";
import Orders from "@/pages/orders";
import Accounting from "@/pages/accounting";
import CourierStats from "@/pages/courier-stats";
import Menu from "@/pages/menu";
import Couriers from "@/pages/couriers";
import AdminUsers from "@/pages/admin-users";
import WorkingHours from "@/pages/working-hours";
import SocialMedia from "@/pages/social-media";
import CostTable from "@/pages/cost-table";
import Personnel from "@/pages/personnel";
import Banner from "@/pages/banner";
import Settings from "@/pages/settings";

const queryClient = new QueryClient();

const STORAGE_KEY = "cd_admin_user";

export type AdminUser = { id: number; username: string };

function Router({ user, onLogout }: { user: AdminUser; onLogout: () => void }) {
  return (
    <Layout user={user} onLogout={onLogout}>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/orders" component={Orders} />
        <Route path="/accounting" component={Accounting} />
        <Route path="/courier-stats" component={CourierStats} />
        <Route path="/menu" component={Menu} />
        <Route path="/couriers" component={Couriers} />
        <Route path="/admin-users">
          {() => <AdminUsers currentUserId={user.id} />}
        </Route>
        <Route path="/cost-table" component={CostTable} />
        <Route path="/personnel" component={Personnel} />
        <Route path="/working-hours" component={WorkingHours} />
        <Route path="/banner" component={Banner} />
        <Route path="/social-media" component={SocialMedia} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AppContent() {
  const [user, setUser] = useState<AdminUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const handleLogin = (u: AdminUser) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    setUser(u);
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  if (!user) return <Login onLogin={handleLogin} />;

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Router user={user} onLogout={handleLogout} />
    </WouterRouter>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AppContent />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
