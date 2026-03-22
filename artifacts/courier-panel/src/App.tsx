import { useState, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import { Toaster } from "@/components/ui/toaster";

const queryClient = new QueryClient();

export type CourierUser = {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  isActive: boolean;
};

const STORAGE_KEY = "cd_courier_user";

function AppContent() {
  const [courier, setCourier] = useState<CourierUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const login = (c: CourierUser) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    setCourier(c);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setCourier(null);
  };

  if (!courier) return <Login onLogin={login} />;
  return <Dashboard courier={courier} onLogout={logout} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster />
    </QueryClientProvider>
  );
}
