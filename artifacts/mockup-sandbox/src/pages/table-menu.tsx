import { useState, useEffect, useRef } from "react";
import { ShoppingCart, Plus, Minus, ChevronRight, ArrowLeft, Clock, Star, X, Check } from "lucide-react";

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

interface CartItem {
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
}

type Screen = "menu" | "cart" | "table-form" | "success";

function formatPrice(p: number) {
  return p.toFixed(0) + " ₺";
}

export default function TableMenu() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [restaurantName, setRestaurantName] = useState("ÇD Döner");
  const [marquee, setMarquee] = useState("");
  const [loading, setLoading] = useState(true);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [screen, setScreen] = useState<Screen>("menu");
  const [activeCategory, setActiveCategory] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<"cash" | "card">("cash");
  const [submitting, setSubmitting] = useState(false);
  const [orderNum, setOrderNum] = useState<number | null>(null);
  const [error, setError] = useState("");
  const categoryRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const urlToken = new URLSearchParams(window.location.search).get("t");

    Promise.all([
      fetch(`/api/restaurants/${RESTAURANT_ID}`).then(r => r.ok ? r.json() : null),
      fetch(`/api/restaurants/${RESTAURANT_ID}/qr`).then(r => r.ok ? r.json() : null),
      fetch(`/api/marquee-text?restaurantId=${RESTAURANT_ID}`).then(r => r.ok ? r.json() : null),
    ]).then(([restaurant, qrData, marqueeData]) => {
      if (restaurant) {
        setRestaurantName(restaurant.name ?? "ÇD Döner");
        if (restaurant.menuItems) setMenuItems(restaurant.menuItems);
      }
      if (marqueeData?.text) setMarquee(marqueeData.text);

      const serverToken = qrData?.qrToken ?? null;
      if (!serverToken || urlToken === serverToken) {
        setTokenValid(true);
      } else {
        setTokenValid(false);
      }
      setLoading(false);
    }).catch(() => { setTokenValid(true); setLoading(false); });
  }, []);

  const categories = [...new Set(menuItems.map(i => i.category))];
  useEffect(() => { if (categories[0]) setActiveCategory(categories[0]); }, [menuItems.length]);

  const getQty = (id: number) => cart.find(i => i.menuItemId === id)?.quantity ?? 0;
  const totalItems = cart.reduce((s, i) => s + i.quantity, 0);
  const totalPrice = cart.reduce((s, i) => s + i.price * i.quantity, 0);

  const addItem = (item: MenuItem) => {
    const price = item.discountPrice ?? item.price;
    setCart(prev => {
      const ex = prev.find(i => i.menuItemId === item.id);
      if (ex) return prev.map(i => i.menuItemId === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      return [...prev, { menuItemId: item.id, name: item.name, price, quantity: 1 }];
    });
  };

  const updateQty = (id: number, qty: number) => {
    if (qty <= 0) setCart(prev => prev.filter(i => i.menuItemId !== id));
    else setCart(prev => prev.map(i => i.menuItemId === id ? { ...i, quantity: qty } : i));
  };

  const scrollToCategory = (cat: string) => {
    setActiveCategory(cat);
    categoryRefs.current[cat]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleOrder = async () => {
    const tNum = parseInt(tableNumber);
    if (isNaN(tNum) || tNum < 1 || tNum > 50) {
      setError("Geçerli bir masa numarası girin (1–50)");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: RESTAURANT_ID,
          phoneNumber: `masa-${tNum}`,
          items: cart.map(i => ({ menuItemId: i.menuItemId, name: i.name, price: i.price, quantity: i.quantity })),
          deliveryAddress: `Masa ${tNum}`,
          note: note.trim() || null,
          paymentMethod: payment,
          totalPrice,
          orderType: "salon",
          tableNumber: tNum,
        }),
      });
      if (!res.ok) throw new Error("Sipariş gönderilemedi");
      const order = await res.json();
      setOrderNum(order.dailyNumber ?? order.id);
      setCart([]);
      setScreen("success");
    } catch {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  /* ─── INVALID QR TOKEN ─── */
  if (tokenValid === false) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 text-center">
        <div className="w-20 h-20 rounded-full bg-red-100 flex items-center justify-center mb-6">
          <X className="w-10 h-10 text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Geçersiz QR Kod</h2>
        <p className="text-muted-foreground text-sm">Bu QR kod artık geçerli değil.<br />Lütfen masadaki güncel QR kodu okutun.</p>
      </div>
    );
  }

  /* ─── SUCCESS ─── */
  if (screen === "success") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 text-center">
        <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mb-6">
          <Check className="w-10 h-10 text-emerald-600" />
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-2">Sipariş Alındı!</h2>
        <p className="text-muted-foreground mb-1">Siparişiniz mutfağa iletildi.</p>
        {orderNum && <p className="text-sm text-muted-foreground mb-8">Sipariş No: <span className="font-bold text-foreground">#{orderNum}</span></p>}
        <button
          onClick={() => { setScreen("menu"); setTableNumber(""); setNote(""); }}
          className="px-8 py-3.5 rounded-2xl text-white font-bold"
          style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
        >
          Yeni Sipariş Ver
        </button>
      </div>
    );
  }

  /* ─── CART + TABLE FORM ─── */
  if (screen === "cart" || screen === "table-form") {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="sticky top-0 z-40 bg-card border-b border-border">
          <div className="flex items-center gap-3 px-4 py-4">
            <button onClick={() => setScreen("menu")} className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-secondary transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="font-bold text-lg text-foreground">Sepetim</h1>
            <span className="ml-auto text-xs text-muted-foreground">{totalItems} ürün</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-40">
          {/* Items */}
          {cart.map(item => (
            <div key={item.menuItemId} className="bg-card border border-border rounded-2xl p-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground truncate">{item.name}</p>
                <p className="text-xs text-primary font-bold mt-0.5">{formatPrice(item.price * item.quantity)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => updateQty(item.menuItemId, item.quantity - 1)} className="w-8 h-8 rounded-xl border-2 border-border flex items-center justify-center active:scale-95 transition-transform">
                  {item.quantity === 1 ? <X className="w-3.5 h-3.5 text-destructive" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
                <span className="w-5 text-center font-bold text-sm">{item.quantity}</span>
                <button onClick={() => updateQty(item.menuItemId, item.quantity + 1)} className="w-8 h-8 rounded-xl border-2 border-primary text-primary flex items-center justify-center active:scale-95 transition-transform">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {/* Table Number */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <label className="block text-sm font-semibold text-foreground mb-2">Masa Numaranız <span className="text-destructive">*</span></label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              placeholder="Örn: 5"
              value={tableNumber}
              onChange={e => { setTableNumber(e.target.value); setError(""); }}
              className="w-full h-12 px-4 text-lg font-bold rounded-xl border-2 border-border focus:border-primary bg-background outline-none transition-all"
            />
            <p className="text-xs text-muted-foreground mt-1.5">Masanızdaki numarayı girin</p>
          </div>

          {/* Note */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <label className="block text-sm font-semibold text-foreground mb-2">Not <span className="text-muted-foreground font-normal">(isteğe bağlı)</span></label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Özel istek, alerji bilgisi vb."
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border-2 border-border focus:border-primary bg-background text-sm outline-none resize-none transition-all"
            />
          </div>

          {/* Payment */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="font-semibold text-sm text-foreground mb-3">Ödeme Yöntemi</p>
            <div className="grid grid-cols-2 gap-2.5">
              {[{ v: "cash" as const, l: "Nakit" }, { v: "card" as const, l: "Kart" }].map(({ v, l }) => (
                <button key={v} onClick={() => setPayment(v)} className={`py-3 rounded-xl border-2 font-semibold text-sm transition-all ${payment === v ? "bg-primary/10 border-primary text-primary" : "border-border text-muted-foreground"}`}>{l}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Toplam</span>
            <span className="font-bold text-lg">{formatPrice(totalPrice)}</span>
          </div>
          {error && <p className="text-xs text-destructive text-center font-medium">{error}</p>}
          <button
            onClick={handleOrder}
            disabled={cart.length === 0 || submitting}
            className="w-full h-14 rounded-2xl text-white font-bold flex items-center justify-between px-5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-transform"
            style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
          >
            <span>{submitting ? "Gönderiliyor…" : "Siparişi Gönder"}</span>
            {!submitting && <ChevronRight className="w-5 h-5 opacity-80" />}
          </button>
        </div>
      </div>
    );
  }

  /* ─── MENU ─── */
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-card border-b border-border shadow-sm">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-bold flex-shrink-0" style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}>ÇD</div>
          <div>
            <p className="font-bold text-foreground text-sm leading-tight">{restaurantName}</p>
            <div className="flex items-center gap-1.5">
              <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
              <span className="text-xs text-muted-foreground">Masa Siparişi</span>
            </div>
          </div>
        </div>
      </div>

      {/* Marquee */}
      {marquee && (
        <div className="bg-primary/10 border-b border-primary/20 px-4 py-2">
          <p className="text-xs text-primary font-medium truncate">{marquee}</p>
        </div>
      )}

      {/* Category pills */}
      <div className="sticky top-[60px] z-30 bg-background border-b border-border">
        <div className="flex gap-2 px-4 py-2.5 overflow-x-auto scrollbar-hide">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => scrollToCategory(cat)}
              className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${activeCategory === cat ? "bg-primary text-white" : "bg-secondary text-secondary-foreground"}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Notice */}
      <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-100">
        <p className="text-xs text-amber-700 font-medium text-center">Sipariş vermek için sepete ekleyin → masa numaranızı girin</p>
      </div>

      {/* Menu items */}
      <div className="flex-1 pb-32">
        {categories.map(cat => (
          <div key={cat} ref={el => { categoryRefs.current[cat] = el; }}>
            <div className="px-4 py-3">
              <h2 className="font-bold text-base text-foreground">{cat}</h2>
            </div>
            <div className="px-4 space-y-2 mb-2">
              {menuItems.filter(i => i.category === cat).map(item => {
                const qty = getQty(item.id);
                const price = item.discountPrice ?? item.price;
                return (
                  <div key={item.id} className={`bg-card border border-border rounded-2xl p-3.5 flex items-start gap-3 ${!item.available ? "opacity-60" : ""}`}>
                    <div className="flex-1 min-w-0">
                      <p className={`font-semibold text-sm leading-tight ${!item.available ? "text-muted-foreground" : "text-foreground"}`}>{item.name}</p>
                      {item.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{item.description}</p>}
                      {item.campaignLabel && item.available && <span className="inline-block mt-1 text-[10px] font-bold text-white bg-primary px-2 py-0.5 rounded-full">{item.campaignLabel}</span>}
                      <div className="flex items-center gap-2 mt-1.5">
                        {item.available ? (
                          <>
                            <span className="font-bold text-primary text-sm">{formatPrice(price)}</span>
                            {item.discountPrice && <span className="text-xs text-muted-foreground line-through">{formatPrice(item.price)}</span>}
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
                        <button onClick={() => addItem(item)} className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform">
                          <Plus className="w-4 h-4" />
                        </button>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button onClick={() => updateQty(item.id, qty - 1)} className="w-8 h-8 rounded-xl border-2 border-primary text-primary flex items-center justify-center active:scale-95 transition-transform">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-5 text-center font-bold text-sm">{qty}</span>
                          <button onClick={() => updateQty(item.id, qty + 1)} className="w-8 h-8 rounded-xl bg-primary text-white flex items-center justify-center active:scale-95 transition-transform">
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
        ))}
      </div>

      {/* Cart FAB */}
      {totalItems > 0 && (
        <div className="fixed bottom-6 left-4 right-4 z-50">
          <button
            onClick={() => setScreen("cart")}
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
              <span>{formatPrice(totalPrice)}</span>
              <ChevronRight className="w-4 h-4 opacity-80" />
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
