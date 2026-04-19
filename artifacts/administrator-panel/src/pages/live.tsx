import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import {
  ShieldCheck, LogOut, Settings,
  PanelLeftClose, PanelLeftOpen, LayoutDashboard,
  BarChart3, Archive, Megaphone, Activity, FileSearch,
  RefreshCw, Loader2, Clock, Store, Utensils,
  Truck, Smartphone, ShoppingBag, Package, CheckCircle2,
  AlertTriangle, Wifi, WifiOff, ChevronDown, ChevronUp,
  Timer, User, MapPin, Phone, Filter, X, Trash2,
} from "lucide-react";

const API = "/api";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const SUPER_HEADER = { "x-super-admin": "true" };
const REFRESH_MS = 30_000;

type OrderItem = { name: string; quantity: number; price: number; options?: string[]; note?: string };
type Order = {
  id: number; dailyNumber: number | null; monthlyNumber: number | null;
  phoneNumber: string; restaurantId: number; restaurantName: string;
  courierId: number | null; courierName: string | null; items: OrderItem[];
  deliveryAddress: string; note: string | null; paymentMethod: string;
  totalPrice: string | number; status: string;
  orderType: string; tableNumber: number | null; waiterName: string | null;
  acceptedAt: string | null; departedAt: string | null; createdAt: string;
};

const STATUS_MAP: Record<string, { label: string; bg: string; dot: string; ring: string }> = {
  pending:      { label: "Bekliyor",      bg: "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300",     dot: "bg-amber-500",   ring: "ring-amber-400/30" },
  preparing:    { label: "Hazırlanıyor",  bg: "bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300",         dot: "bg-blue-500",    ring: "ring-blue-400/30" },
  salon_open:   { label: "Masa Açık",     bg: "bg-teal-100 dark:bg-teal-900/30 text-teal-800 dark:text-teal-300",         dot: "bg-teal-500",    ring: "ring-teal-400/30" },
  "on-the-way": { label: "Yolda",         bg: "bg-orange-100 dark:bg-orange-900/30 text-orange-800 dark:text-orange-300", dot: "bg-orange-500",  ring: "ring-orange-400/30" },
};

const TYPE_ICON: Record<string, React.ReactNode> = {
  masa:       <Utensils className="w-3.5 h-3.5" />,
  salon:      <ShoppingBag className="w-3.5 h-3.5" />,
  delivery:   <Truck className="w-3.5 h-3.5" />,
  counter:    <ShoppingBag className="w-3.5 h-3.5" />,
};
const PAY_MAP: Record<string, string> = { cash: "Nakit", card: "Kart", online: "Online" };

