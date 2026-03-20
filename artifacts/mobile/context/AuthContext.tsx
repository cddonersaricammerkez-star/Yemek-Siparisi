import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useState, useEffect } from "react";

type AuthContextType = {
  phoneNumber: string | null;
  isLoggedIn: boolean;
  login: (phone: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

const PHONE_KEY = "@yemek_phone";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(PHONE_KEY).then((val) => {
      if (val) setPhoneNumber(val);
    });
  }, []);

  const login = async (phone: string) => {
    await AsyncStorage.setItem(PHONE_KEY, phone);
    setPhoneNumber(phone);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(PHONE_KEY);
    setPhoneNumber(null);
  };

  return (
    <AuthContext.Provider value={{ phoneNumber, isLoggedIn: !!phoneNumber, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
