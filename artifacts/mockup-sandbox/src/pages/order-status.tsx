import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, CheckCircle2, Clock, ChefHat, Bike, XCircle, MapPin, Star } from "lucide-react";

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected" | "cancelled";

interface OrderData {
  id: string;
  dailyNumber: number;
  status: OrderStatus;
  totalPrice: number;
  deliveryAddress: string;
  paymentMethod: string;
  items: { name: string; quantity: number; price: number }[];
  note?: string;
  courierLat?: number;
  courierLng?: number;
  restaurantLat?: number;
  restaurantLng?: number;
}

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; icon: React.FC<any>; step: number }> = {
  pending:    { label: "Onay Bekleniyor", color: "text-amber-600 bg-amber-50", icon: Clock, step: 0 },
  preparing:  { label: "Hazırlanıyor",    color: "text-blue-600 bg-blue-50",   icon: ChefHat, step: 1 },
  "on-the-way": { label: "Yolda",          color: "text-primary bg-primary/10", icon: Bike, step: 2 },
  delivered:  { label: "Teslim Edildi",   color: "text-emerald-700 bg-emerald-50", icon: CheckCircle2, step: 3 },
  rejected:   { label: "Reddedildi",      color: "text-destructive bg-destructive/10", icon: XCircle, step: -1 },
  cancelled:  { label: "İptal Edildi",    color: "text-destructive bg-destructive/10", icon: XCircle, step: -1 },
};

const STEPS: { key: OrderStatus; label: string; icon: React.FC<any> }[] = [
  { key: "pending",    label: "Bekleniyor", icon: Clock },
  { key: "preparing",  label: "Hazırlanıyor", icon: ChefHat },
  { key: "on-the-way", label: "Yolda", icon: Bike },
  { key: "delivered",  label: "Teslim", icon: CheckCircle2 },
];

function formatPrice(p: number | string | null | undefined) {
  const n = parseFloat(String(p ?? 0));
  return (isNaN(n) ? 0 : n).toFixed(0) + " ₺";
}

export default function OrderStatus() {
  const [, navigate] = useLocation();
  const params = useParams<{ id: string }>();
  const orderId = params.id;

  const [data, setData] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStatus = () => {
    fetch(`/api/orders/${orderId}/courier-location`)
      .then(r => r.ok ? r.json() : Promise.reject("not found"))
      .then(d => {
        setData(d);
        setLoading(false);
        if (["delivered", "rejected", "cancelled"].includes(d.status)) {
          localStorage.removeItem("cd_active_order");
        }
      })
      .catch(() => {
        setError("Sipariş bulunamadı");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 8000);
    return () => clearInterval(interval);
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background px-6 text-center">
        <p className="text-destructive font-semibold mb-4">{error || "Sipariş bulunamadı"}</p>
        <button onClick={() => navigate("/menu")} className="px-6 py-3 rounded-2xl text-white font-semibold" style={{ background: "#FF5722" }}>
          Menüye Dön
        </button>
      </div>
    );
  }

  const config = STATUS_CONFIG[data.status] ?? STATUS_CONFIG.pending;
  const StatusIcon = config.icon;
  const isTerminal = ["delivered", "rejected", "cancelled"].includes(data.status);
  const currentStep = config.step;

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
          <h1 className="font-bold text-lg text-foreground">Siparişim</h1>
          <span className="ml-auto text-sm text-muted-foreground font-medium">#{data.dailyNumber}</span>
        </div>
      </div>

      <div className="flex-1 p-4 space-y-4 pb-8">
        {/* Status card */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${config.color.split(" ")[1]}`}>
              <StatusIcon className={`w-6 h-6 ${config.color.split(" ")[0]}`} />
            </div>
            <div>
              <p className="font-bold text-foreground text-base">{config.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {!isTerminal ? "Durum otomatik güncelleniyor…" : ""}
              </p>
            </div>
          </div>

          {/* Progress steps */}
          {data.status !== "rejected" && data.status !== "cancelled" && (
            <div className="flex items-center gap-0">
              {STEPS.map((step, idx) => {
                const done = currentStep > idx;
                const active = currentStep === idx;
                const Icon = step.icon;
                return (
                  <div key={step.key} className="flex items-center flex-1">
                    <div className="flex flex-col items-center gap-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        done ? "bg-emerald-500" : active ? "bg-primary" : "bg-secondary"
                      }`}>
                        <Icon className={`w-4 h-4 ${done || active ? "text-white" : "text-muted-foreground"}`} />
                      </div>
                      <span className={`text-[10px] font-medium text-center leading-tight ${
                        active ? "text-primary" : done ? "text-emerald-600" : "text-muted-foreground"
                      }`}>{step.label}</span>
                    </div>
                    {idx < STEPS.length - 1 && (
                      <div className={`flex-1 h-0.5 mb-4 mx-1 rounded-full transition-all ${
                        currentStep > idx ? "bg-emerald-400" : "bg-border"
                      }`} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Courier map — only when on-the-way */}
        {data.status === "on-the-way" && data.courierLat && data.courierLng && (
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
              <MapPin className="w-4 h-4 text-primary" />
              <span className="font-semibold text-sm text-foreground">Kurye Konumu</span>
            </div>
            <div className="h-56">
              <iframe
                src={`https://maps.google.com/maps?q=${data.courierLat},${data.courierLng}&z=15&output=embed`}
                className="w-full h-full border-0"
                title="Kurye konumu"
              />
            </div>
          </div>
        )}

        {/* Order items */}
        <div className="bg-card border border-border rounded-2xl p-4">
          <h3 className="font-semibold text-sm text-foreground mb-3">Sipariş Detayı</h3>
          <div className="space-y-2">
            {(data.items ?? []).map((item: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between text-sm">
                <span className="text-foreground">
                  <span className="font-semibold text-primary mr-1">{item.quantity}x</span>
                  {item.name}
                </span>
                <span className="text-muted-foreground font-medium">{formatPrice(parseFloat(String(item.price)) * item.quantity)}</span>
              </div>
            ))}
            <div className="border-t border-border pt-2 flex items-center justify-between">
              <span className="font-bold text-sm text-foreground">Toplam</span>
              <span className="font-bold text-primary">{formatPrice(data.totalPrice)}</span>
            </div>
          </div>
          {data.note && (
            <div className="mt-3 pt-3 border-t border-border">
              <p className="text-xs text-muted-foreground"><span className="font-semibold">Not:</span> {data.note}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => navigate("/menu")}
            className="h-12 rounded-2xl border-2 border-border font-semibold text-sm text-foreground hover:bg-secondary transition-colors"
          >
            Menü
          </button>
          {data.status === "delivered" && (
            <button
              onClick={() => navigate(`/puan/${orderId}`)}
              className="h-12 rounded-2xl font-semibold text-sm text-white flex items-center justify-center gap-2"
              style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
            >
              <Star className="w-4 h-4" />
              Değerlendir
            </button>
          )}
          {!isTerminal && (
            <button
              onClick={() => navigate("/gecmis")}
              className="h-12 rounded-2xl border-2 border-border font-semibold text-sm text-foreground hover:bg-secondary transition-colors"
            >
              Geçmiş
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
