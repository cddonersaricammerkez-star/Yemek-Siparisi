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
const THEME_KEY = "cd_courier_theme";
const SAVED_PHONE_KEY = "cd_courier_last_phone";

function AppContent() {
  const [courier, setCourier] = useState<CourierUser | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved !== null) return saved === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleDark = () => setDarkMode(prev => !prev);

  const login = (c: CourierUser) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    setCourier(c);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(SAVED_PHONE_KEY);
    setCourier(null);
  };

  if (!courier) return <Login onLogin={login} darkMode={darkMode} onToggleDark={toggleDark} />;
  return <Dashboard courier={courier} onLogout={logout} darkMode={darkMode} onToggleDark={toggleDark} />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
      <Toaster />
    </QueryClientProvider>
  );
}
