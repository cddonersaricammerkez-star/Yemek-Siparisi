import { useLocation } from "wouter";
import { ArrowLeft, Clock, CheckCircle, Truck, XCircle, ChefHat, ChevronRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { API, formatCurrency, formatDate } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL;

interface Order {
  id: number;
  dailyNumber: number;
  status: string;
  totalPrice: string;
  deliveryAddress: string;
  paymentMethod: string;
  createdAt: string;
  items: Array<{ name: string; quantity: number }>;
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ComponentType<any>; color: string }> = {
  pending: { label: "Onay Bekleniyor", icon: Clock, color: "#F59E0B" },
  confirmed: { label: "Onaylandı", icon: CheckCircle, color: "#3B82F6" },
  preparing: { label: "Hazırlanıyor", icon: ChefHat, color: "#8B5CF6" },
  on_the_way: { label: "Yolda", icon: Truck, color: "#FF5722" },
  delivered: { label: "Teslim Edildi", icon: CheckCircle, color: "#10B981" },
  rejected: { label: "İptal Edildi", icon: XCircle, color: "#EF4444" },
};

export default function OrderHistoryPage() {
  const { phone } = useAuth();
  const [, navigate] = useLocation();

  const { data: orders = [], isLoading } = useQuery<Order[]>({
    queryKey: ["my-orders", phone],
    queryFn: async () => {
      const res = await fetch(`${API}/orders/history?phone=${encodeURIComponent(phone!)}`);
      if (!res.ok) throw new Error("Siparişler yüklenemedi");
      return res.json();
    },
    enabled: !!phone,
  });

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3 sticky top-0 z-10">
        <button onClick={() => navigate(`${BASE}menu`)} className="p-2 rounded-full hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-lg">Sipariş Geçmişim</h1>
      </div>

      <div className="flex-1 p-4">
        {isLoading && (
          <div className="flex flex-col items-center py-12">
            <div className="text-3xl animate-bounce mb-3">🥙</div>
            <p className="text-gray-400 text-sm">Yükleniyor...</p>
          </div>
        )}

        {!isLoading && orders.length === 0 && (
          <div className="flex flex-col items-center py-12 text-center">
            <div className="text-5xl mb-4">📋</div>
            <h2 className="text-lg font-bold text-gray-700 mb-2">Henüz siparişiniz yok</h2>
            <p className="text-gray-400 text-sm mb-6">Sipariş geçmişiniz burada görünecek</p>
            <button
              onClick={() => navigate(`${BASE}menu`)}
              className="px-6 py-3 rounded-2xl text-white font-medium"
              style={{ background: "var(--primary)" }}
            >
              Sipariş Ver
            </button>
          </div>
        )}

        <div className="space-y-3">
          {orders.map((order) => {
            const cfg = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending;
            const StatusIcon = cfg.icon;
            const isActive = !["delivered", "rejected"].includes(order.status);
            const itemNames = (order.items as Array<{ name: string; quantity: number }>)
              .map((i) => `${i.quantity}× ${i.name}`)
              .join(", ");

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl p-4 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => navigate(`${BASE}order-confirm/${order.id}`)}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-800">Sipariş #{order.dailyNumber}</span>
                      {isActive && (
                        <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full font-medium">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <StatusIcon size={14} style={{ color: cfg.color }} />
                    <span className="text-xs font-medium" style={{ color: cfg.color }}>
                      {cfg.label}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-gray-500 line-clamp-1 mb-2">{itemNames}</p>
                <div className="flex items-center justify-between">
                  <span className="font-bold" style={{ color: "var(--primary)" }}>
                    {formatCurrency(parseFloat(order.totalPrice))}
                  </span>
                  <div className="flex items-center gap-1 text-gray-400">
                    <span className="text-xs">{order.paymentMethod === "cash" ? "Nakit" : "Kart"}</span>
                    <ChevronRight size={14} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
