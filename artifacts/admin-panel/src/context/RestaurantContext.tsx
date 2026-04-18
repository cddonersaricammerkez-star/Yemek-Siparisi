import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type Restaurant = {
  id: number;
  uniqueCode?: string | null;
  name: string;
  description: string;
  category: string;
  phone1?: string | null;
  phone2?: string | null;
  authorizedName?: string | null;
  address?: string | null;
  isOpen?: boolean;
  createdAt?: string;
  imageUrl?: string | null;
};

type RestaurantContextType = {
  restaurantId: number;
  restaurant: Restaurant | null;
  restaurants: Restaurant[];
  setRestaurantId: (id: number) => void;
  loading: boolean;
  refresh: () => Promise<void>;
};

const RestaurantContext = createContext<RestaurantContextType>({
  restaurantId: 3,
  restaurant: null,
  restaurants: [],
  setRestaurantId: () => {},
  loading: true,
  refresh: async () => {},
});

const STORAGE_KEY = "cd_active_restaurant_id";

export function RestaurantProvider({ children }: { children: ReactNode }) {
  const [restaurantId, _setRestaurantId] = useState<number>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? parseInt(saved, 10) : NaN;
    return isNaN(parsed) ? 3 : parsed;
  });
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await fetch("/api/restaurants").then(r => r.json());
      if (Array.isArray(data)) {
        setRestaurants(data);
        // Eğer seçili restoran artık yoksa ilk restorana geç
        const exists = data.some((r: Restaurant) => r.id === restaurantId);
        if (!exists && data.length > 0) {
          const firstId = data[0].id;
          localStorage.setItem(STORAGE_KEY, String(firstId));
          _setRestaurantId(firstId);
        }
      }
    } catch {}
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    refresh();
  }, []);

  const setRestaurantId = (id: number) => {
    localStorage.setItem(STORAGE_KEY, String(id));
    _setRestaurantId(id);
  };

  const restaurant = restaurants.find(r => r.id === restaurantId) ?? null;

  return (
    <RestaurantContext.Provider value={{ restaurantId, restaurant, restaurants, setRestaurantId, loading, refresh }}>
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurant() {
  return useContext(RestaurantContext);
}
