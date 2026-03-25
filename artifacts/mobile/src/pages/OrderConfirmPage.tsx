import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle, Clock, Truck, XCircle, ChefHat, Home, Star } from "lucide-react";
import { API, formatCurrency } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL;

interface Order {
  id: number;
  dailyNumber: number;
  status: string;
  totalPrice: string;
  deliveryAddress: string;
  paymentMethod: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  rejectionReason?: string | null;
  courierFirstName?: string | null;
  courierLastName?: string | null;
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ComponentType<any>; color: string; bg: string }> = {
  pending: { label: "Onay Bekleniyor", icon: Clock, color: "#F59E0B", bg: "#FEF3C7" },
  confirmed: { label: "Sipariş Onaylandı", icon: CheckCircle, color: "#3B82F6", bg: "#DBEAFE" },
  preparing: { label: "Hazırlanıyor", icon: ChefHat, color: "#8B5CF6", bg: "#EDE9FE" },
  on_the_way: { label: "Yolda", icon: Truck, color: "#FF5722", bg: "#FFF3E0" },
  delivered: { label: "Teslim Edildi", icon: CheckCircle, color: "#10B981", bg: "#D1FAE5" },
  rejected: { label: "İptal Edildi", icon: XCircle, color: "#EF4444", bg: "#FEE2E2" },
};

const STATUS_ORDER = ["pending", "confirmed", "preparing", "on_the_way", "delivered"];

export default function OrderConfirmPage() {
  const params = useParams<{ orderId: string }>();
  const [, navigate] = useLocation();
  const orderId = params.orderId;

  const { data: order, isLoading } = useQuery<Order>({
    queryKey: ["order", orderId],
    queryFn: async () => {
      const res = await fetch(`${API}/orders/${orderId}`);
      if (!res.ok) throw new Error("Sipariş bulunamadı");
      return res.json();
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status === "delivered" || status === "rejected") return false;
      return 5000;
    },
    staleTime: 0,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center">
        <div className="text-4xl animate-bounce mb-4">🥙</div>
        <p className="text-gray-500">Sipariş bilgileri yükleniyor...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="text-5xl mb-4">❌</div>
        <p className="text-gray-700 font-medium mb-4">Sipariş bulunamadı</p>
        <button
          onClick={() => navigate(`${BASE}menu`)}
          className="px-6 py-3 rounded-2xl text-white"
          style={{ background: "var(--primary)" }}
        >
          Menüye Dön
        </button>
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending;
  const StatusIcon = statusCfg.icon;
  const currentStep = STATUS_ORDER.indexOf(order.status);
  const isTerminal = order.status === "delivered" || order.status === "rejected";

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Status Header */}
      <div
        className="px-6 pt-12 pb-8 flex flex-col items-center text-center"
        style={{ background: statusCfg.color }}
      >
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center mb-4"
          style={{ background: "rgba(255,255,255,0.2)" }}
        >
          <StatusIcon size={40} className="text-white" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-1">{statusCfg.label}</h1>
        <p className="text-white/80 text-sm">Sipariş No: #{order.dailyNumber}</p>
        {!isTerminal && (
          <div className="mt-2 flex items-center gap-1.5">
            <div className="w-2 h-2 bg-white/60 rounded-full animate-ping" />
            <span className="text-white/80 text-xs">Canlı takip aktif</span>
          </div>
        )}
      </div>

      <div className="flex-1 px-4 py-6 space-y-4">
        {/* Progress Steps */}
        {order.status !== "rejected" && (
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <div className="flex items-center gap-0">
              {STATUS_ORDER.map((s, i) => {
                const cfg = STATUS_CONFIG[s];
                const Icon = cfg.icon;
                const done = i <= currentStep;
                const active = i === currentStep;
                return (
                  <div key={s} className="flex items-center flex-1 last:flex-none">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          done ? "text-white" : "bg-gray-100 text-gray-400"
                        } ${active ? "ring-4 ring-orange-100" : ""}`}
                        style={done ? { background: cfg.color } : {}}
                      >
                        <Icon size={14} />
                      </div>
                      <span className={`text-[9px] mt-1 font-medium text-center leading-tight w-14 ${done ? "text-gray-700" : "text-gray-400"}`}>
                        {cfg.label}
                      </span>
                    </div>
                    {i < STATUS_ORDER.length - 1 && (
                      <div className={`flex-1 h-0.5 mb-5 -mx-1 ${i < currentStep ? "bg-orange-400" : "bg-gray-100"}`} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Rejection Reason */}
        {order.status === "rejected" && order.rejectionReason && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
            <p className="text-sm font-medium text-red-700 mb-1">İptal Nedeni</p>
            <p className="text-sm text-red-600">{order.rejectionReason}</p>
          </div>
        )}

        {/* Courier Info */}
        {order.status === "on_the_way" && order.courierFirstName && (
          <div className="bg-white rounded-2xl p-4 shadow-sm">
            <p className="text-sm font-semibold text-gray-700 mb-1">Kuryeniz</p>
            <p className="text-base font-bold" style={{ color: "var(--primary)" }}>
              {order.courierFirstName} {order.courierLastName}
            </p>
          </div>
        )}

        {/* Order Items */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <h3 className="font-semibold text-gray-800 mb-3">Sipariş Özeti</h3>
          {(order.items as Array<{ name: string; quantity: number; price: number }>).map((item, i) => (
            <div key={i} className="flex justify-between items-center py-1.5">
              <span className="text-sm text-gray-600">
                {item.quantity}× {item.name}
              </span>
              <span className="text-sm font-medium text-gray-800">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </div>
          ))}
          <div className="border-t border-gray-50 mt-2 pt-2 flex justify-between font-bold">
            <span>Toplam</span>
            <span style={{ color: "var(--primary)" }}>{formatCurrency(parseFloat(order.totalPrice))}</span>
          </div>
        </div>

        {/* Delivery Info */}
        <div className="bg-white rounded-2xl p-4 shadow-sm">
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-500">Teslimat Adresi</span>
            <span className="text-gray-800 font-medium text-right max-w-[200px]">{order.deliveryAddress}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Ödeme</span>
            <span className="text-gray-800 font-medium">{order.paymentMethod === "cash" ? "Nakit" : "Kart"}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pb-4">
          <button
            onClick={() => navigate(`${BASE}menu`)}
            className="w-full py-3 rounded-2xl font-medium flex items-center justify-center gap-2 text-white"
            style={{ background: "var(--primary)" }}
          >
            <Home size={18} />
            Menüye Dön
          </button>
          {isTerminal && order.status === "delivered" && (
            <button
              onClick={() => navigate(`${BASE}rate`)}
              className="w-full py-3 rounded-2xl font-medium flex items-center justify-center gap-2 border-2 border-orange-200 text-orange-600"
            >
              <Star size={18} />
              Değerlendir
            </button>
          )}
          <button
            onClick={() => navigate(`${BASE}order-history`)}
            className="w-full py-3 rounded-2xl font-medium text-gray-600 border-2 border-gray-100"
          >
            Sipariş Geçmişi
          </button>
        </div>
      </div>
    </div>
  );
}
