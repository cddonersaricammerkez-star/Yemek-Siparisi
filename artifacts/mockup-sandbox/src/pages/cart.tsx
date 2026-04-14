import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Minus, Trash2, MapPin, StickyNote, CreditCard, Banknote, ChevronRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

const RESTAURANT_ID = 3;
const ADDR_KEY = "cd_customer_addr";

function formatPrice(p: number) {
  return p.toFixed(0) + " ₺";
}

export default function CartPage() {
  const [, navigate] = useLocation();
  const { phone } = useAuth();
  const { items, totalPrice, updateQuantity, removeItem, clearCart } = useCart();

  const [address, setAddress] = useState(() => localStorage.getItem(ADDR_KEY) ?? "");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<"cash" | "card">("cash");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [minOrder, setMinOrder] = useState(0);

  useEffect(() => {
    fetch(`/api/restaurants/${RESTAURANT_ID}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setMinOrder(parseFloat(d.minimumOrderAmount ?? "0")); })
      .catch(() => {});
  }, []);

  const isAddressValid = address.trim().length >= 5;
  const isMinOrderMet = totalPrice >= minOrder;
  const canSubmit = items.length > 0 && isAddressValid && isMinOrderMet && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");
    localStorage.setItem(ADDR_KEY, address.trim());
    try {
      const body = {
        restaurantId: RESTAURANT_ID,
        phoneNumber: phone,
        items: items.map(i => ({
          menuItemId: i.menuItemId,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          note: i.note,
          options: i.options,
        })),
        deliveryAddress: address.trim(),
        note: note.trim() || null,
        paymentMethod: payment,
        totalPrice,
      };
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Sipariş oluşturulamadı");
      }
      const order = await res.json();
      clearCart();
      localStorage.setItem("cd_active_order", JSON.stringify({ orderId: order.id, phone }));
      navigate(`/siparis/${order.id}`);
    } catch (err: any) {
      setError(err.message ?? "Bir hata oluştu");
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6 text-center">
        <div className="text-5xl mb-4">🛒</div>
        <h2 className="text-lg font-bold text-foreground mb-2">Sepetiniz Boş</h2>
        <p className="text-sm text-muted-foreground mb-6">Menüden ürün ekleyerek sipariş verebilirsiniz.</p>
        <button
          onClick={() => navigate("/menu")}
          className="px-6 py-3 rounded-2xl text-white font-semibold"
          style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
        >
          Menüye Dön
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-card border-b border-border">
        <div className="flex items-center gap-3 px-4 py-4">
          <button
            onClick={() => navigate("/menu")}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground">Sepetim</h1>
          <span className="ml-auto text-xs text-muted-foreground font-medium">
            {items.reduce((s, i) => s + i.quantity, 0)} ürün
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-36">
        {/* Items */}
        <div className="p-4 space-y-2">
          {items.map(item => (
            <div key={item.menuItemId} className="bg-card border border-border rounded-2xl p-3.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground truncate">{item.name}</p>
                <p className="text-xs text-primary font-bold mt-0.5">{formatPrice(item.price * item.quantity)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                  className="w-8 h-8 rounded-xl border-2 border-border flex items-center justify-center active:scale-95 transition-transform"
                >
                  {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-destructive" /> : <Minus className="w-3.5 h-3.5" />}
                </button>
                <span className="w-5 text-center font-bold text-sm">{item.quantity}</span>
                <button
                  onClick={() => updateQuantity(item.menuItemId, item.quantity + 1)}
                  className="w-8 h-8 rounded-xl border-2 border-primary text-primary flex items-center justify-center active:scale-95 transition-transform"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Delivery info */}
        <div className="px-4 space-y-3">
          {/* Address */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-primary" />
              <span className="font-semibold text-sm text-foreground">Teslimat Adresi</span>
            </div>
            <textarea
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Mahalle, sokak, bina no, kat ve daire numarasını yazın…"
              rows={3}
              className={`w-full px-3 py-2.5 rounded-xl border-2 bg-background text-sm outline-none resize-none transition-all ${
                address.trim().length > 0 && !isAddressValid
                  ? "border-destructive"
                  : address.trim().length > 0
                  ? "border-emerald-500"
                  : "border-border focus:border-primary"
              }`}
            />
            {address.trim().length > 0 && !isAddressValid && (
              <p className="text-xs text-destructive mt-1">Adres en az 5 karakter olmalıdır</p>
            )}
          </div>

          {/* Note */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <StickyNote className="w-4 h-4 text-primary" />
              <span className="font-semibold text-sm text-foreground">Sipariş Notu</span>
              <span className="text-xs text-muted-foreground ml-auto">İsteğe bağlı</span>
            </div>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Ekstra sos, allerji bilgisi vb."
              rows={2}
              className="w-full px-3 py-2.5 rounded-xl border-2 border-border focus:border-primary bg-background text-sm outline-none resize-none transition-all"
            />
          </div>

          {/* Payment */}
          <div className="bg-card border border-border rounded-2xl p-4">
            <p className="font-semibold text-sm text-foreground mb-3">Ödeme Yöntemi</p>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { value: "cash" as const, label: "Nakit", icon: Banknote },
                { value: "card" as const, label: "Kart", icon: CreditCard },
              ].map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setPayment(value)}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 font-semibold text-sm transition-all ${
                    payment === value
                      ? "bg-primary/10 border-primary text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4 space-y-3">
        {/* Summary */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Toplam</span>
          <span className="font-bold text-lg text-foreground">{formatPrice(totalPrice)}</span>
        </div>
        {!isMinOrderMet && minOrder > 0 && (
          <p className="text-xs text-amber-600 font-medium text-center">
            Minimum sipariş tutarı {formatPrice(minOrder)} — {formatPrice(minOrder - totalPrice)} daha ekleyin
          </p>
        )}
        {error && <p className="text-xs text-destructive text-center font-medium">{error}</p>}
        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full h-14 rounded-2xl text-white font-bold flex items-center justify-between px-5 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
          style={{ background: canSubmit ? "linear-gradient(135deg, #FF5722, #E64A19)" : "#ccc" }}
        >
          <span>{submitting ? "Gönderiliyor…" : "Sipariş Ver"}</span>
          {!submitting && <ChevronRight className="w-5 h-5 opacity-80" />}
        </button>
      </div>
    </div>
  );
}
