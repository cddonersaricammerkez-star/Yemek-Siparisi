import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { ShoppingCart, History, Star, LogOut, ChevronRight, Plus, Minus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { useCart, CartItem } from "@/context/CartContext";
import { API, RESTAURANT_ID, formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL;

interface MenuItem {
  id: number;
  name: string;
  description: string | null;
  price: string;
  category: string;
  imageUrl: string | null;
  isActive: boolean;
}

interface Restaurant {
  id: number;
  name: string;
  description: string | null;
  menuItems: MenuItem[];
}

export default function MenuPage() {
  const { phone, logout } = useAuth();
  const { items, addItem, removeItem, totalItems, totalPrice } = useCart();
  const [, navigate] = useLocation();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { data: restaurant, isLoading, error } = useQuery<Restaurant>({
    queryKey: ["restaurant", RESTAURANT_ID],
    queryFn: async () => {
      const res = await fetch(`${API}/restaurants/${RESTAURANT_ID}`);
      if (!res.ok) throw new Error("Menü yüklenemedi");
      return res.json();
    },
    staleTime: 60_000,
  });

  const activeItems = restaurant?.menuItems.filter((m) => m.isActive) ?? [];
  const categories = [...new Set(activeItems.map((m) => m.category))];
  const currentCategory = activeCategory || categories[0];

  function getQuantity(id: number) {
    return items.find((i) => i.id === id)?.quantity ?? 0;
  }

  function scrollToCategory(cat: string) {
    setActiveCategory(cat);
    categoryRefs.current[cat]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleAdd(item: MenuItem) {
    addItem({
      id: item.id,
      name: item.name,
      price: parseFloat(item.price),
      imageUrl: item.imageUrl,
      description: item.description,
    });
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-bounce">🥙</div>
          <p className="text-gray-500">Menü yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <p className="text-red-500 mb-4">Menü yüklenemedi</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 rounded-full text-white text-sm"
            style={{ background: "var(--primary)" }}
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* Header */}
      <div className="text-white px-4 pt-10 pb-16 relative" style={{ background: "var(--primary)" }}>
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-orange-100 text-sm">Hoş geldin 👋</p>
            <h1 className="text-xl font-bold">{restaurant?.name ?? "ÇD Döner"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(`${BASE}order-history`)}
              className="p-2 bg-white/20 rounded-full"
              title="Sipariş Geçmişi"
            >
              <History size={20} className="text-white" />
            </button>
            <button
              onClick={() => navigate(`${BASE}rate`)}
              className="p-2 bg-white/20 rounded-full"
              title="Değerlendir"
            >
              <Star size={20} className="text-white" />
            </button>
            <button
              onClick={logout}
              className="p-2 bg-white/20 rounded-full"
              title="Çıkış"
            >
              <LogOut size={18} className="text-white" />
            </button>
          </div>
        </div>
        {restaurant?.description && (
          <p className="text-orange-100 text-sm mt-1">{restaurant.description}</p>
        )}
      </div>

      {/* Category Tabs */}
      <div className="sticky top-0 z-20 bg-white shadow-sm -mt-8 mx-4 rounded-2xl overflow-hidden">
        <div className="flex overflow-x-auto scrollbar-hide">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => scrollToCategory(cat)}
              className={`flex-shrink-0 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                currentCategory === cat
                  ? "text-white"
                  : "text-gray-600 hover:text-orange-500"
              }`}
              style={currentCategory === cat ? { background: "var(--primary)" } : {}}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Items */}
      <div className="flex-1 px-4 pb-32 pt-4 space-y-8">
        {categories.map((cat) => {
          const catItems = activeItems.filter((m) => m.category === cat);
          return (
            <div key={cat} ref={(el) => { categoryRefs.current[cat] = el; }}>
              <h2 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
                <span className="w-1 h-5 rounded-full inline-block" style={{ background: "var(--primary)" }} />
                {cat}
              </h2>
              <div className="space-y-3">
                {catItems.map((item) => {
                  const qty = getQuantity(item.id);
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl p-4 shadow-sm flex gap-3"
                    >
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-20 h-20 rounded-xl object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                          <span className="text-3xl">🥙</span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-800 text-sm leading-tight">{item.name}</h3>
                        {item.description && (
                          <p className="text-gray-400 text-xs mt-0.5 line-clamp-2">{item.description}</p>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <span className="font-bold text-base" style={{ color: "var(--primary)" }}>
                            {formatCurrency(parseFloat(item.price))}
                          </span>
                          {qty === 0 ? (
                            <button
                              onClick={() => handleAdd(item)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-white text-sm font-medium transition-transform active:scale-95"
                              style={{ background: "var(--primary)" }}
                            >
                              <Plus size={14} />
                              Ekle
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => removeItem(item.id)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                                style={{ background: "var(--primary)" }}
                              >
                                <Minus size={14} />
                              </button>
                              <span className="font-bold text-gray-800 w-5 text-center">{qty}</span>
                              <button
                                onClick={() => handleAdd(item)}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white"
                                style={{ background: "var(--primary)" }}
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] px-4 pb-4 z-30">
          <button
            onClick={() => navigate(`${BASE}cart`)}
            className="w-full py-4 rounded-2xl text-white shadow-lg flex items-center justify-between px-5 transition-transform active:scale-[0.98]"
            style={{ background: "var(--primary)" }}
          >
            <div className="bg-white/20 rounded-full w-8 h-8 flex items-center justify-center">
              <span className="text-sm font-bold">{totalItems}</span>
            </div>
            <div className="flex items-center gap-2">
              <ShoppingCart size={18} />
              <span className="font-bold">Sepete Git</span>
            </div>
            <span className="font-bold">{formatCurrency(totalPrice)}</span>
          </button>
        </div>
      )}
    </div>
  );
}
