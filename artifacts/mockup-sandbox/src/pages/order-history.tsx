import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, ChevronDown, ChevronUp, MapPin, Star } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface Order {
  id: string;
  dailyNumber: number;
  status: string;
  totalPrice: number;
  deliveryAddress: string;
  paymentMethod: string;
  createdAt: string;
  items: { name: string; quantity: number; price: number }[];
  note?: string;
}

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending:      { label: "Bekleniyor", color: "text-amber-600 bg-amber-50" },
  preparing:    { label: "Hazırlanıyor", color: "text-blue-600 bg-blue-50" },
  "on-the-way": { label: "Yolda", color: "text-primary bg-primary/10" },
  delivered:    { label: "Teslim Edildi", color: "text-emerald-700 bg-emerald-50" },
  rejected:     { label: "Reddedildi", color: "text-destructive bg-destructive/10" },
  cancelled:    { label: "İptal", color: "text-destructive bg-destructive/10" },
};

function formatDate(str: string) {
  const d = new Date(str);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" }) +
    " " + d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}

function formatPrice(p: number | string | null | undefined) {
  const n = parseFloat(String(p ?? 0));
  return (isNaN(n) ? 0 : n).toFixed(0) + " ₺";
}

export default function OrderHistory() {
  const [, navigate] = useLocation();
  const { phone } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/orders/history?phone=${encodeURIComponent(phone)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => { setOrders(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [phone]);

  const toggleExpand = (id: string) => setExpanded(prev => prev === id ? null : id);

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
          <h1 className="font-bold text-lg text-foreground">Siparişlerim</h1>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-3 pb-8">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="text-5xl mb-4">📦</div>
            <p className="text-base font-semibold text-foreground mb-1">Henüz siparişiniz yok</p>
            <p className="text-sm text-muted-foreground mb-6">İlk siparişinizi vermek için menüye gidin.</p>
            <button
              onClick={() => navigate("/menu")}
              className="px-6 py-3 rounded-2xl text-white font-semibold"
              style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
            >
              Menüye Git
            </button>
          </div>
        ) : (
          orders.map(order => {
            const st = STATUS_LABELS[order.status] ?? { label: order.status, color: "text-muted-foreground bg-secondary" };
            const isOpen = expanded === order.id;
            const isActive = !["delivered", "rejected", "cancelled"].includes(order.status);
            return (
              <div key={order.id} className="bg-card border border-border rounded-2xl overflow-hidden">
                <button
                  className="w-full text-left p-4 flex items-center justify-between gap-3"
                  onClick={() => toggleExpand(order.id)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-bold text-sm text-foreground">#{order.dailyNumber}</span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${st.color}`}>{st.label}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)}</p>
                    <p className="text-sm font-bold text-primary mt-1">{formatPrice(order.totalPrice)}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isActive && (
                      <button
                        onClick={e => { e.stopPropagation(); navigate(`/siparis/${order.id}`); }}
                        className="flex items-center gap-1 px-2.5 py-1.5 bg-primary/10 text-primary rounded-xl text-xs font-semibold"
                      >
                        <MapPin className="w-3 h-3" />
                        Takip
                      </button>
                    )}
                    {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border p-4 space-y-3">
                    {/* Items */}
                    <div className="space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-sm">
                          <span className="text-foreground">
                            <span className="font-semibold text-primary mr-1">{item.quantity}x</span>
                            {item.name}
                          </span>
                          <span className="text-muted-foreground">{formatPrice(parseFloat(String(item.price)) * item.quantity)}</span>
                        </div>
                      ))}
                    </div>
                    {/* Address */}
                    <div className="flex items-start gap-2 pt-1">
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-muted-foreground">{order.deliveryAddress}</p>
                    </div>
                    {/* Note */}
                    {order.note && (
                      <p className="text-xs text-muted-foreground">
                        <span className="font-semibold">Not:</span> {order.note}
                      </p>
                    )}
                    {/* Rate button */}
                    {order.status === "delivered" && (
                      <button
                        onClick={() => navigate(`/puan/${order.id}`)}
                        className="w-full h-10 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
                        style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
                      >
                        <Star className="w-4 h-4" />
                        Değerlendir
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
