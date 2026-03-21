import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useState, useEffect } from "react";

export type AddressKey = "home" | "work";

type Addresses = {
  home: string;
  work: string;
};

type AddressContextType = {
  addresses: Addresses;
  setAddress: (key: AddressKey, value: string) => Promise<void>;
  clearAddress: (key: AddressKey) => Promise<void>;
};

const AddressContext = createContext<AddressContextType | null>(null);

const STORAGE_KEY = "@cd_addresses";

const DEFAULT: Addresses = { home: "", work: "" };

export function AddressProvider({ children }: { children: React.ReactNode }) {
  const [addresses, setAddresses] = useState<Addresses>(DEFAULT);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((val) => {
      if (val) {
        try {
          setAddresses({ ...DEFAULT, ...JSON.parse(val) });
        } catch {}
      }
    });
  }, []);

  const persist = async (next: Addresses) => {
    setAddresses(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const setAddress = async (key: AddressKey, value: string) => {
    await persist({ ...addresses, [key]: value.trim() });
  };

  const clearAddress = async (key: AddressKey) => {
    await persist({ ...addresses, [key]: "" });
  };

  return (
    <AddressContext.Provider value={{ addresses, setAddress, clearAddress }}>
      {children}
    </AddressContext.Provider>
  );
}

export function useAddresses() {
  const ctx = useContext(AddressContext);
  if (!ctx) throw new Error("useAddresses must be used within AddressProvider");
  return ctx;
}
