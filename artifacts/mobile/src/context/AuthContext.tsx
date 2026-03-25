import React, { createContext, useContext, useState, useCallback } from "react";
import { PHONE_KEY } from "@/lib/utils";

interface AuthContextType {
  phone: string | null;
  login: (phone: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [phone, setPhone] = useState<string | null>(() => {
    return localStorage.getItem(PHONE_KEY);
  });

  const login = useCallback((phoneNumber: string) => {
    localStorage.setItem(PHONE_KEY, phoneNumber);
    setPhone(phoneNumber);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(PHONE_KEY);
    setPhone(null);
  }, []);

  return (
    <AuthContext.Provider value={{ phone, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
