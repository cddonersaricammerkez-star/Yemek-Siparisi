import { useState, useEffect, useCallback, useRef } from "react";
import type { CourierUser } from "@/App";
import { MapPin, Phone, Package, LogOut, RefreshCw, ChevronDown, ChevronRight, XCircle, Clock, CheckCircle2, Bell, Navigation, CheckCheck, ArrowLeftRight } from "lucide-react";

const API = "/api";

function playAlertSound() {
  try {
    const ctx = new AudioContext();
    const times = [0, 0.25, 0.5];
    times.forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime + t);
      osc.frequency.setValueAtTime(1100, ctx.currentTime + t + 0.1);
      gain.gain.setValueAtTime(0, ctx.currentTime + t);
      gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.22);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.23);
    });
    setTimeout(() => ctx.close(), 2000);
  } catch {}
}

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
  pendingCourierRejection: boolean;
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

type CashSummary = {
  cashEarned: number; cashCollected: number; pendingCash: number;
  cardEarned: number; cardCollected: number; pendingCard: number;
  totalCashCollected: number; totalCardCollected: number;
  recentCollections: { id: number; paymentType: string; amount: number; note: string | null; collectedAt: string }[];
};

export default function Dashboard({ courier, onLogout }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [confirmRejectId, setConfirmRejectId] = useState<number | null>(null);
  const [deliveringId, setDeliveringId] = useState<number | null>(null);
  const [confirmDeliverId, setConfirmDeliverId] = useState<number | null>(null);
  const [departingId, setDepartingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [cashSummary, setCashSummary] = useState<CashSummary | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [newOrderAlert, setNewOrderAlert] = useState(false);
  const [restaurantOpen, setRestaurantOpen] = useState<boolean | null>(null);

  const knownOnTheWayIds = useRef<Set<number>>(new Set());
  const isFirstFetch = useRef(true);

  const fetchOrders = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/orders`);
      if (res.ok) {
        const data: Order[] = await res.json();
        setOrders(data);
        setLastUpdated(new Date());

        const currentOnTheWay = data.filter(o => o.status === "on-the-way");
        if (isFirstFetch.current) {
          currentOnTheWay.forEach(o => knownOnTheWayIds.current.add(o.id));
          isFirstFetch.current = false;
        } else {
          const newOnes = currentOnTheWay.filter(o => !knownOnTheWayIds.current.has(o.id));
          if (newOnes.length > 0) {
            newOnes.forEach(o => knownOnTheWayIds.current.add(o.id));
            playAlertSound();
            setNewOrderAlert(true);
            setTimeout(() => setNewOrderAlert(false), 6000);
          }
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [courier.id]);

  const fetchCashSummary = useCallback(async () => {
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/cash-summary`);
      if (res.ok) setCashSummary(await res.json());
    } catch {}
  }, [courier.id]);

  useEffect(() => {
    fetchCashSummary();
    const cashInterval = setInterval(fetchCashSummary, 30000);
    return () => clearInterval(cashInterval);
  }, [fetchCashSummary]);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => fetchOrders(), 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  useEffect(() => {
    const fetchStatus = () => {
      fetch(`${API}/restaurant-status`)
        .then(r => r.json())
        .then(d => setRestaurantOpen(d.isOpen ?? true))
        .catch(() => setRestaurantOpen(true));
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleDepart = async (orderId: number) => {
    setDepartingId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "on-the-way" }),
      });
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "on-the-way" } : o));
        knownOnTheWayIds.current.add(orderId);
      }
    } finally {
      setDepartingId(null);
    }
  };

  const handleReject = async (orderId: number) => {
    setRejectingId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/courier-reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: courier.id, courierRejectionReason: rejectReason.trim() || undefined }),
      });
      if (res.ok) {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        setConfirmRejectId(null);
        setRejectReason("");
      }
    } finally {
      setRejectingId(null);
    }
  };

  const handleDeliver = async (orderId: number) => {
    setDeliveringId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "delivered" }),
      });
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "delivered" } : o));
        setConfirmDeliverId(null);
        setExpandedId(null);
      }
    } finally {
      setDeliveringId(null);
    }
  };

  const handlePaymentMethodChange = (orderId: number, method: string) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, paymentMethod: method } : o));
  };

  const todayStr = new Date().toLocaleDateString("fr-CA");
  const isToday = (dateStr: string) => new Date(dateStr).toLocaleDateString("fr-CA") === todayStr;

  const activeOrders = orders.filter(o => o.status === "on-the-way" || o.status === "preparing");
  const deliveredOrders = orders.filter(o => o.status === "delivered");
  const cancelledOrders = orders.filter(o => o.status === "rejected");

  // Bugünkü tahsilat kartı için sadece bugün teslim edilenler
  const todayDeliveredOrders = deliveredOrders.filter(o => isToday(o.createdAt));

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatCurrency = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);

  const cashTotal = todayDeliveredOrders.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.totalPrice, 0);
  const cardTotal = todayDeliveredOrders.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.totalPrice, 0);
  const grandTotal = cashTotal + cardTotal;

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

      {/* Restoran kapalı uyarısı */}
      {restaurantOpen === false && (
        <div className="sticky top-[65px] z-50 max-w-lg mx-auto px-4 pt-2">
          <div className="bg-red-500 text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg shadow-red-500/30">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-sm">Restoran Şu An Kapalı</p>
              <p className="text-xs text-red-100">Çalışma saatleri dışında — yeni sipariş alınamaz</p>
            </div>
          </div>
        </div>
      )}

      {/* Yeni sipariş uyarısı */}
      {newOrderAlert && (
        <div className="sticky top-[65px] z-50 max-w-lg mx-auto px-4 pt-2">
          <div className="bg-primary text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg animate-bounce">
            <Bell className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-bold text-sm">Yeni Sipariş Hazır!</p>
              <p className="text-xs opacity-90">Teslimat için yola çıkın.</p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Kazanç Özeti */}
        {todayDeliveredOrders.length > 0 && (
          <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
            <p className="text-xs font-bold text-muted-foreground uppercase mb-3 tracking-wide">Bugünkü Tahsilat</p>
            <div className="flex items-end justify-between mb-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Toplam</p>
                <p className="text-3xl font-black text-foreground">{formatCurrency(grandTotal)}</p>
              </div>
              <p className="text-xs text-muted-foreground pb-1">{todayDeliveredOrders.length} teslimat</p>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="bg-green-50 dark:bg-green-950/30 rounded-xl px-3 py-2.5 border border-green-200 dark:border-green-800">
                <p className="text-xs font-semibold text-green-700 dark:text-green-400 mb-1">💵 Nakit</p>
                <p className="text-base font-black text-green-800 dark:text-green-300">{formatCurrency(cashTotal)}</p>
              </div>
              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-xl px-3 py-2.5 border border-blue-200 dark:border-blue-800">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">💳 Kart</p>
                <p className="text-base font-black text-blue-800 dark:text-blue-300">{formatCurrency(cardTotal)}</p>
              </div>
            </div>
            {cashSummary && (() => {
              const allClear = cashSummary.pendingCash === 0 && cashSummary.pendingCard === 0;
              const hadActivity = cashSummary.cashCollected > 0 || cashSummary.cardCollected > 0 || cashSummary.cashEarned > 0 || cashSummary.cardEarned > 0;
              return (
                <>
                  {cashSummary.pendingCash > 0 && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl px-3 py-2.5 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">💵 Kalan Nakit</p>
                        {cashSummary.cashCollected > 0 && (
                          <p className="text-xs text-amber-600/70 dark:text-amber-500 mt-0.5">
                            {formatCurrency(cashSummary.cashCollected)} tahsil edildi, {formatCurrency(cashSummary.cashEarned)} toplam
                          </p>
                        )}
                      </div>
                      <p className="text-base font-black text-amber-700 dark:text-amber-400">{formatCurrency(cashSummary.pendingCash)}</p>
                    </div>
                  )}
                  {cashSummary.pendingCard > 0 && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl px-3 py-2.5 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">💳 Kalan Kart Slipleri</p>
                        {cashSummary.cardCollected > 0 && (
                          <p className="text-xs text-amber-600/70 dark:text-amber-500 mt-0.5">
                            {formatCurrency(cashSummary.cardCollected)} tahsil edildi, {formatCurrency(cashSummary.cardEarned)} toplam
                          </p>
                        )}
                      </div>
                      <p className="text-base font-black text-amber-700 dark:text-amber-400">{formatCurrency(cashSummary.pendingCard)}</p>
                    </div>
                  )}
                  {allClear && hadActivity && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl px-3 py-2.5 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ Kalan Bakiye</p>
                      <p className="text-base font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(0)}</p>
                    </div>
                  )}
                </>
              );
            })()}

            {/* Bilgi: Tüm zamanlar toplam tahsilat */}
            {cashSummary && (cashSummary.totalCashCollected > 0 || cashSummary.totalCardCollected > 0) && (
              <div className="mt-3 pt-3 border-t border-border/50">
                <p className="text-xs text-muted-foreground font-semibold mb-2 uppercase tracking-wide">Geçmiş Tahsilatlar (Bilgi)</p>
                <div className="flex gap-3 text-xs">
                  {cashSummary.totalCashCollected > 0 && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      💵 <span className="font-semibold">{formatCurrency(cashSummary.totalCashCollected)}</span> nakit
                    </span>
                  )}
                  {cashSummary.totalCardCollected > 0 && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      💳 <span className="font-semibold">{formatCurrency(cashSummary.totalCardCollected)}</span> kart
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-primary">{activeOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Aktif</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-green-600">{deliveredOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Teslim</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-destructive">{cancelledOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">İptal/Red</p>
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
                  onDeliverRequest={() => setConfirmDeliverId(order.id)}
                  onDepartRequest={() => handleDepart(order.id)}
                  formatTime={formatTime}
                  formatCurrency={formatCurrency}
                  statusLabel={STATUS_LABELS}
                  statusColor={STATUS_COLORS}
                  showReject={order.status === "on-the-way" && !order.pendingCourierRejection}
                  showDeliver={order.status === "on-the-way" && !order.pendingCourierRejection}
                  showDepart={order.status === "preparing" && !order.pendingCourierRejection}
                  departing={departingId === order.id}
                />
              ))}
            </div>
          )}
        </section>

        {/* Teslim Edildi */}
        {deliveredOrders.length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              Teslim Edildi
              <span className="ml-auto text-xs font-semibold text-green-600 bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full">{deliveredOrders.length}</span>
            </h2>
            <div className="space-y-2">
              {deliveredOrders.slice(0, 10).map(order => (
                <PastOrderCard key={order.id} order={order} formatTime={formatTime} formatCurrency={formatCurrency} variant="delivered" onPaymentMethodChange={handlePaymentMethodChange} />
              ))}
            </div>
          </section>
        )}

        {/* İptal / Reddedildi */}
        {cancelledOrders.length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <XCircle className="w-4 h-4 text-destructive" />
              İptal / Reddedildi
              <span className="ml-auto text-xs font-semibold text-destructive bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded-full">{cancelledOrders.length}</span>
            </h2>
            <div className="space-y-2">
              {cancelledOrders.slice(0, 10).map(order => (
                <PastOrderCard key={order.id} order={order} formatTime={formatTime} formatCurrency={formatCurrency} variant="cancelled" />
              ))}
            </div>
          </section>
        )}

        <p className="text-center text-xs text-muted-foreground pb-4">
          Son güncelleme: {lastUpdated.toLocaleTimeString("tr-TR")}
        </p>
      </div>

      {/* Deliver Confirmation Modal */}
      {confirmDeliverId !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
          <div className="bg-card w-full max-w-sm rounded-3xl border border-border shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-emerald-500/10 rounded-2xl flex items-center justify-center">
                <CheckCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Teslim Edildi mi?</h3>
                <p className="text-sm text-muted-foreground">#{confirmDeliverId} numaralı sipariş</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mb-5">
              Siparişi müşteriye teslim ettiğinizi onaylıyor musunuz? Bu işlem geri alınamaz.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDeliverId(null)}
                className="flex-1 py-3 font-bold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
              >
                Vazgeç
              </button>
              <button
                onClick={() => handleDeliver(confirmDeliverId!)}
                disabled={deliveringId !== null}
                className="flex-2 flex-1 py-3 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-70 flex items-center justify-center gap-2"
              >
                <CheckCheck className="w-4 h-4" />
                {deliveringId !== null ? "Kaydediliyor..." : "Evet, Teslim Edildi"}
              </button>
            </div>
          </div>
        </div>
      )}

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
            <p className="text-sm text-muted-foreground mb-3">
              Bu siparişi reddederseniz sipariş tekrar atanmayı bekleyecek. Emin misiniz?
            </p>
            <div className="mb-5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                Red Nedeni <span className="font-normal">(isteğe bağlı)</span>
              </label>
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Örn: Araç arızalandı, bölge dışında..."
                rows={3}
                className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-destructive/30 focus:border-destructive/50"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { setConfirmRejectId(null); setRejectReason(""); }}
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

