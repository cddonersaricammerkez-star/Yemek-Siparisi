import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck, LogOut, Settings, Globe, ExternalLink,
  PanelLeftClose, PanelLeftOpen, LayoutDashboard,
  BarChart3, RefreshCw, Loader2, TrendingUp, Package,
  Truck, Utensils, Smartphone, AlertTriangle, CheckCircle2,
  Clock, XCircle, ChevronDown, ChevronUp, ShoppingBag
} from "lucide-react";

const API = "/api";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const SUPER_HEADER = { "x-super-admin": "true" };

type Period = "today" | "week" | "month" | "year" | "all";
type Tab = "masa" | "salonPaket" | "musteriApp" | "kurye";

type OrderItem = { name: string; quantity: number; price: number; options?: string[]; note?: string };

type Order = {
  id: number;
  dailyNumber: number | null;
  monthlyNumber: number | null;
  phoneNumber: string;
  restaurantId: number;
  restaurantName: string;
  courierId: number | null;
  courierName: string | null;
  items: OrderItem[];
  deliveryAddress: string;
  note: string | null;
  paymentMethod: string;
  totalPrice: string | number;
  status: string;
  rejectionReason: string | null;
  orderType: string;
  tableNumber: number | null;
  waiterName: string | null;
  acceptedAt: string | null;
  departedAt: string | null;
  deliveredAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
};

type Stats = {
  total: number;
  delivered: number;
  rejected: number;
  active: number;
  revenue: number;
  totalRevenue: number;
};

type CategoryData = { stats: Stats; orders: Order[] };

type ReportData = {
  period: string;
  restaurantId: number | null;
  restaurants: { id: number; name: string }[];
  masa: CategoryData;
  salonPaket: CategoryData;
  musteriApp: CategoryData;
  kurye: CategoryData;
};

