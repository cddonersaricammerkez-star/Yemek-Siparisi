import { useState } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/layout";
import { RestaurantProvider, useRestaurant } from "@/context/RestaurantContext";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";

import Dashboard from "@/pages/dashboard";
import Orders from "@/pages/orders";
import Accounting from "@/pages/accounting";
import CourierStats from "@/pages/courier-stats";
import CourierKm from "@/pages/courier-km";
import ManualTask from "@/pages/manual-task";
import Menu from "@/pages/menu";
import Couriers from "@/pages/couriers";
import WorkingHours from "@/pages/working-hours";
import SocialMedia from "@/pages/social-media";
import CostTable from "@/pages/cost-table";
import Personnel from "@/pages/personnel";
import Settings from "@/pages/settings";
import Messages from "@/pages/messages";
import Salon from "@/pages/salon";
import Paket from "@/pages/paket";
import AddressBook from "@/pages/address-book";
import RestaurantsPage from "@/pages/restaurants";
import CourierMap from "@/pages/courier-map";
import QrMenuPage from "@/pages/qr-menu";
import CampaignsPage from "@/pages/campaigns";
import Kasa from "@/pages/kasa";

const queryClient = new QueryClient();

const STORAGE_KEY = "cd_admin_user";

export type AdminUser = { id: number; username: string; restaurantId: number | null };

function Router({ user, onLogout }: { user: AdminUser; onLogout: () => void }) {
  return (
    <Layout user={user} onLogout={onLogout}>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/orders" component={Orders} />
        <Route path="/accounting" component={Accounting} />
        <Route path="/courier-stats" component={CourierStats} />
        <Route path="/courier-km" component={CourierKm} />
        <Route path="/manual-task" component={ManualTask} />
        <Route path="/courier-map" component={CourierMap} />
        <Route path="/menu" component={Menu} />
        <Route path="/couriers" component={Couriers} />
        <Route path="/cost-table" component={CostTable} />
        <Route path="/personnel" component={Personnel} />
        <Route path="/working-hours" component={WorkingHours} />
        <Route path="/social-media" component={SocialMedia} />
        <Route path="/salon" component={Salon} />
        <Route path="/paket" component={Paket} />
        <Route path="/address-book" component={AddressBook} />
        <Route path="/messages" component={Messages} />
        <Route path="/restaurants" component={RestaurantsPage} />
        <Route path="/qr-menu" component={QrMenuPage} />
        <Route path="/campaigns" component={CampaignsPage} />
        <Route path="/kasa" component={Kasa} />
        <Route path="/settings">
          {() => <Settings currentUserId={user.id} currentUser={user} />}
        </Route>
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AppContent() {
  const { setRestaurantId } = useRestaurant();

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
    if (u.restaurantId != null) {
      setRestaurantId(u.restaurantId);
    }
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
        <RestaurantProvider>
          <AppContent />
          <Toaster />
        </RestaurantProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