function PastOrderCard({
  order,
  formatTime,
  formatCurrency,
  variant,
  onPaymentMethodChange,
}: {
  order: Order;
  formatTime: (s: string) => string;
  formatCurrency: (n: number) => string;
  variant: "delivered" | "cancelled";
  onPaymentMethodChange?: (id: number, method: string) => void;
}) {
  const isDelivered = variant === "delivered";
  const [toggling, setToggling] = useState(false);

  const handleTogglePayment = async () => {
    if (toggling) return;
    const newMethod = order.paymentMethod === "cash" ? "card" : "cash";
    setToggling(true);
    try {
      const res = await fetch(`${API}/orders/${order.id}/payment-method`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: newMethod }),
      });
      if (res.ok) {
        onPaymentMethodChange?.(order.id, newMethod);
      }
    } catch {}
    finally { setToggling(false); }
  };

  return (
    <div className={`bg-card rounded-xl border p-3 flex flex-col gap-1.5 ${isDelivered ? "border-green-200 dark:border-green-900/40" : "border-red-200 dark:border-red-900/40"}`}>
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm text-foreground">#{order.id}</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isDelivered ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-destructive dark:bg-red-900/30"}`}>
          {isDelivered ? "✓ Teslim" : "✕ İptal"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2 leading-tight">{order.deliveryAddress}</p>
      <div className="flex items-center justify-between mt-0.5">
        <span className="text-xs font-bold text-foreground">{formatCurrency(order.totalPrice)}</span>
        <div className="flex items-center gap-1.5">
          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-md ${order.paymentMethod === "cash" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"}`}>
            {order.paymentMethod === "cash" ? "Nakit" : "Kart"}
          </span>
          {isDelivered && onPaymentMethodChange && (
            <button
              onClick={handleTogglePayment}
              disabled={toggling}
              title={order.paymentMethod === "cash" ? "Kart ile ödendi olarak değiştir" : "Nakit ile ödendi olarak değiştir"}
              className="flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-secondary hover:bg-orange-100 hover:text-orange-700 dark:hover:bg-orange-900/30 dark:hover:text-orange-400 text-muted-foreground transition-colors disabled:opacity-50"
            >
              {toggling ? <RefreshCw className="w-3 h-3 animate-spin" /> : <ArrowLeftRight className="w-3 h-3" />}
              {order.paymentMethod === "cash" ? "→ Kart" : "→ Nakit"}
            </button>
          )}
          <span className="text-xs text-muted-foreground">{formatTime(order.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

type OrderCardProps = {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  onRejectRequest: () => void;
  onDeliverRequest: () => void;
  onDepartRequest: () => void;
  formatTime: (s: string) => string;
  formatCurrency: (n: number) => string;
  statusLabel: Record<string, string>;
  statusColor: Record<string, string>;
  showReject: boolean;
  showDeliver: boolean;
  showDepart: boolean;
  departing: boolean;
};

function OrderCard({ order, expanded, onToggle, onRejectRequest, onDeliverRequest, onDepartRequest, formatTime, formatCurrency, statusLabel, statusColor, showReject, showDeliver, showDepart, departing }: OrderCardProps) {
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
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-foreground">#{order.id}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusColor[order.status]}`}>
                  {statusLabel[order.status]}
                </span>
                {order.pendingCourierRejection && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 animate-pulse">
                    ⏳ Red Beklemede
                  </span>
                )}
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
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.deliveryAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary text-white font-bold rounded-xl text-sm hover:bg-primary/90 active:scale-95 transition-all"
            >
              <Navigation className="w-4 h-4" />
              Haritada Gör
            </a>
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

          {/* Action buttons */}
          {(showDeliver || showReject || showDepart) && (
            <div className="flex gap-2 pt-1">
              {showDepart && (
                <button
                  onClick={onDepartRequest}
                  disabled={departing}
                  className="flex-1 py-3 bg-primary text-white font-bold rounded-xl hover:bg-primary/90 active:scale-95 transition-all text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-70"
                >
                  <Navigation className="w-4 h-4" />
                  {departing ? "Kaydediliyor..." : "Yola Çıkıyorum"}
                </button>
              )}
              {showDeliver && (
                <button
                  onClick={onDeliverRequest}
                  className="flex-1 py-3 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 active:scale-95 transition-all text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <CheckCheck className="w-4 h-4" />
                  Teslim Edildi
                </button>
              )}
              {showReject && (
                <button
                  onClick={onRejectRequest}
                  className="flex-1 py-3 border border-destructive/40 text-destructive font-bold rounded-xl hover:bg-destructive/10 transition-colors text-sm"
                >
                  Reddet
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
