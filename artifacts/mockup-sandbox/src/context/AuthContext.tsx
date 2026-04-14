import { createContext, useContext, useState, ReactNode } from "react";

interface AuthContextValue {
  phone: string;
  setPhone: (phone: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = "cd_customer_phone";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [phone, setPhoneState] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  });

  const setPhone = (p: string) => {
    localStorage.setItem(STORAGE_KEY, p);
    setPhoneState(p);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setPhoneState("");
  };

  return (
    <AuthContext.Provider value={{ phone, setPhone, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
