import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
const RESTAURANT_ID = 3;
const CACHE_KEY = "cd_brand_config_v1";

export interface BrandConfig {
  brandColor: string;
  logoUrl: string | null;
  splashUrl: string | null;
  bannerUrl: string | null;
}

const DEFAULTS: BrandConfig = {
  brandColor: "#FF5722",
  logoUrl: null,
  splashUrl: null,
  bannerUrl: null,
};

const BrandConfigContext = createContext<BrandConfig>(DEFAULTS);

export function BrandConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<BrandConfig>(DEFAULTS);

  useEffect(() => {
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          setConfig({ ...DEFAULTS, ...parsed });
        }
      } catch {}

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `${API_BASE}/api/app-config?restaurantId=${RESTAURANT_ID}&scope=mobile`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (!res.ok) return;
        const data = await res.json();
        const merged: BrandConfig = { ...DEFAULTS };
        for (const row of data.configs ?? []) {
          if (row.configValue === null || row.configValue === "") continue;
          if (row.configKey === "brandColor") merged.brandColor = row.configValue;
          if (row.configKey === "logoUrl") merged.logoUrl = row.configValue;
          if (row.configKey === "splashUrl") merged.splashUrl = row.configValue;
          if (row.configKey === "bannerUrl") merged.bannerUrl = row.configValue;
        }
        setConfig(merged);
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(merged));
      } catch {}
    })();
  }, []);

  return (
    <BrandConfigContext.Provider value={config}>
      {children}
    </BrandConfigContext.Provider>
  );
}

export function useBrandConfig(): BrandConfig {
  return useContext(BrandConfigContext);
}