function elapsed(from: string): string {
  const ms = Date.now() - new Date(from).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m}dk`;
  return `${Math.floor(m / 60)}sa ${m % 60}dk`;
}
function elapsedMin(from: string): number {
  return Math.floor((Date.now() - new Date(from).getTime()) / 60000);
}
function fmtPrice(v: string | number) {
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}

function OrderCard({ order, onDelete }: { order: Order; onDelete: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const st = STATUS_MAP[order.status] ?? { label: order.status, bg: "bg-muted text-muted-foreground", dot: "bg-muted-foreground", ring: "" };
  const mins = elapsedMin(order.createdAt);
  const urgent = mins >= 15;
  const veryUrgent = mins >= 30;

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirming) { setConfirming(true); return; }
    setDeleting(true);
    try {
      await fetch(`${API}/orders/${order.id}`, { method: "DELETE", headers: SUPER_HEADER });
      onDelete(order.id);
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <div className={`rounded-2xl border ${veryUrgent ? "border-red-300 dark:border-red-700 bg-red-50/60 dark:bg-red-950/20" : urgent ? "border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20" : "border-border bg-card"} overflow-hidden transition-all`}>
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
        onClick={() => { setConfirming(false); setOpen(o => !o); }}
      >
        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${st.dot} animate-pulse`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono font-bold text-muted-foreground">
              #{order.monthlyNumber ?? order.dailyNumber ?? order.id}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${st.bg}`}>{st.label}</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {TYPE_ICON[order.orderType] ?? <Package className="w-3.5 h-3.5" />}
              {order.orderType === "delivery" ? "Teslimat" : order.orderType === "masa" || order.tableNumber ? `Masa ${order.tableNumber}` : "Salon"}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
            <span className="text-xs text-muted-foreground truncate max-w-[180px]">
              {order.phoneNumber || (order.tableNumber ? `Masa ${order.tableNumber}` : "—")}
            </span>
            <span className="text-sm font-bold text-foreground">{fmtPrice(order.totalPrice)}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <div className={`flex items-center gap-1 text-xs font-semibold ${veryUrgent ? "text-red-600" : urgent ? "text-amber-600" : "text-muted-foreground"}`}>
            <Timer className="w-3 h-3" /> {elapsed(order.createdAt)}
          </div>
          <span className="text-[10px] text-muted-foreground">{PAY_MAP[order.paymentMethod] ?? order.paymentMethod}</span>
        </div>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className={`flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
            confirming
              ? "bg-red-500 text-white hover:bg-red-600"
              : "text-muted-foreground/50 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
          }`}
        >
          {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
          {confirming && <span>Sil?</span>}
        </button>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
      </div>

      {open && (
        <div className="border-t border-border px-4 py-3 space-y-2.5 bg-muted/20">
          {order.items?.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Ürünler</p>
              <div className="space-y-1">
                {order.items.map((it, i) => (
                  <div key={i} className="flex justify-between text-xs gap-2">
                    <span className="text-muted-foreground">{it.quantity}× {it.name}{it.options?.length ? ` (${it.options.join(", ")})` : ""}</span>
                    <span className="font-semibold text-foreground flex-shrink-0">{fmtPrice(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {order.deliveryAddress && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{order.deliveryAddress}</span>}
            {order.courierName && <span className="flex items-center gap-1"><Truck className="w-3 h-3" />{order.courierName}</span>}
            {order.waiterName && <span className="flex items-center gap-1"><User className="w-3 h-3" />{order.waiterName}</span>}
            {order.note && <span className="italic">Not: {order.note}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function RestaurantBlock({ name, id, orders, onDelete }: { name: string; id: number; orders: Order[]; onDelete: (id: number) => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const pending = orders.filter(o => o.status === "pending").length;
  const preparing = orders.filter(o => o.status === "preparing").length;
  const onTheWay = orders.filter(o => o.status === "on-the-way").length;
  const salonOpen = orders.filter(o => o.status === "salon_open").length;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div
        className="flex items-center gap-3 px-5 py-4 border-b border-border cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setCollapsed(c => !c)}
      >
        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Store className="w-4.5 h-4.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-foreground text-sm">{name}</p>
          <p className="text-[10px] text-muted-foreground">ID: {id}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {pending > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">{pending} bekliyor</span>}
          {preparing > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">{preparing} hazırl.</span>}
          {onTheWay > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400">{onTheWay} yolda</span>}
          {salonOpen > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400">{salonOpen} masa</span>}
          <span className="text-xs font-semibold text-muted-foreground ml-1">({orders.length})</span>
        </div>
        {collapsed ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
      </div>
      {!collapsed && (
        <div className="p-4 space-y-3">
          {orders.map(o => <OrderCard key={o.id} order={o} onDelete={onDelete} />)}
        </div>
      )}
    </div>
  );
}

export default function LivePage() {
  const [, navigate] = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState(REFRESH_MS / 1000);
  const [online, setOnline] = useState(navigator.onLine);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterRestaurant, setFilterRestaurant] = useState<string>("all");

  const handleLogout = () => { logout(); navigate("/login"); };
  const toggleSidebar = () => {
    setCollapsed(prev => { const n = !prev; localStorage.setItem(SIDEBAR_KEY, n ? "1" : "0"); return n; });
  };

  const handleDeleteOrder = (orderId: number) => {
    setOrders(prev => prev.filter(o => o.id !== orderId));
  };

  const fetchActive = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/orders/super-report?period=today`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const allOrders: Order[] = [
        ...(data.masa?.orders || []),
        ...(data.salonPaket?.orders || []),
        ...(data.musteriApp?.orders || []),
        ...(data.kurye?.orders || []),
      ];
      const active = allOrders.filter(o => !["delivered", "rejected"].includes(o.status));
      setOrders(active);
      setLastRefresh(new Date());
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchActive(); }, [fetchActive]);

  useEffect(() => {
    const interval = setInterval(fetchActive, REFRESH_MS);
    return () => clearInterval(interval);
  }, [fetchActive]);

  useEffect(() => {
    let timer: number;
    const reset = () => {
      setCountdown(REFRESH_MS / 1000);
      clearInterval(timer);
      timer = window.setInterval(() => setCountdown(c => Math.max(0, c - 1)), 1000);
    };
    reset();
    const interval = setInterval(reset, REFRESH_MS);
    return () => { clearInterval(interval); clearInterval(timer); };
  }, []);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);

  const filteredOrders = orders.filter(o => {
    if (filterStatus !== "all" && o.status !== filterStatus) return false;
    if (filterRestaurant !== "all" && String(o.restaurantId) !== filterRestaurant) return false;
    return true;
  });

  const restaurants = Array.from(
    new Map(orders.map(o => [String(o.restaurantId), { id: o.restaurantId, name: o.restaurantName }])).entries()
  ).map(([, v]) => v);

  const grouped = filteredOrders.reduce<Record<string, { id: number; name: string; orders: Order[] }>>((acc, o) => {
    const k = String(o.restaurantId);
    if (!acc[k]) acc[k] = { id: o.restaurantId, name: o.restaurantName, orders: [] };
    acc[k].orders.push(o);
    return acc;
  }, {});

  const pendingCount = orders.filter(o => o.status === "pending").length;
  const preparingCount = orders.filter(o => o.status === "preparing").length;
  const onWayCount = orders.filter(o => o.status === "on-the-way").length;
  const salonCount = orders.filter(o => o.status === "salon_open").length;
  const urgentCount = orders.filter(o => elapsedMin(o.createdAt) >= 15).length;

  const sidebarItem = (label: string, icon: React.ReactNode, action: () => void, active = false) => (
    <div
      onClick={action}
      title={label}
      className={`flex items-center rounded-xl text-sm cursor-pointer transition-all ${
        active ? "bg-sidebar-accent text-white font-medium" : "text-slate-400 hover:text-white hover:bg-sidebar-accent"
      } ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
    >
      <span className="flex-shrink-0">{icon}</span>
      {!collapsed && label}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={`${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}>
        <div className={`flex items-center border-b border-sidebar-border ${collapsed ? "justify-center px-0 py-5" : "gap-3 px-4 py-5"}`}>
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-sm leading-tight">Administrator</p>
              <p className="text-slate-400 text-xs">muratsen</p>
            </div>
          )}
          <button onClick={toggleSidebar} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0">
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1">
          {sidebarItem("Restoranlar", <LayoutDashboard className="w-4 h-4" />, () => navigate("/"))}
          {sidebarItem("Canlı İzleme", <Activity className="w-4 h-4" />, () => navigate("/live"), true)}
          {sidebarItem("Veri İnceleme", <FileSearch className="w-4 h-4" />, () => navigate("/data-viewer"))}
          {sidebarItem("Duyurular", <Megaphone className="w-4 h-4" />, () => navigate("/announcements"))}
          {sidebarItem("Raporlar", <BarChart3 className="w-4 h-4" />, () => navigate("/reports"))}
          {sidebarItem("Yedek / Arşiv", <Archive className="w-4 h-4" />, () => navigate("/backup"))}
          {sidebarItem("Ayarlar", <Settings className="w-4 h-4" />, () => navigate("/settings"))}
        </nav>
        <div className="px-2 py-4 border-t border-sidebar-border">
          <button onClick={handleLogout} title="Çıkış Yap"
            className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Çıkış Yap"}
          </button>
        </div>
      </aside>

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 min-h-screen transition-all duration-300`}>
        <div className="max-w-5xl mx-auto p-6 space-y-6">

          {/* Header */}
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-500 to-emerald-600 flex items-center justify-center shadow-md shadow-green-500/20">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Canlı İzleme</h1>
                <p className="text-xs text-muted-foreground">Tüm restoranlar — aktif siparişler</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border ${online ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800" : "text-red-600 bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"}`}>
                {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {online ? "Bağlı" : "Bağlantı Yok"}
              </div>
              <div className="text-xs text-muted-foreground bg-muted/40 px-3 py-1.5 rounded-xl border border-border">
                <span className="font-semibold">{countdown}sn</span> sonra yenilenir
              </div>
              <button
                onClick={() => { fetchActive(); setCountdown(REFRESH_MS / 1000); }}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Yenile
              </button>
            </div>
          </div>

          {/* Stat pills */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: "Bekliyor", count: pendingCount, bg: "bg-amber-500", light: "bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800" },
              { label: "Hazırlanıyor", count: preparingCount, bg: "bg-blue-500", light: "bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800" },
              { label: "Yolda", count: onWayCount, bg: "bg-orange-500", light: "bg-orange-50 dark:bg-orange-950/30 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800" },
              { label: "Masa Açık", count: salonCount, bg: "bg-teal-500", light: "bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800" },
              { label: "Acil (≥15dk)", count: urgentCount, bg: "bg-red-500", light: "bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800" },
            ].map(s => (
              <div key={s.label} className={`rounded-2xl border p-4 flex items-center gap-3 ${s.light}`}>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${s.bg}`}>
                  <span className="text-white text-sm font-bold">{s.count}</span>
                </div>
                <span className="text-xs font-semibold leading-tight">{s.label}</span>
              </div>
            ))}
          </div>

          {/* Filters */}
          {(orders.length > 0) && (
            <div className="bg-card border border-border rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
              <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value)}
                className="text-sm border border-border rounded-xl px-3 py-1.5 bg-background text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="all">Tüm Durumlar</option>
                <option value="pending">Bekliyor</option>
                <option value="preparing">Hazırlanıyor</option>
                <option value="on-the-way">Yolda</option>
                <option value="salon_open">Masa Açık</option>
              </select>
              {restaurants.length > 1 && (
                <select
                  value={filterRestaurant}
                  onChange={e => setFilterRestaurant(e.target.value)}
                  className="text-sm border border-border rounded-xl px-3 py-1.5 bg-background text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="all">Tüm Restoranlar</option>
                  {restaurants.map(r => (
                    <option key={r.id} value={String(r.id)}>{r.name}</option>
                  ))}
                </select>
              )}
              {(filterStatus !== "all" || filterRestaurant !== "all") && (
                <button
                  onClick={() => { setFilterStatus("all"); setFilterRestaurant("all"); }}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-3.5 h-3.5" /> Temizle
                </button>
              )}
              <span className="ml-auto text-xs text-muted-foreground font-medium">{filteredOrders.length} aktif sipariş</span>
            </div>
          )}

          {/* Last refresh */}
          {lastRefresh && (
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Son güncelleme: {lastRefresh.toLocaleTimeString("tr-TR")}
            </p>
          )}

          {/* Content */}
          {loading && orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground">
              <Loader2 className="w-10 h-10 animate-spin opacity-40" />
              <p className="text-sm">Aktif siparişler yükleniyor...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground bg-card border border-border rounded-2xl">
              <CheckCircle2 className="w-12 h-12 opacity-20" />
              <div className="text-center">
                <p className="font-semibold text-foreground">Aktif sipariş yok</p>
                <p className="text-sm mt-1">
                  {filterStatus !== "all" || filterRestaurant !== "all"
                    ? "Bu filtreler için aktif sipariş bulunamadı"
                    : "Tüm restoranlar şu an boşta"}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.values(grouped).map(g => (
                <RestaurantBlock key={g.id} id={g.id} name={g.name} orders={g.orders} onDelete={handleDeleteOrder} />
              ))}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
