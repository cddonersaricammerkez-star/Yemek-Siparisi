import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Trash2, Plus, Minus, MapPin, MessageSquare, Banknote, CreditCard } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { API, RESTAURANT_ID, formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL;

export default function CartPage() {
  const { phone } = useAuth();
  const { items, addItem, removeItem, updateQuantity, clearCart, totalPrice } = useCart();
  const [, navigate] = useLocation();
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState<"cash" | "card">("cash");

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        phoneNumber: phone,
        restaurantId: RESTAURANT_ID,
        items: items.map((i) => ({
          menuItemId: i.id,
          quantity: i.quantity,
          name: i.name,
          price: i.price,
        })),
        deliveryAddress: address.trim(),
        note: note.trim() || null,
        paymentMethod: payment,
        totalPrice,
      };
      const res = await fetch(`${API}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Sipariş gönderilemedi");
      }
      return res.json();
    },
    onSuccess: (data) => {
      clearCart();
      navigate(`${BASE}order-confirm/${data.id}`);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  function handleOrder(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) {
      toast.error("Sepetiniz boş");
      return;
    }
    if (address.trim().length < 5) {
      toast.error("Lütfen adresinizi girin");
      return;
    }
    mutation.mutate();
  }

  if (items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
          <button onClick={() => navigate(`${BASE}menu`)} className="p-2 rounded-full hover:bg-gray-100">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-lg">Sepetim</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="text-6xl mb-4">🛒</div>
          <h2 className="text-xl font-bold text-gray-700 mb-2">Sepetiniz boş</h2>
          <p className="text-gray-400 mb-6">Menüden ürün ekleyerek başlayın</p>
          <button
            onClick={() => navigate(`${BASE}menu`)}
            className="px-6 py-3 rounded-2xl text-white font-medium"
            style={{ background: "var(--primary)" }}
          >
            Menüye Git
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => navigate(`${BASE}menu`)} className="p-2 rounded-full hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-lg flex-1">Sepetim</h1>
        <button
          onClick={clearCart}
          className="text-red-400 text-sm font-medium flex items-center gap-1"
        >
          <Trash2 size={14} />
          Temizle
        </button>
      </div>

      <form onSubmit={handleOrder} className="flex-1 pb-32">
        {/* Items */}
        <div className="bg-white mx-4 mt-4 rounded-2xl shadow-sm overflow-hidden">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className={`px-4 py-3 flex gap-3 items-center ${idx < items.length - 1 ? "border-b border-gray-50" : ""}`}
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-800 text-sm">{item.name}</p>
                <p className="text-xs text-orange-500 font-semibold mt-0.5">
                  {formatCurrency(item.price * item.quantity)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="w-7 h-7 rounded-full flex items-center justify-center border-2 border-gray-200 text-gray-500"
                >
                  <Minus size={12} />
                </button>
                <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                <button
                  type="button"
                  onClick={() => addItem({ id: item.id, name: item.name, price: item.price, imageUrl: item.imageUrl, description: item.description })}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white"
                  style={{ background: "var(--primary)" }}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Address */}
        <div className="mx-4 mt-4 bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <MapPin size={16} style={{ color: "var(--primary)" }} />
            <h3 className="font-semibold text-gray-800">Teslimat Adresi</h3>
          </div>
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Mahalle, sokak, bina no, daire..."
            rows={3}
            required
            minLength={5}
            className="w-full border-2 border-gray-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400 resize-none transition-colors"
          />
        </div>

        {/* Note */}
        <div className="mx-4 mt-3 bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare size={16} style={{ color: "var(--primary)" }} />
            <h3 className="font-semibold text-gray-800">Sipariş Notu</h3>
            <span className="text-xs text-gray-400">(opsiyonel)</span>
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ekstra istek veya bilgi..."
            rows={2}
            className="w-full border-2 border-gray-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-orange-400 resize-none transition-colors"
          />
        </div>

        {/* Payment */}
        <div className="mx-4 mt-3 bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold text-gray-800 mb-3">Ödeme Yöntemi</h3>
          <div className="grid grid-cols-2 gap-3">
            {(["cash", "card"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPayment(p)}
                className={`flex flex-col items-center gap-2 py-3 rounded-xl border-2 transition-all ${
                  payment === p ? "border-orange-500 bg-orange-50" : "border-gray-100 bg-gray-50"
                }`}
              >
                {p === "cash" ? (
                  <Banknote size={20} style={{ color: payment === p ? "var(--primary)" : "#9CA3AF" }} />
                ) : (
                  <CreditCard size={20} style={{ color: payment === p ? "var(--primary)" : "#9CA3AF" }} />
                )}
                <span
                  className={`text-sm font-medium ${payment === p ? "text-orange-600" : "text-gray-500"}`}
                >
                  {p === "cash" ? "Nakit" : "Kart"}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="mx-4 mt-3 bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex justify-between text-sm text-gray-500 mb-1">
            <span>Ürünler toplamı</span>
            <span>{formatCurrency(totalPrice)}</span>
          </div>
          <div className="flex justify-between font-bold text-base mt-2 pt-2 border-t border-gray-50">
            <span>Genel toplam</span>
            <span style={{ color: "var(--primary)" }}>{formatCurrency(totalPrice)}</span>
          </div>
        </div>
      </form>

      {/* Order Button */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] px-4 pb-4 z-30">
        <button
          type="submit"
          onClick={handleOrder}
          disabled={mutation.isPending}
          className="w-full py-4 rounded-2xl font-bold text-white text-base shadow-lg transition-all disabled:opacity-60"
          style={{ background: "var(--primary)" }}
        >
          {mutation.isPending
            ? "Sipariş veriliyor..."
            : `Sipariş Ver — ${formatCurrency(totalPrice)}`}
        </button>
      </div>
    </div>
  );
}