const PERIOD_LABELS: Record<Period, string> = {
  today: "Bugün",
  week: "Bu Hafta (7 Gün)",
  month: "Bu Ay",
  year: "Bu Yıl",
  all: "Tüm Zamanlar",
};

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  pending:    { label: "Bekliyor",   cls: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" },
  preparing:  { label: "Hazırlanıyor", cls: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  salon_open: { label: "Masa Açık",  cls: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400" },
  "on-the-way": { label: "Yolda",   cls: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  delivered:  { label: "Teslim Edildi", cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  rejected:   { label: "İptal/Red", cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" },
};

const PAY_MAP: Record<string, string> = {
  cash: "Nakit",
  card: "Kart",
  online: "Online",
};

function fmtPrice(v: string | number) {
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}

function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string | number; sub?: string; color: string }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex items-start gap-3">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground font-medium">{label}</p>
        <p className="text-xl font-bold text-foreground leading-tight">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function OrderRow({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const st = STATUS_MAP[order.status] ?? { label: order.status, cls: "bg-muted text-muted-foreground" };
  const itemCount = order.items?.reduce((s, i) => s + i.quantity, 0) ?? 0;

  return (
    <>
      <tr
        className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <td className="px-3 py-3 text-xs text-muted-foreground font-mono">
          #{order.monthlyNumber ?? order.dailyNumber ?? order.id}
        </td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{order.restaurantName}</td>
        <td className="px-3 py-3 text-xs">
          {order.tableNumber ? `Masa ${order.tableNumber}` : order.phoneNumber || "—"}
        </td>
        <td className="px-3 py-3">
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>
            {st.label}
          </span>
        </td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{PAY_MAP[order.paymentMethod] ?? order.paymentMethod}</td>
        <td className="px-3 py-3 text-sm font-bold text-foreground">{fmtPrice(order.totalPrice)}</td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{fmtDate(order.createdAt)}</td>
        <td className="px-3 py-3 text-muted-foreground">
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </td>
      </tr>
      {open && (
        <tr className="bg-muted/20 border-b border-border">
          <td colSpan={8} className="px-4 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-semibold text-foreground mb-2">Sipariş Kalemleri</p>
                <div className="space-y-1">
                  {order.items?.map((it, i) => (
                    <div key={i} className="flex justify-between gap-2">
                      <span className="text-muted-foreground">{it.quantity}× {it.name}{it.options?.length ? ` (${it.options.join(", ")})` : ""}</span>
                      <span className="font-semibold">{fmtPrice(it.price * it.quantity)}</span>
                    </div>
                  ))}
                </div>
                {order.note && <p className="mt-2 text-muted-foreground italic">Not: {order.note}</p>}
              </div>
              <div className="space-y-1.5">
                {order.deliveryAddress && <p><span className="text-muted-foreground">Adres: </span>{order.deliveryAddress}</p>}
                {order.courierName && <p><span className="text-muted-foreground">Kurye: </span>{order.courierName}</p>}
                {order.waiterName && <p><span className="text-muted-foreground">Garson: </span>{order.waiterName}</p>}
                {order.acceptedAt && <p><span className="text-muted-foreground">Kabul: </span>{fmtDate(order.acceptedAt)}</p>}
                {order.departedAt && <p><span className="text-muted-foreground">Yola Çıktı: </span>{fmtDate(order.departedAt)}</p>}
                {order.deliveredAt && <p><span className="text-muted-foreground">Teslim: </span>{fmtDate(order.deliveredAt)}</p>}
                {order.rejectedAt && <p><span className="text-muted-foreground">İptal: </span>{fmtDate(order.rejectedAt)}</p>}
                {order.rejectionReason && <p><span className="text-muted-foreground">İptal Sebebi: </span>{order.rejectionReason}</p>}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function CategorySection({ data, tab }: { data: CategoryData; tab: Tab }) {
  const [showAll, setShowAll] = useState(false);
  const { stats, orders } = data;
  const visible = showAll ? orders : orders.slice(0, 50);

  const icons: Record<Tab, React.ReactNode> = {
    masa: <Utensils className="w-5 h-5" />,
    salonPaket: <ShoppingBag className="w-5 h-5" />,
    musteriApp: <Smartphone className="w-5 h-5" />,
    kurye: <Truck className="w-5 h-5" />,
  };

  const deliveryRate = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={<TrendingUp className="w-5 h-5" />}  label="Toplam Sipariş" value={stats.total}      color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
        <StatCard icon={<CheckCircle2 className="w-5 h-5" />} label="Teslim Edildi"  value={stats.delivered}  color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" />
        <StatCard icon={<XCircle className="w-5 h-5" />}     label="İptal / Red"    value={stats.rejected}   color="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" />
        <StatCard icon={<Clock className="w-5 h-5" />}       label="Aktif"          value={stats.active}     color="bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400" />
        <StatCard icon={<TrendingUp className="w-5 h-5" />}  label="Teslim Cirosu"  value={fmtPrice(stats.revenue)}     sub={`${deliveryRate}% teslim oranı`} color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" />
        <StatCard icon={<Package className="w-5 h-5" />}     label="Toplam Ciro"   value={fmtPrice(stats.totalRevenue)} sub="iptaller dahil" color="bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400" />
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
          <AlertTriangle className="w-8 h-8 opacity-40" />
          <p className="text-sm">Bu dönem için kayıt bulunamadı</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-sm font-semibold text-foreground">{stats.total} sipariş listeleniyor</p>
            {orders.length > 50 && (
              <button onClick={() => setShowAll(v => !v)} className="text-xs text-primary hover:underline">
                {showAll ? "Az göster" : `Tümünü göster (${orders.length})`}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs">
                  <th className="px-3 py-2.5 text-left font-semibold">No</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Restoran</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Müşteri</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Durum</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Ödeme</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Tutar</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Tarih</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {visible.map(o => <OrderRow key={o.id} order={o} />)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const [, navigate] = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [period, setPeriod] = useState<Period>("today");
  const [restaurantId, setRestaurantId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<Tab>("masa");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const toggleSidebar = () => {
    setCollapsed(prev => { const next = !prev; localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0"); return next; });
  };

  const fetchReport = useCallback(async (p: Period, rId: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period: p });
      if (rId !== "all") params.set("restaurantId", rId);
      const res = await fetch(`${API}/orders/super-report?${params}`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error("Sunucu hatası");
      const json = await res.json();
      setData(json);
    } catch {
      toast({ title: "Rapor yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReport(period, restaurantId); }, [period, restaurantId, fetchReport]);

  const tabs: { key: Tab; label: string; icon: React.ReactNode; color: string }[] = [
    { key: "masa",       label: "Masa Müşterileri",           icon: <Utensils className="w-4 h-4" />,    color: "text-teal-600" },
    { key: "salonPaket", label: "Salon Paket",                icon: <ShoppingBag className="w-4 h-4" />, color: "text-blue-600" },
    { key: "musteriApp", label: "Müşteri Uygulaması",         icon: <Smartphone className="w-4 h-4" />,  color: "text-purple-600" },
    { key: "kurye",      label: "Kurye Teslimatları",          icon: <Truck className="w-4 h-4" />,       color: "text-orange-600" },
  ];

  const activeData = data ? data[activeTab] : null;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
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
          <button onClick={toggleSidebar} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0" title={collapsed ? "Menüyü Aç" : "Menüyü Kapat"}>
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1">
          <div onClick={() => navigate("/")} title="Restoranlar" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Restoranlar"}
          </div>
          <div title="Raporlar" className={`flex items-center rounded-xl bg-sidebar-accent text-white text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <BarChart3 className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Raporlar"}
          </div>
          <div onClick={() => navigate("/settings")} title="Ayarlar" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <Settings className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Ayarlar"}
          </div>
          <a href={`https://${PROD}`} target="_blank" rel="noopener noreferrer" title="Canlı Site" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all no-underline ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <Globe className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <><span>Canlı Site</span><ExternalLink className="w-3 h-3 ml-auto" /></>}
          </a>
        </nav>
        <div className="px-2 py-4 border-t border-sidebar-border">
          <button onClick={() => { logout(); navigate("/login"); }} title="Çıkış Yap" className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Çıkış Yap"}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-6 transition-all duration-300 min-w-0`}>
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-start justify-between mb-6 flex-wrap gap-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><BarChart3 className="w-6 h-6 text-primary" /> Sipariş Raporları</h1>
              <p className="text-muted-foreground text-sm mt-1">Tüm restoranların sipariş verileri — yalnızca administrator erişimi</p>
            </div>
            <button onClick={() => fetchReport(period, restaurantId)} disabled={loading} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted hover:bg-muted/70 text-sm font-semibold transition-colors disabled:opacity-60">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Yenile
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-6">
            {/* Period */}
            <div className="flex bg-muted rounded-xl p-1 gap-1 flex-wrap">
              {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${period === p ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {PERIOD_LABELS[p]}
                </button>
              ))}
            </div>
            {/* Restaurant filter */}
            {data && data.restaurants.length > 1 && (
              <select
                value={restaurantId}
                onChange={e => setRestaurantId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-border bg-card text-sm text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="all">Tüm Restoranlar</option>
                {data.restaurants.map(r => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
              </select>
            )}
          </div>

          {/* Overall summary */}
          {data && !loading && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              {tabs.map(t => {
                const s = data[t.key].stats;
                return (
                  <div key={t.key} onClick={() => setActiveTab(t.key)} className={`bg-card border rounded-2xl p-4 cursor-pointer transition-all hover:shadow-md ${activeTab === t.key ? "border-primary shadow-sm" : "border-border"}`}>
                    <div className="flex items-center gap-2 mb-2">
                      <span className={t.color}>{t.icon}</span>
                      <span className="text-xs font-semibold text-foreground">{t.label}</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground">{s.total}</p>
                    <p className="text-xs text-muted-foreground">{fmtPrice(s.revenue)} gelir</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab selector */}
          <div className="flex gap-2 mb-5 border-b border-border pb-3 flex-wrap">
            {tabs.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === t.key ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/70"}`}
              >
                {t.icon}
                {t.label}
                {data && <span className={`text-xs font-bold ml-1 ${activeTab === t.key ? "opacity-80" : ""}`}>({data[t.key].stats.total})</span>}
              </button>
            ))}
          </div>

          {/* Content */}
          {loading && (
            <div className="flex items-center justify-center py-24">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          )}
          {!loading && activeData && (
            <CategorySection data={activeData} tab={activeTab} />
          )}
        </div>
      </main>
    </div>
  );
}
