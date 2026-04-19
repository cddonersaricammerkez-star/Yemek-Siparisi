import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { ShoppingCart, History, LogOut, ChevronRight, Plus, Minus, Star, Clock, MapPin } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const RESTAURANT_ID = 3;

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  discountPrice: number | null;
  campaignLabel: string | null;
  category: string;
  available: boolean;
}

interface Restaurant {
  id: number;
  name: string;
  rating: number;
  deliveryTime: number;
  minOrderAmount: number;
  busy: boolean;
}

function formatPrice(p: number) {
  return p.toFixed(0) + " ₺";
}

export default function Menu() {
  const [, navigate] = useLocation();
  const { phone, logout } = useAuth();
  const { items: cartItems, totalItems, totalPrice, addItem, updateQuantity } = useCart();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [marquee, setMarquee] = useState("");
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    Promise.all([
      fetch(`/api/restaurants/${RESTAURANT_ID}`).then(r => r.ok ? r.json() : null),
      fetch(`/api/marquee-text?restaurantId=${RESTAURANT_ID}`).then(r => r.ok ? r.json() : null),
    ]).then(([rest, marq]) => {
      if (rest) {
        setRestaurant({
          id: rest.id,
          name: rest.name,
          rating: parseFloat(rest.rating ?? "4.5"),
          deliveryTime: rest.deliveryTime ?? 30,
          minOrderAmount: parseFloat(rest.minimumOrderAmount ?? "0"),
          busy: rest.isBusy ?? false,
        });
        if (rest.menuItems) setMenuItems(rest.menuItems);
      }
      if (marq?.text) setMarquee(marq.text);
      setLoading(false);
    }).catch(() => setLoading(false));

    // Check for active order
    const stored = localStorage.getItem("cd_active_order");
    if (stored) {
      const { orderId, phone: op } = JSON.parse(stored);
      if (op === phone) {
        fetch(`/api/orders/${orderId}/courier-location`)
          .then(r => r.ok ? r.json() : null)
          .then(data => {
            if (data && !["delivered", "rejected", "cancelled"].includes(data.status)) {
              setActiveOrderId(orderId);
            } else {
              localStorage.removeItem("cd_active_order");
            }
          }).catch(() => {});
      }
    }
  }, [phone]);

  const categories = [...new Set(menuItems.map(i => i.category))];
  const firstCategory = categories[0] ?? "";
  useEffect(() => { if (firstCategory) setActiveCategory(firstCategory); }, [firstCategory]);

  const getQty = (id: number) => cartItems.find(i => i.menuItemId === id)?.quantity ?? 0;

  const handleAdd = (item: MenuItem) => {
    addItem({ menuItemId: item.id, name: item.name, price: item.discountPrice ?? item.price });
  };

  const handleUpdateQty = (item: MenuItem, delta: number) => {
    const qty = getQty(item.id);
    updateQuantity(item.id, qty + delta);
  };

  const scrollToCategory = (cat: string) => {
    setActiveCategory(cat);
    const el = categoryRefs.current[cat];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLogout = () => {
    if (cartItems.length > 0 && !confirm("Sepetinizde ürünler var. Çıkış yapmak istiyor musunuz?")) return;
    logout();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Menü yükleniyor…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-card border-b border-border shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
            >
              ÇD
            </div>
            <div>
              <p className="font-bold text-foreground text-sm leading-tight">{restaurant?.name ?? "ÇD Döner"}</p>
              <p className="text-xs text-muted-foreground">{phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {activeOrderId && (
              <button
                onClick={() => navigate(`/siparis/${activeOrderId}`)}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold"
              >
                <MapPin className="w-3 h-3" />
                Takip
              </button>
            )}
            <div className="relative">
              <button
                onClick={() => setMenuOpen(v => !v)}
                className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-secondary transition-colors"
              >
                <div className="flex flex-col gap-1">
                  <div className="w-4 h-0.5 bg-foreground rounded-full" />
                  <div className="w-4 h-0.5 bg-foreground rounded-full" />
                  <div className="w-4 h-0.5 bg-foreground rounded-full" />
                </div>
              </button>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-11 z-50 w-48 bg-card border border-border rounded-2xl shadow-xl overflow-hidden">
                    <button
                      onClick={() => { setMenuOpen(false); navigate("/gecmis"); }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors text-sm font-medium"
                    >
                      <History className="w-4 h-4 text-muted-foreground" />
                      Siparişlerim
                    </button>
                    <div className="border-t border-border" />
                    <button
                      onClick={() => { setMenuOpen(false); handleLogout(); }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-secondary transition-colors text-sm font-medium text-destructive"
                    >
                      <LogOut className="w-4 h-4" />
                      Çıkış Yap
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Restaurant info row */}
        {restaurant && (
          <div className="flex items-center gap-4 px-4 pb-2.5">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
              {restaurant.rating.toFixed(1)}
            </span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              {restaurant.deliveryTime} dk
            </span>
            <span className="text-xs text-muted-foreground">
              Min. {formatPrice(restaurant.minOrderAmount)}
            </span>
            {restaurant.busy && (
              <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                Yoğun
              </span>
            )}
          </div>
        )}
      </div>

      {/* Marquee */}
      {marquee && (
        <div className="bg-primary/10 border-b border-primary/20 px-4 py-2 overflow-hidden">
          <p className="text-xs text-primary font-medium truncate">{marquee}</p>
        </div>
      )}

      {/* Category pills */}
      {categories.length > 0 && (
        <div className="sticky top-[var(--header-h,80px)] z-30 bg-background border-b border-border">
          <div className="flex gap-2 px-4 py-2.5 overflow-x-auto scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => scrollToCategory(cat)}
                className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                  activeCategory === cat
                    ? "bg-primary text-white shadow-sm"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Menu items */}
      <div className="flex-1 pb-32">
        {categories.map(cat => {
          const catItems = menuItems.filter(i => i.category === cat);
          return (
            <div key={cat} ref={el => { categoryRefs.current[cat] = el; }} className="mb-2">
              <div className="px-4 py-3">
                <h2 className="font-bold text-base text-foreground">{cat}</h2>
              </div>
              <div className="px-4 space-y-2">
                {catItems.map(item => {
                  const qty = getQty(item.id);
                  const effectivePrice = item.discountPrice ?? item.price;
                  return (
                    <div key={item.id} className={`bg-card border rounded-2xl p-3.5 flex items-start gap-3 ${!item.available ? "border-border opacity-60" : "border-border"}`}>
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-sm leading-tight ${!item.available ? "text-muted-foreground" : "text-foreground"}`}>{item.name}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>
                        )}
                        {item.campaignLabel && item.available && (
                          <span className="inline-block mt-1 text-[10px] font-bold text-white bg-primary px-2 py-0.5 rounded-full">
                            {item.campaignLabel}
                          </span>
                        )}
                        <div className="flex items-center gap-2 mt-1.5">
                          {item.available ? (
                            <>
                              <span className="font-bold text-primary text-sm">{formatPrice(effectivePrice)}</span>
                              {item.discountPrice && (
                                <span className="text-xs text-muted-foreground line-through">{formatPrice(item.price)}</span>
                              )}
                            </>
                          ) : (
                            <span className="text-xs font-semibold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">Ürün Tükendi</span>
                          )}
                        </div>
                      </div>
                      <div className="flex-shrink-0">
                        {!item.available ? (
                          <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center">
                            <Plus className="w-4 h-4 text-muted-foreground opacity-40" />
                          </div>
                        ) : qty === 0 ? (
                          <button
                            onClick={() => handleAdd(item)}
                            className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleUpdateQty(item, -1)}
                              className="w-8 h-8 rounded-xl border-2 border-primary text-primary flex items-center justify-center active:scale-95 transition-transform"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center font-bold text-sm text-foreground">{qty}</span>
                            <button
                              onClick={() => handleUpdateQty(item, 1)}
                              className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center active:scale-95 transition-transform"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cart FAB */}
      {totalItems > 0 && (
        <div className="fixed bottom-6 left-4 right-4 z-50">
          <button
            onClick={() => navigate("/sepet")}
            className="w-full h-14 rounded-2xl text-white font-bold flex items-center justify-between px-5 shadow-xl active:scale-[0.98] transition-transform"
            style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
          >
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </div>
              <span>{totalItems} ürün</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-base">{formatPrice(totalPrice)}</span>
              <ChevronRight className="w-4 h-4 opacity-80" />
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
