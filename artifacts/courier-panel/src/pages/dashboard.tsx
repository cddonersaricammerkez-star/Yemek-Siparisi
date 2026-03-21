import { useState, useEffect, useCallback } from "react";
import type { CourierUser } from "@/App";
import { MapPin, Phone, Package, LogOut, RefreshCw, ChevronDown, ChevronRight, XCircle, Clock, CheckCircle2 } from "lucide-react";

const BASE = import.meta.env.BASE_URL;
const API = `${BASE.replace(/\/$/, "")}/api`;

type OrderItem = { name: string; quantity: number; price: number };
type Order = {
  id: number;
  phoneNumber: string;
  deliveryAddress: string;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  note: string | null;
  paymentMethod: string;
  createdAt: string;
};

type Props = { courier: CourierUser; onLogout: () => void };

const STATUS_LABELS: Record<string, string> = {
  pending: "Bekliyor",
  preparing: "Hazırlanıyor",
  "on-the-way": "Yolda",
  delivered: "Teslim Edildi",
  rejected: "Reddedildi",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  preparing: "bg-blue-100 text-blue-700",
  "on-the-way": "bg-orange-100 text-orange-700",
  delivered: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

export default function Dashboard({ courier, onLogout }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [confirmRejectId, setConfirmRejectId] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  const fetchOrders = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/orders`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
        setLastUpdated(new Date());
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [courier.id]);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => fetchOrders(), 30000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const handleReject = async (orderId: number) => {
    setRejectingId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/courier-reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: courier.id }),
      });
      if (res.ok) {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        setConfirmRejectId(null);
      }
    } finally {
      setRejectingId(null);
    }
  };

  const activeOrders = orders.filter(o => o.status === "on-the-way" || o.status === "preparing");
  const pastOrders = orders.filter(o => o.status === "delivered" || o.status === "rejected");

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatCurrency = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);

  return (
    <div className="min-h-screen bg-secondary/50">
      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-40 shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-lg font-bold text-primary">
                {courier.firstName[0]}{courier.lastName[0]}
              </span>
            </div>
            <div>
              <p className="font-bold text-sm">{courier.firstName} {courier.lastName}</p>
              <p className="text-xs text-muted-foreground">{courier.phone}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchOrders(true)}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              disabled={refreshing}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onLogout}
              className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Stats strip */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-card rounded-2xl border border-border p-4 text-center">
            <p className="text-2xl font-black text-primary">{activeOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Aktif Sipariş</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-4 text-center">
            <p className="text-2xl font-black text-foreground">{pastOrders.filter(o => o.status === "delivered").length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Teslim Edildi</p>
          </div>
        </div>

        {/* Active Orders */}
        <section>
          <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> Aktif Siparişler
          </h2>

          {loading ? (
            <div className="space-y-3">
              {[1,2].map(i => <div key={i} className="h-28 bg-card rounded-2xl border border-border animate-pulse" />)}
            </div>
          ) : activeOrders.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-8 text-center">
              <Package className="w-10 h-10 text-muted-foreground opacity-30 mx-auto mb-2" />
              <p className="text-muted-foreground text-sm font-medium">Aktif sipariş yok</p>
              <p className="text-muted-foreground text-xs mt-1">Yeni siparişler burada görünecek</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map(order => (
                <OrderCard
                  key={order.id}
                  order={order}
                  expanded={expandedId === order.id}
                  onToggle={() => setExpandedId(prev => prev === order.id ? null : order.id)}
                  onRejectRequest={() => setConfirmRejectId(order.id)}
                  formatTime={formatTime}
                  formatCurrency={formatCurrency}
                  statusLabel={STATUS_LABELS}
                  statusColor={STATUS_COLORS}
                  showReject={order.status === "on-the-way"}
                />
              ))}
            </div>
          )}
        </section>

        {/* Past Orders */}
        {pastOrders.length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-muted-foreground" /> Geçmiş
            </h2>
            <div className="space-y-2">
              {pastOrders.slice(0, 10).map(order => (
                <OrderCard
                  key={order.id}
                  order={order}
                  expanded={expandedId === order.id}
                  onToggle={() => setExpandedId(prev => prev === order.id ? null : order.id)}
                  onRejectRequest={() => {}}
                  formatTime={formatTime}
                  formatCurrency={formatCurrency}
                  statusLabel={STATUS_LABELS}
                  statusColor={STATUS_COLORS}
                  showReject={false}
                />
              ))}
            </div>
          </section>
        )}

        <p className="text-center text-xs text-muted-foreground pb-4">
          Son güncelleme: {lastUpdated.toLocaleTimeString("tr-TR")}
        </p>
      </div>

      {/* Reject Confirmation Modal */}
      {confirmRejectId !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
          <div className="bg-card w-full max-w-sm rounded-3xl border border-border shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-destructive/10 rounded-2xl flex items-center justify-center">
                <XCircle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Siparişi Reddet</h3>
                <p className="text-sm text-muted-foreground">#{confirmRejectId} numaralı sipariş</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              Bu siparişi reddederseniz sipariş tekrar atanmayı bekleyecek. Emin misiniz?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmRejectId(null)}
                className="flex-1 py-3 font-bold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
              >
                Vazgeç
              </button>
              <button
                onClick={() => handleReject(confirmRejectId!)}
                disabled={rejectingId !== null}
                className="flex-1 py-3 bg-destructive text-white font-bold rounded-xl hover:bg-red-600 transition-colors disabled:opacity-70"
              >
                {rejectingId !== null ? "Reddediliyor..." : "Reddet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type OrderCardProps = {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  onRejectRequest: () => void;
  formatTime: (s: string) => string;
  formatCurrency: (n: number) => string;
  statusLabel: Record<string, string>;
  statusColor: Record<string, string>;
  showReject: boolean;
};

function OrderCard({ order, expanded, onToggle, onRejectRequest, formatTime, formatCurrency, statusLabel, statusColor, showReject }: OrderCardProps) {
  const items = (order.items ?? []) as OrderItem[];

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-4 text-left hover:bg-secondary/30 transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-foreground">#{order.id}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusColor[order.status]}`}>
                  {statusLabel[order.status]}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 max-w-[200px]">
                {order.deliveryAddress}
              </p>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="font-black text-primary text-sm">{formatCurrency(order.totalPrice)}</p>
            <p className="text-xs text-muted-foreground">{formatTime(order.createdAt)}</p>
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border/60 px-4 pb-4 pt-3 space-y-4">
          {/* Address & Phone */}
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">{order.deliveryAddress}</p>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-primary flex-shrink-0" />
              <a href={`tel:${order.phoneNumber}`} className="text-sm text-primary font-semibold">
                {order.phoneNumber}
              </a>
            </div>
          </div>

          {/* Items */}
          <div className="bg-secondary/40 rounded-xl p-3 space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Sipariş İçeriği</p>
            {items.map((item, i) => (
              <div key={i} className="flex justify-between items-center text-sm">
                <span className="text-foreground">{item.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">×{item.quantity}</span>
                  <span className="font-semibold text-foreground">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              </div>
            ))}
            <div className="flex justify-between items-center text-sm pt-2 border-t border-border/60">
              <span className="font-bold text-foreground">Toplam</span>
              <span className="font-black text-primary">{formatCurrency(order.totalPrice)}</span>
            </div>
          </div>

          {/* Payment */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Ödeme: <span className="font-semibold text-foreground">{order.paymentMethod === "cash" ? "Nakit" : "Kart"}</span></span>
            {order.note && <span className="text-amber-600 font-medium">Not: {order.note}</span>}
          </div>

          {/* Reject button */}
          {showReject && (
            <button
              onClick={onRejectRequest}
              className="w-full py-3 border border-destructive/40 text-destructive font-bold rounded-xl hover:bg-destructive/10 transition-colors text-sm"
            >
              Siparişi Reddet
            </button>
          )}
        </div>
      )}
    </div>
  );
}
