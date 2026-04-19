import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck, LogOut, Settings, Globe, ExternalLink,
  PanelLeftClose, PanelLeftOpen, LayoutDashboard,
  BarChart3, RefreshCw, Loader2, Archive,
  Truck, Utensils, Smartphone, AlertTriangle,
  Clock, XCircle, ChevronDown, ChevronUp, ShoppingBag,
  CalendarDays, Store, Filter, Printer, CheckCircle2,
  TrendingUp, Banknote, CreditCard, Wifi, Package,
  Users, MapPin, Table2, Activity, Receipt, Calculator,
  Building2, Minus, BadgePercent, Search, Hash, Map, X, FileSearch,
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";

const API = "/api";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const SUPER_HEADER = { "x-super-admin": "true" };

type Period = "today" | "week" | "month" | "year" | "custom" | "all";
type Tab = "masa" | "salonPaket" | "musteriApp" | "kurye";

type OrderItem = { name: string; quantity: number; price: number; options?: string[]; note?: string };
type Order = {
  id: number; dailyNumber: number | null; monthlyNumber: number | null;
  phoneNumber: string; restaurantId: number; restaurantName: string;
  courierId: number | null; courierName: string | null; items: OrderItem[];
  deliveryAddress: string; note: string | null; paymentMethod: string;
  totalPrice: string | number; status: string; rejectionReason: string | null;
  orderType: string; tableNumber: number | null; waiterName: string | null;
  acceptedAt: string | null; departedAt: string | null; deliveredAt: string | null;
  rejectedAt: string | null; createdAt: string;
};
type Stats = { total: number; delivered: number; rejected: number; active: number; revenue: number; totalRevenue: number };
type CategoryData = { stats: Stats; orders: Order[] };
type ReportData = {
  period: string; restaurantId: number | null;
  restaurants: { id: number; name: string; authorizedName: string | null; tcNumber: string | null; taxNumber: string | null }[];
  masa: CategoryData; salonPaket: CategoryData; musteriApp: CategoryData; kurye: CategoryData;
};
type SalonTable = {
  id: number; tableNumber: number | null; waiterName: string | null;
  items: OrderItem[]; totalPrice: string | number; createdAt: string; status: string;
};

type CommissionRate = {
  id: number;
  restaurantId: number | null;
  restaurantName: string | null;
  dailyFee: number;
  commissionPerOrder: number;
  effectiveFrom: string;
  note: string | null;
  createdAt: string;
};

type DayRow = {
  date: string; active: boolean;
  allOrders: number; deliveredApp: number;
  systemFee: number; commission: number; dayTotal: number;
  dailyFee?: number; commissionPerOrder?: number;
};
type RestaurantAccounting = {
  restaurantId: number; restaurantName: string;
  rows: DayRow[]; totalSystemFee: number; totalCommission: number;
  grandTotal: number; activeDays: number;
};
type AccountingData = {
  dateFrom: string; dateTo: string;
  dailyFee: number; commissionPerOrder: number;
  restaurants: RestaurantAccounting[];
};

const PERIOD_LABELS: Record<Period, string> = {
  today: "Bugün", week: "Son 7 Gün", month: "Bu Ay", year: "Bu Yıl", custom: "Özel Tarih", all: "Tüm Zamanlar",
};
const STATUS_MAP: Record<string, { label: string; cls: string; pCls: string }> = {
  pending:      { label: "Bekliyor",      cls: "bg-yellow-100 text-yellow-700",   pCls: "color:#92400e;background:#fef3c7" },
  preparing:    { label: "Hazırlanıyor",  cls: "bg-blue-100 text-blue-700",       pCls: "color:#1e40af;background:#dbeafe" },
  salon_open:   { label: "Masa Açık",     cls: "bg-teal-100 text-teal-700",       pCls: "color:#0f766e;background:#ccfbf1" },
  "on-the-way": { label: "Yolda",         cls: "bg-orange-100 text-orange-700",   pCls: "color:#c2410c;background:#ffedd5" },
  delivered:    { label: "Teslim Edildi", cls: "bg-emerald-100 text-emerald-700", pCls: "color:#065f46;background:#d1fae5" },
  rejected:     { label: "İptal/Red",     cls: "bg-red-100 text-red-700",         pCls: "color:#991b1b;background:#fee2e2" },
};
const PAY_MAP: Record<string, string> = { cash: "Nakit", card: "Kart", online: "Online" };
const PAY_COLORS: Record<string, string> = { cash: "#10b981", card: "#3b82f6", online: "#a855f7" };
const TYPE_COLORS = { masa: "#14b8a6", salonPaket: "#3b82f6", musteriApp: "#a855f7", kurye: "#f97316" };

function fmtPrice(v: string | number) {
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}
function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function fmtTime(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("tr-TR", { hour: "2-digit", minute: "2-digit" });
}
function todayStr() { return new Date().toISOString().slice(0, 10); }

// ─── KPI Card ───────────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, icon, gradient, textColor }: {
  label: string; value: string | number; sub?: string;
  icon: React.ReactNode; gradient: string; textColor: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 ${gradient} border border-white/10 shadow-sm`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-semibold uppercase tracking-wider opacity-75 ${textColor}`}>{label}</p>
          <p className={`text-2xl font-extrabold mt-1 leading-none ${textColor}`}>{value}</p>
          {sub && <p className={`text-xs mt-1.5 opacity-70 ${textColor}`}>{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-white/20 flex-shrink-0 ${textColor}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

// ─── Mini stat pill ─────────────────────────────────────────────────────────
function Pill({ label, value, cls }: { label: string; value: string | number; cls: string }) {
  return (
    <div className={`rounded-xl px-3 py-2 text-center ${cls}`}>
      <p className="text-base font-bold leading-tight">{value}</p>
      <p className="text-[10px] font-medium opacity-80 mt-0.5 leading-tight">{label}</p>
    </div>
  );
}

// ─── Category card ──────────────────────────────────────────────────────────
function CategoryCard({ title, icon, stats, color, onView }: {
  title: string; icon: React.ReactNode; stats: Stats; color: string; onView: () => void;
}) {
  const delivPct = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;
  return (
    <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className={`${color}`}>{icon}</span>
        <p className="font-bold text-sm text-foreground flex-1">{title}</p>
        <button onClick={onView} className="text-xs text-primary hover:underline font-medium">Detay →</button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Pill label="Toplam" value={stats.total} cls="bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300" />
        <Pill label="Teslim" value={stats.delivered} cls="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300" />
        <Pill label="İptal" value={stats.rejected} cls="bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400" />
      </div>
      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="text-muted-foreground">Teslim oranı</span>
          <span className="font-semibold text-foreground">{delivPct}%</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${delivPct}%` }} />
        </div>
      </div>
      <div className="flex justify-between items-center pt-1 border-t border-border">
        <span className="text-xs text-muted-foreground">Ciro</span>
        <span className="text-sm font-bold text-foreground">{fmtPrice(stats.revenue)}</span>
      </div>
    </div>
  );
}

// ─── Active table card ───────────────────────────────────────────────────────
function TableCard({ table }: { table: SalonTable }) {
  const [open, setOpen] = useState(false);
  const elapsed = Math.round((Date.now() - new Date(table.createdAt).getTime()) / 60000);
  const hours = Math.floor(elapsed / 60);
  const mins = elapsed % 60;
  const elapsedStr = hours > 0 ? `${hours}sa ${mins}dk` : `${mins}dk`;
  return (
    <div className="bg-card border border-teal-200 dark:border-teal-800 rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-teal-50 dark:bg-teal-950/30 cursor-pointer" onClick={() => setOpen(o => !o)}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-teal-500 text-white font-bold text-sm flex items-center justify-center">{table.tableNumber}</div>
          <div>
            <p className="text-sm font-bold text-foreground">Masa {table.tableNumber}</p>
            {table.waiterName && <p className="text-xs text-muted-foreground">{table.waiterName}</p>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-bold text-teal-700 dark:text-teal-400">{fmtPrice(table.totalPrice)}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end"><Clock className="w-3 h-3" />{elapsedStr}</p>
          </div>
          {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>
      {open && (
        <div className="px-4 py-3 space-y-1.5">
          {(table.items || []).map((it, i) => (
            <div key={i} className="flex justify-between text-xs">
              <span className="text-muted-foreground">{it.quantity}× {it.name}</span>
              <span className="font-semibold text-foreground">{fmtPrice(it.price * it.quantity)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Courier performance row ─────────────────────────────────────────────────
function CourierRow({ name, orders }: { name: string; orders: Order[] }) {
  const delivered = orders.filter(o => o.status === "delivered").length;
  const rejected = orders.filter(o => o.status === "rejected").length;
  const active = orders.filter(o => o.status !== "delivered" && o.status !== "rejected").length;
  const revenue = orders.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.totalPrice), 0);
  const rate = orders.length > 0 ? Math.round((delivered / orders.length) * 100) : 0;
  return (
    <tr className="border-b border-border hover:bg-muted/20 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center justify-center flex-shrink-0">
            {name.charAt(0).toUpperCase()}
          </div>
          <span className="text-sm font-semibold text-foreground">{name}</span>
        </div>
      </td>
      <td className="px-4 py-3 text-right text-sm font-bold text-foreground">{orders.length}</td>
      <td className="px-4 py-3 text-right text-sm text-emerald-600 font-semibold">{delivered}</td>
      <td className="px-4 py-3 text-right text-sm text-red-500 font-semibold">{rejected}</td>
      <td className="px-4 py-3 text-right text-sm text-yellow-600 font-semibold">{active}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${rate}%` }} />
          </div>
          <span className="text-xs text-muted-foreground w-8 text-right">{rate}%</span>
        </div>
      </td>
      <td className="px-4 py-3 text-right text-sm font-semibold text-foreground">{fmtPrice(revenue)}</td>
    </tr>
  );
}

// ─── Interactive order row ────────────────────────────────────────────────────
function OrderRow({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const st = STATUS_MAP[order.status] ?? { label: order.status, cls: "bg-muted text-muted-foreground", pCls: "" };
  return (
    <>
      <tr className="border-b border-border hover:bg-muted/30 cursor-pointer transition-colors" onClick={() => setOpen(o => !o)}>
        <td className="px-3 py-3 text-xs text-muted-foreground font-mono">#{order.monthlyNumber ?? order.dailyNumber ?? order.id}</td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{order.restaurantName}</td>
        <td className="px-3 py-3 text-xs">{order.tableNumber ? `Masa ${order.tableNumber}` : order.phoneNumber || "—"}</td>
        <td className="px-3 py-3"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${st.cls}`}>{st.label}</span></td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{PAY_MAP[order.paymentMethod] ?? order.paymentMethod}</td>
        <td className="px-3 py-3 text-sm font-bold text-foreground">{fmtPrice(order.totalPrice)}</td>
        <td className="px-3 py-3 text-xs text-muted-foreground">{fmtDate(order.createdAt)}</td>
        <td className="px-3 py-3 text-muted-foreground">{open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</td>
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

// ─── Category detail section ─────────────────────────────────────────────────
function CategorySection({ data }: { data: CategoryData }) {
  const [showAll, setShowAll] = useState(false);
  const { stats, orders } = data;
  const visible = showAll ? orders : orders.slice(0, 50);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Pill label="Toplam"       value={stats.total}           cls="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300" />
        <Pill label="Teslim"       value={stats.delivered}       cls="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300" />
        <Pill label="İptal/Red"    value={stats.rejected}        cls="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300" />
        <Pill label="Aktif"        value={stats.active}          cls="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300" />
        <Pill label="Teslim Cirosu" value={fmtPrice(stats.revenue)} cls="bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300" />
        <Pill label="Tüm Ciro"    value={fmtPrice(stats.totalRevenue)} cls="bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300" />
      </div>
      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
          <AlertTriangle className="w-8 h-8 opacity-40" /><p className="text-sm">Bu filtre için kayıt bulunamadı</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-sm font-semibold text-foreground">{stats.total} sipariş</p>
            {orders.length > 50 && (
              <button onClick={() => setShowAll(v => !v)} className="text-xs text-primary hover:underline font-medium">
                {showAll ? "İlk 50'yi göster" : `Tümünü göster (${orders.length})`}
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs">
                  <th className="px-3 py-2.5 text-left font-semibold">No</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Restoran</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Müşteri / Masa</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Durum</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Ödeme</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Tutar</th>
                  <th className="px-3 py-2.5 text-left font-semibold">Tarih</th>
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody>{visible.map(o => <OrderRow key={o.id} order={o} />)}</tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Print-only report ────────────────────────────────────────────────────────
function PrintReport({ data, tables, restaurantLabel, authorizedLabel, tcNumber, taxNumber, periodLabel }: {
  data: ReportData; tables: SalonTable[];
  restaurantLabel: string; authorizedLabel: string;
  tcNumber: string; taxNumber: string; periodLabel: string;
}) {
  const categories: { key: Tab; label: string }[] = [
    { key: "masa",       label: "Masa Müşterileri" },
    { key: "salonPaket", label: "Salon Paket" },
    { key: "musteriApp", label: "Müşteri Uygulaması" },
    { key: "kurye",      label: "Kurye Teslimatları" },
  ];

  const grandTotal    = data.masa.stats.total    + data.salonPaket.stats.total    + data.musteriApp.stats.total;
  const grandDel      = data.masa.stats.delivered + data.salonPaket.stats.delivered + data.musteriApp.stats.delivered;
  const grandRej      = data.masa.stats.rejected  + data.salonPaket.stats.rejected  + data.musteriApp.stats.rejected;
  const grandRev      = data.masa.stats.revenue   + data.salonPaket.stats.revenue   + data.musteriApp.stats.revenue;
  const grandTotalRev = data.masa.stats.totalRevenue + data.salonPaket.stats.totalRevenue + data.musteriApp.stats.totalRevenue;

  // Kurye özeti
  const courierMap: Record<string, Order[]> = {};
  [...data.kurye.orders].forEach(o => {
    if (o.courierName) {
      courierMap[o.courierName] = courierMap[o.courierName] || [];
      courierMap[o.courierName].push(o);
    }
  });

  // Ödeme dağılımı (tüm kategoriler)
  const allDelivered = [
    ...data.masa.orders, ...data.salonPaket.orders, ...data.musteriApp.orders
  ].filter(o => o.status === "delivered");
  const payCounts: Record<string, { count: number; total: number }> = {};
  allDelivered.forEach(o => {
    const k = o.paymentMethod;
    payCounts[k] = payCounts[k] || { count: 0, total: 0 };
    payCounts[k].count++;
    payCounts[k].total += Number(o.totalPrice);
  });

  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#111", fontSize: 11 }}>
      {/* Başlık */}
      <div style={{ borderBottom: "2px solid #FF5722", paddingBottom: 10, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            {authorizedLabel && (
              <div style={{ fontSize: 17, fontWeight: 700, color: "#FF5722" }}>{authorizedLabel}</div>
            )}
            {authorizedLabel && (tcNumber || taxNumber) && (
              <div style={{ fontSize: 10, color: "#555", marginTop: 2 }}>
                {tcNumber && <span>TC: <strong>{tcNumber}</strong></span>}
                {tcNumber && taxNumber && <span style={{ margin: "0 6px" }}>·</span>}
                {taxNumber && <span>Vergi No: <strong>{taxNumber}</strong></span>}
              </div>
            )}
            <div style={{ fontSize: authorizedLabel ? 12 : 17, fontWeight: authorizedLabel ? 600 : 700, color: authorizedLabel ? "#333" : "#FF5722", marginTop: 2 }}>{restaurantLabel}</div>
            <div style={{ fontSize: 10, color: "#777", marginTop: 4 }}>
              <strong>Dönem:</strong> {periodLabel} &nbsp;·&nbsp;
              <strong>Oluşturulma:</strong> {new Date().toLocaleString("tr-TR")}
            </div>
          </div>
          <div style={{ fontSize: 9, color: "#aaa", textAlign: "right" }}>ÇD Döner GO — Yönetici Raporu</div>
        </div>
      </div>

      {/* KPI Özet */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[
          { label: "Toplam Sipariş", value: grandTotal, color: "#3b82f6" },
          { label: "Teslim Edilen", value: grandDel, color: "#10b981" },
          { label: "İptal/Red", value: grandRej, color: "#ef4444" },
          { label: "Teslim Cirosu", value: fmtPrice(grandRev), color: "#8b5cf6" },
          { label: "Toplam Ciro", value: fmtPrice(grandTotalRev), color: "#f97316" },
        ].map(k => (
          <div key={k.label} style={{ flex: 1, border: `1px solid ${k.color}30`, borderRadius: 8, padding: "6px 8px", background: `${k.color}08`, textAlign: "center" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: k.color }}>{k.value}</div>
            <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Genel özet tablosu */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 5, color: "#333", borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>GENEL ÖZET</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, tableLayout: "fixed" }}>
          <colgroup><col style={{ width: "28%" }} /><col style={{ width: "10%" }} /><col style={{ width: "10%" }} /><col style={{ width: "11%" }} /><col style={{ width: "10%" }} /><col style={{ width: "15%" }} /><col style={{ width: "16%" }} /></colgroup>
          <thead>
            <tr style={{ background: "#f3f4f6" }}>
              {["Kategori","Toplam","Teslim","İptal/Red","Aktif","Teslim Cirosu","Tüm Ciro"].map(h => (
                <th key={h} style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: h === "Kategori" ? "left" : "right", fontWeight: 700 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {categories.map(c => {
              const s = data[c.key].stats;
              return (
                <tr key={c.key}>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", fontWeight: 600 }}>{c.label}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{s.total}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#059669" }}>{s.delivered}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#dc2626" }}>{s.rejected}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#d97706" }}>{s.active}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right" }}>{fmtPrice(s.revenue)}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#555" }}>{fmtPrice(s.totalRevenue)}</td>
                </tr>
              );
            })}
            <tr style={{ background: "#f9fafb", fontWeight: 700 }}>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px" }}>TOPLAM</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right" }}>{grandTotal}</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#059669" }}>{grandDel}</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#dc2626" }}>{grandRej}</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#d97706" }}>{grandTotal - grandDel - grandRej}</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right" }}>{fmtPrice(grandRev)}</td>
              <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#555" }}>{fmtPrice(grandTotalRev)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Ödeme Dağılımı */}
      {Object.keys(payCounts).length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 5, color: "#333", borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>ÖDEME DAĞILIMI (Teslim Edilen)</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10 }}>
            <thead><tr style={{ background: "#f3f4f6" }}>
              {["Ödeme Yöntemi","Adet","Toplam"].map(h => <th key={h} style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: h === "Ödeme Yöntemi" ? "left" : "right", fontWeight: 700 }}>{h}</th>)}
            </tr></thead>
            <tbody>
              {Object.entries(payCounts).map(([k, v]) => (
                <tr key={k}>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px" }}>{PAY_MAP[k] ?? k}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right" }}>{v.count}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{fmtPrice(v.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Kurye Performansı */}
      {Object.keys(courierMap).length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 5, color: "#333", borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>KURYE PERFORMANSI</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, tableLayout: "fixed" }}>
            <colgroup><col style={{ width: "28%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup>
            <thead><tr style={{ background: "#f3f4f6" }}>
              {["Kurye","Sipariş","Teslim","İptal","Aktif","Oran","Ciro"].map(h => (
                <th key={h} style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: h === "Kurye" ? "left" : "right", fontWeight: 700 }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {Object.entries(courierMap).map(([name, ords]) => {
                const del = ords.filter(o => o.status === "delivered").length;
                const rej = ords.filter(o => o.status === "rejected").length;
                const act = ords.length - del - rej;
                const rev = ords.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.totalPrice), 0);
                const rate = ords.length > 0 ? Math.round((del / ords.length) * 100) : 0;
                return (
                  <tr key={name}>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", fontWeight: 600 }}>{name}</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{ords.length}</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#059669" }}>{del}</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#dc2626" }}>{rej}</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", color: "#d97706" }}>{act}</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right" }}>{rate}%</td>
                    <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{fmtPrice(rev)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Aktif Masalar */}
      {tables.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 5, color: "#333", borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>AKTİF MASALAR ({tables.length})</div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, tableLayout: "fixed" }}>
            <colgroup><col style={{ width: "10%" }} /><col style={{ width: "20%" }} /><col style={{ width: "45%" }} /><col style={{ width: "25%" }} /></colgroup>
            <thead><tr style={{ background: "#f3f4f6" }}>
              {["Masa","Garson","Sipariş İçeriği","Tutar"].map(h => (
                <th key={h} style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: h === "Tutar" ? "right" : "left", fontWeight: 700 }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {tables.map((t, i) => (
                <tr key={t.id} style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", fontWeight: 700 }}>#{t.tableNumber}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px" }}>{t.waiterName ?? "—"}</td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px" }}>
                    {(t.items || []).map((it, j) => <span key={j}>{j > 0 ? ", " : ""}{it.quantity}× {it.name}</span>)}
                  </td>
                  <td style={{ border: "1px solid #ddd", padding: "4px 6px", textAlign: "right", fontWeight: 700 }}>{fmtPrice(t.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Kategori Detayları */}
      {categories.map(c => {
        const { stats, orders } = data[c.key];
        const delivRate = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;
        return (
          <div key={c.key} style={{ marginBottom: 16, pageBreakBefore: "auto" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#FF5722", marginBottom: 5, borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>
              {c.label}
              <span style={{ fontSize: 9, fontWeight: 400, color: "#555", marginLeft: 8 }}>
                {stats.total} sipariş · {stats.delivered} teslim · {stats.rejected} iptal · {delivRate}% teslim oranı · Ciro: {fmtPrice(stats.revenue)}
              </span>
            </div>
            {orders.length === 0 ? (
              <p style={{ color: "#999", fontSize: 10, fontStyle: "italic" }}>Bu kategoride sipariş bulunmuyor.</p>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9, tableLayout: "fixed" }}>
                <colgroup><col style={{ width: "8%" }} /><col style={{ width: "18%" }} /><col style={{ width: "16%" }} /><col style={{ width: "14%" }} /><col style={{ width: "8%" }} /><col style={{ width: "13%" }} /><col style={{ width: "23%" }} /></colgroup>
                <thead><tr style={{ background: "#f3f4f6" }}>
                  {["No","Restoran","Müşteri/Masa","Durum","Ödeme","Tutar","Tarih"].map(h => (
                    <th key={h} style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: h === "Tutar" ? "right" : "left", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {orders.map((o, idx) => {
                    const st = STATUS_MAP[o.status];
                    return (
                      <tr key={o.id} style={{ background: idx % 2 === 0 ? "#fff" : "#fafafa" }}>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>#{o.monthlyNumber ?? o.dailyNumber ?? o.id}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.restaurantName}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.tableNumber ? `Masa ${o.tableNumber}` : o.phoneNumber || "—"}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{st?.label ?? o.status}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{PAY_MAP[o.paymentMethod] ?? o.paymentMethod}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", fontWeight: 700, whiteSpace: "nowrap" }}>{fmtPrice(o.totalPrice)}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{fmtDate(o.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}

      <div style={{ borderTop: "1px solid #ddd", paddingTop: 8, fontSize: 9, color: "#999", textAlign: "center" }}>
        ÇD Döner GO — Yönetici Raporu &nbsp;·&nbsp; {new Date().toLocaleString("tr-TR")}
      </div>
    </div>
  );
}

// ─── Accounting: Restaurant Card ─────────────────────────────────────────────
function AccRestaurantCard({ ra, dailyFee, commission }: { ra: RestaurantAccounting; dailyFee: number; commission: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="font-bold text-foreground text-sm">{ra.restaurantName}</p>
            <p className="text-xs text-muted-foreground">{ra.activeDays} aktif gün · {ra.rows.filter(r => !r.active).length} çalışılmayan gün</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-muted-foreground">Sistem Bedeli</p>
            <p className="text-sm font-semibold text-foreground">{fmtPrice(ra.totalSystemFee)}</p>
          </div>
          <div className="text-right hidden sm:block">
            <p className="text-xs text-muted-foreground">Komisyon</p>
            <p className="text-sm font-semibold text-primary">{fmtPrice(ra.totalCommission)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Toplam Borç</p>
            <p className="text-base font-extrabold text-foreground">{fmtPrice(ra.grandTotal)}</p>
          </div>
          {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </div>

      {/* Summary pills */}
      {open && (
        <>
          <div className="grid grid-cols-3 gap-3 px-5 pb-4">
            <div className="rounded-xl p-3 bg-blue-50 dark:bg-blue-950/30 text-center">
              <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Aktif Gün × {dailyFee} ₺</p>
              <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{fmtPrice(ra.totalSystemFee)}</p>
            </div>
            <div className="rounded-xl p-3 bg-purple-50 dark:bg-purple-950/30 text-center">
              <p className="text-xs text-purple-600 dark:text-purple-400 font-medium">{ra.rows.reduce((s, r) => s + r.deliveredApp, 0)} sipariş × {commission} ₺</p>
              <p className="text-lg font-bold text-purple-700 dark:text-purple-300">{fmtPrice(ra.totalCommission)}</p>
            </div>
            <div className="rounded-xl p-3 bg-orange-50 dark:bg-orange-950/30 text-center">
              <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">Toplam Borç</p>
              <p className="text-lg font-bold text-orange-700 dark:text-orange-300">{fmtPrice(ra.grandTotal)}</p>
            </div>
          </div>

          {/* Day-by-day table */}
          <div className="border-t border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs">
                  <th className="px-4 py-2.5 text-left font-semibold">Tarih</th>
                  <th className="px-4 py-2.5 text-center font-semibold">Durum</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Tüm Sipariş</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Teslim (Uygulama)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Sistem Bedeli</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Komisyon</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Gün Toplamı</th>
                </tr>
              </thead>
              <tbody>
                {ra.rows.map((row, i) => {
                  const dateLabel = new Date(row.date + "T12:00:00").toLocaleDateString("tr-TR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
                  return (
                    <tr key={row.date} className={`border-b border-border transition-colors ${!row.active ? "opacity-50" : "hover:bg-muted/20"} ${i % 2 === 0 ? "" : "bg-muted/10"}`}>
                      <td className="px-4 py-2.5 text-xs font-medium text-foreground">{dateLabel}</td>
                      <td className="px-4 py-2.5 text-center">
                        {row.active
                          ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full"><Activity className="w-3 h-3" />Aktif</span>
                          : <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full"><Minus className="w-3 h-3" />Çalışılmadı</span>
                        }
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-muted-foreground">{row.allOrders || "—"}</td>
                      <td className="px-4 py-2.5 text-right text-xs font-semibold text-purple-600 dark:text-purple-400">{row.deliveredApp || "—"}</td>
                      <td className="px-4 py-2.5 text-right text-xs font-semibold text-blue-600 dark:text-blue-400">{row.systemFee ? fmtPrice(row.systemFee) : "—"}</td>
                      <td className="px-4 py-2.5 text-right text-xs font-semibold text-primary">{row.commission ? fmtPrice(row.commission) : "—"}</td>
                      <td className="px-4 py-2.5 text-right text-sm font-bold text-foreground">{row.dayTotal ? fmtPrice(row.dayTotal) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-muted/40 border-t-2 border-border font-bold">
                  <td className="px-4 py-3 text-sm" colSpan={2}>TOPLAM ({ra.activeDays} gün)</td>
                  <td className="px-4 py-3 text-right text-sm">{ra.rows.reduce((s, r) => s + r.allOrders, 0)}</td>
                  <td className="px-4 py-3 text-right text-sm text-purple-600">{ra.rows.reduce((s, r) => s + r.deliveredApp, 0)}</td>
                  <td className="px-4 py-3 text-right text-sm text-blue-600">{fmtPrice(ra.totalSystemFee)}</td>
                  <td className="px-4 py-3 text-right text-sm text-primary">{fmtPrice(ra.totalCommission)}</td>
                  <td className="px-4 py-3 text-right text-sm text-foreground">{fmtPrice(ra.grandTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Accounting Print ─────────────────────────────────────────────────────────
function PrintAccounting({ accData }: { accData: AccountingData }) {
  const grandTotal = accData.restaurants.reduce((s, r) => s + r.grandTotal, 0);
  const grandSystemFee = accData.restaurants.reduce((s, r) => s + r.totalSystemFee, 0);
  const grandCommission = accData.restaurants.reduce((s, r) => s + r.totalCommission, 0);
  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#111", fontSize: 11 }}>
      {/* Başlık */}
      <div style={{ borderBottom: "2px solid #FF5722", paddingBottom: 10, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#FF5722" }}>ÇD Döner GO — Muhasebe Raporu</div>
            <div style={{ fontSize: 10, color: "#777", marginTop: 4 }}>
              <strong>Dönem:</strong> {accData.dateFrom} – {accData.dateTo} &nbsp;·&nbsp;
              <strong>Oluşturulma:</strong> {new Date().toLocaleString("tr-TR")}
            </div>
            <div style={{ fontSize: 10, color: "#555", marginTop: 2 }}>
              Sistem bedeli: <strong>{accData.dailyFee} ₺/gün</strong> &nbsp;·&nbsp;
              Uygulama komisyonu: <strong>{accData.commissionPerOrder} ₺/teslim edilen sipariş</strong>
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 10, color: "#aaa" }}>Toplam Tahsilat</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#FF5722" }}>{fmtPrice(grandTotal)}</div>
          </div>
        </div>
      </div>

      {/* Özet */}
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[
          { label: "Sistem Bedeli Toplamı", value: fmtPrice(grandSystemFee), color: "#3b82f6" },
          { label: "Komisyon Toplamı", value: fmtPrice(grandCommission), color: "#8b5cf6" },
          { label: "Genel Toplam", value: fmtPrice(grandTotal), color: "#f97316" },
          { label: "Restoran Sayısı", value: accData.restaurants.length, color: "#10b981" },
        ].map(k => (
          <div key={k.label} style={{ flex: 1, border: `1px solid ${k.color}30`, borderRadius: 8, padding: "6px 8px", background: `${k.color}08`, textAlign: "center" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: k.color }}>{k.value}</div>
            <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Her restoran */}
      {accData.restaurants.map(ra => (
        <div key={ra.restaurantId} style={{ marginBottom: 18, pageBreakBefore: "auto" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#FF5722", marginBottom: 5, borderBottom: "1px solid #fce7d9", paddingBottom: 3, display: "flex", justifyContent: "space-between" }}>
            <span>{ra.restaurantName}</span>
            <span style={{ fontSize: 10, color: "#333" }}>Toplam: <strong>{fmtPrice(ra.grandTotal)}</strong> ({ra.activeDays} aktif gün)</span>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9, tableLayout: "fixed" }}>
            <colgroup><col style={{ width: "20%" }} /><col style={{ width: "13%" }} /><col style={{ width: "13%" }} /><col style={{ width: "13%" }} /><col style={{ width: "14%" }} /><col style={{ width: "13%" }} /><col style={{ width: "14%" }} /></colgroup>
            <thead><tr style={{ background: "#f3f4f6" }}>
              {["Tarih","Durum","Tüm Sipariş","Teslim (Uygulama)","Sistem Bedeli","Komisyon","Gün Toplamı"].map(h => (
                <th key={h} style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: ["Tüm Sipariş","Teslim (Uygulama)","Sistem Bedeli","Komisyon","Gün Toplamı"].includes(h) ? "right" : "left", fontWeight: 700 }}>{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {ra.rows.map((row, idx) => {
                const dateLabel = new Date(row.date + "T12:00:00").toLocaleDateString("tr-TR", { weekday: "short", day: "2-digit", month: "short" });
                return (
                  <tr key={row.date} style={{ background: idx % 2 === 0 ? "#fff" : "#fafafa", opacity: row.active ? 1 : 0.5 }}>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px" }}>{dateLabel}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", color: row.active ? "#059669" : "#999" }}>{row.active ? "Aktif" : "Çalışılmadı"}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right" }}>{row.allOrders || "—"}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right" }}>{row.deliveredApp || "—"}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", color: "#3b82f6" }}>{row.systemFee ? fmtPrice(row.systemFee) : "—"}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", color: "#8b5cf6" }}>{row.commission ? fmtPrice(row.commission) : "—"}</td>
                    <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", fontWeight: 700 }}>{row.dayTotal ? fmtPrice(row.dayTotal) : "—"}</td>
                  </tr>
                );
              })}
              <tr style={{ background: "#f0f9ff", fontWeight: 700 }}>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px" }} colSpan={2}>TOPLAM</td>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right" }}>{ra.rows.reduce((s, r) => s + r.allOrders, 0)}</td>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right" }}>{ra.rows.reduce((s, r) => s + r.deliveredApp, 0)}</td>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", color: "#3b82f6" }}>{fmtPrice(ra.totalSystemFee)}</td>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", color: "#8b5cf6" }}>{fmtPrice(ra.totalCommission)}</td>
                <td style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: "right", color: "#f97316" }}>{fmtPrice(ra.grandTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}

      {/* Genel toplam satırı */}
      <div style={{ marginTop: 10, borderTop: "2px solid #FF5722", paddingTop: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, tableLayout: "fixed" }}>
          <colgroup><col style={{ width: "40%" }} /><col style={{ width: "20%" }} /><col style={{ width: "20%" }} /><col style={{ width: "20%" }} /></colgroup>
          <thead><tr style={{ background: "#fff7ed" }}>
            <th style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "left", fontWeight: 700, color: "#FF5722" }}>GENEL TOPLAM</th>
            <th style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#3b82f6" }}>Sistem Bedeli</th>
            <th style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#8b5cf6" }}>Komisyon</th>
            <th style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", fontWeight: 700, color: "#f97316" }}>Toplam</th>
          </tr></thead>
          <tbody>
            {accData.restaurants.map(ra => (
              <tr key={ra.restaurantId}>
                <td style={{ border: "1px solid #fed7aa", padding: "4px 8px" }}>{ra.restaurantName}</td>
                <td style={{ border: "1px solid #fed7aa", padding: "4px 8px", textAlign: "right" }}>{fmtPrice(ra.totalSystemFee)}</td>
                <td style={{ border: "1px solid #fed7aa", padding: "4px 8px", textAlign: "right" }}>{fmtPrice(ra.totalCommission)}</td>
                <td style={{ border: "1px solid #fed7aa", padding: "4px 8px", textAlign: "right", fontWeight: 700 }}>{fmtPrice(ra.grandTotal)}</td>
              </tr>
            ))}
            <tr style={{ background: "#fff7ed", fontWeight: 700 }}>
              <td style={{ border: "1px solid #fed7aa", padding: "5px 8px" }}>TOPLAM</td>
              <td style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", color: "#3b82f6" }}>{fmtPrice(grandSystemFee)}</td>
              <td style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", color: "#8b5cf6" }}>{fmtPrice(grandCommission)}</td>
              <td style={{ border: "1px solid #fed7aa", padding: "5px 8px", textAlign: "right", color: "#f97316", fontSize: 13 }}>{fmtPrice(grandTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ borderTop: "1px solid #ddd", paddingTop: 8, fontSize: 9, color: "#999", textAlign: "center", marginTop: 10 }}>
        ÇD Döner GO — Muhasebe Raporu &nbsp;·&nbsp; {new Date().toLocaleString("tr-TR")}
      </div>
    </div>
  );
}

// ─── Sidebar (shared) ─────────────────────────────────────────────────────────
function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const [, navigate] = useLocation();
  const navItem = (label: string, icon: React.ReactNode, path: string | null, active = false, href?: string) => {
    const cls = `flex items-center rounded-xl text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"} ${active ? "bg-sidebar-accent text-white" : "text-slate-400 hover:text-white hover:bg-sidebar-accent"}`;
    if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls + " no-underline"} title={label}>{icon}{!collapsed && <><span>{label}</span><ExternalLink className="w-3 h-3 ml-auto" /></>}</a>;
    return <div onClick={() => path && navigate(path)} className={cls} title={label}>{icon}{!collapsed && label}</div>;
  };
  return (
    <aside className={`no-print ${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}>
      <div className={`flex items-center border-b border-sidebar-border ${collapsed ? "justify-center px-0 py-5" : "gap-3 px-4 py-5"}`}>
        <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0"><ShieldCheck className="w-5 h-5 text-white" /></div>
        {!collapsed && (<div className="flex-1 min-w-0"><p className="text-white font-bold text-sm">Administrator</p><p className="text-slate-400 text-xs">muratsen</p></div>)}
        <button onClick={onToggle} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0">
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {navItem("Restoranlar", <LayoutDashboard className="w-4 h-4 flex-shrink-0" />, "/")}
        {navItem("Canlı İzleme", <Activity className="w-4 h-4 flex-shrink-0" />, "/live")}
        {navItem("Veri İnceleme", <FileSearch className="w-4 h-4 flex-shrink-0" />, "/data-viewer")}
        {navItem("Raporlar", <BarChart3 className="w-4 h-4 flex-shrink-0" />, "/reports", true)}
        {navItem("Yedek / Arşiv", <Archive className="w-4 h-4 flex-shrink-0" />, "/backup")}
        {navItem("Ayarlar", <Settings className="w-4 h-4 flex-shrink-0" />, "/settings")}
      </nav>
      <div className="px-2 py-4 border-t border-sidebar-border">
        <button onClick={() => { logout(); window.location.href = "/login"; }} title="Çıkış Yap" className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
          <LogOut className="w-4 h-4 flex-shrink-0" />{!collapsed && "Çıkış Yap"}
        </button>
      </div>
    </aside>
  );
}

// ─── Ana Sayfa ────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [activeSection, setActiveSection] = useState<"rapor" | "muhasebe" | "komisyon">("rapor");

  // Rapor state
  const [period, setPeriod] = useState<Period>("today");
  const [restaurantId, setRestaurantId] = useState<string>("all");
  const [restIdSearch, setRestIdSearch] = useState<string>("");
  const [allRestaurants, setAllRestaurants] = useState<{ id: number; name: string; city: string | null; address: string | null; phone1: string | null; authorizedName: string | null; taxNumber: string | null; tcNumber: string | null }[]>([]);
  const [dateFrom, setDateFrom] = useState(todayStr());
  const [dateTo, setDateTo] = useState(todayStr());
  const [activeTab, setActiveTab] = useState<Tab | null>(null);
  const [data, setData] = useState<ReportData | null>(null);
  const [tables, setTables] = useState<SalonTable[]>([]);
  const [loading, setLoading] = useState(false);

  // Muhasebe state
  const [accRestId, setAccRestId] = useState<string>("all");
  const [accDateFrom, setAccDateFrom] = useState(() => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); });
  const [accDateTo, setAccDateTo] = useState(todayStr());
  const [accData, setAccData] = useState<AccountingData | null>(null);
  const [accLoading, setAccLoading] = useState(false);

  // Komisyon state
  const [commRates, setCommRates] = useState<CommissionRate[]>([]);
  const [commLoading, setCommLoading] = useState(false);
  const [commSaving, setCommSaving] = useState(false);
  const [newDailyFee, setNewDailyFee] = useState("");
  const [newCommission, setNewCommission] = useState("");
  const [newEffectiveFrom, setNewEffectiveFrom] = useState(todayStr());
  const [newNote, setNewNote] = useState("");
  const [newRestaurantId, setNewRestaurantId] = useState<string>("global");

  const [turkeyMapOpen, setTurkeyMapOpen] = useState(false);
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);

  const { toast } = useToast();

  const toggleSidebar = () => {
    setCollapsed(prev => { const next = !prev; localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0"); return next; });
  };

  // Print CSS
  useEffect(() => {
    const style = document.createElement("style");
    style.id = "rpt-print-css";
    style.textContent = `
      @media print {
        .no-print { display: none !important; }
        .print-only { display: block !important; }
        body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @page { margin: 1cm; size: A4 portrait; }
      }
      .print-only { display: none; }
    `;
    document.head.appendChild(style);
    return () => { document.getElementById("rpt-print-css")?.remove(); };
  }, []);

  const fetchReport = useCallback(async (p: Period, rId: string, dFrom: string, dTo: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (p === "custom") { params.set("dateFrom", dFrom); params.set("dateTo", dTo); params.set("period", "all"); }
      else { params.set("period", p); }
      if (rId !== "all") params.set("restaurantId", rId);
      const res = await fetch(`${API}/orders/super-report?${params}`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error("Sunucu hatası");
      setData(await res.json());
    } catch {
      toast({ title: "Rapor yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTables = useCallback(async (rId: string) => {
    try {
      const params = new URLSearchParams();
      if (rId !== "all") params.set("restaurantId", rId);
      const res = await fetch(`${API}/salon/tables?${params}`);
      if (res.ok) setTables(await res.json());
    } catch {}
  }, []);

  const fetchAccounting = useCallback(async (rId: string, dFrom: string, dTo: string) => {
    setAccLoading(true);
    try {
      const params = new URLSearchParams({ dateFrom: dFrom, dateTo: dTo });
      if (rId !== "all") params.set("restaurantId", rId);
      const res = await fetch(`${API}/orders/accounting?${params}`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error();
      setAccData(await res.json());
    } catch {
      toast({ title: "Muhasebe verisi yüklenemedi", variant: "destructive" });
    } finally {
      setAccLoading(false);
    }
  }, []);

  // Tüm restoranları bir kere çek (aramanın rapor verisine bağımlı olmaması için)
  useEffect(() => {
    fetch(`${API}/restaurants`, { headers: SUPER_HEADER })
      .then(r => r.ok ? r.json() : [])
      .then((list: any[]) => setAllRestaurants(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (period === "custom" && (!dateFrom || !dateTo)) return;
    fetchReport(period, restaurantId, dateFrom, dateTo);
    fetchTables(restaurantId);
  }, [period, restaurantId, fetchReport, fetchTables]);

  const fetchCommissionRates = useCallback(async () => {
    setCommLoading(true);
    try {
      const res = await fetch(`${API}/commission-rates`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error();
      setCommRates(await res.json());
    } catch {
      toast({ title: "Komisyon tarifeleri yüklenemedi", variant: "destructive" });
    } finally {
      setCommLoading(false);
    }
  }, []);

  const saveCommissionRate = async () => {
    const df = parseFloat(newDailyFee);
    const cp = parseFloat(newCommission);
    if (isNaN(df) || isNaN(cp) || df < 0 || cp < 0 || !newEffectiveFrom) {
      toast({ title: "Lütfen tüm alanları doldurun", variant: "destructive" });
      return;
    }
    setCommSaving(true);
    try {
      const res = await fetch(`${API}/commission-rates`, {
        method: "POST",
        headers: { ...SUPER_HEADER, "Content-Type": "application/json" },
        body: JSON.stringify({
          dailyFee: df,
          commissionPerOrder: cp,
          effectiveFrom: newEffectiveFrom,
          note: newNote || null,
          restaurantId: newRestaurantId === "global" ? null : Number(newRestaurantId),
        }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Tarife kaydedildi" });
      setNewDailyFee(""); setNewCommission(""); setNewNote(""); setNewRestaurantId("global");
      await fetchCommissionRates();
      setAccData(null); // muhasebe yeniden yüklensin
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setCommSaving(false);
    }
  };

  // Muhasebe: sayfa açıldığında otomatik yükle (bu ayın başından bugüne)
  useEffect(() => {
    if (activeSection === "muhasebe" && !accData && !accLoading) {
      fetchAccounting(accRestId, accDateFrom, accDateTo);
    }
  }, [activeSection, accData, accLoading, accRestId, accDateFrom, accDateTo, fetchAccounting]);

  // Komisyon: sekme açıldığında yükle
  useEffect(() => {
    if (activeSection === "komisyon" && commRates.length === 0 && !commLoading) {
      fetchCommissionRates();
    }
  }, [activeSection, commRates.length, commLoading, fetchCommissionRates]);

  const applyCustom = () => {
    if (!dateFrom || !dateTo) return;
    fetchReport("custom", restaurantId, dateFrom, dateTo);
    fetchTables(restaurantId);
  };

  const selectedRestaurant = restaurantId === "all" ? null : data?.restaurants.find(r => String(r.id) === restaurantId);
  const restaurantLabel = restaurantId === "all" ? "Tüm Restoranlar" : selectedRestaurant?.name ?? restaurantId;
  const authorizedLabel = selectedRestaurant?.authorizedName ?? "";
  const periodLabel = period === "custom" ? `${dateFrom} – ${dateTo}` : PERIOD_LABELS[period];

  // Computed data
  const grandTotal    = data ? data.masa.stats.total    + data.salonPaket.stats.total    + data.musteriApp.stats.total : 0;
  const grandDel      = data ? data.masa.stats.delivered + data.salonPaket.stats.delivered + data.musteriApp.stats.delivered : 0;
  const grandRej      = data ? data.masa.stats.rejected  + data.salonPaket.stats.rejected  + data.musteriApp.stats.rejected : 0;
  const grandAct      = data ? data.masa.stats.active    + data.salonPaket.stats.active    + data.musteriApp.stats.active : 0;
  const grandRev      = data ? data.masa.stats.revenue   + data.salonPaket.stats.revenue   + data.musteriApp.stats.revenue : 0;
  const grandTotalRev = data ? data.masa.stats.totalRevenue + data.salonPaket.stats.totalRevenue + data.musteriApp.stats.totalRevenue : 0;

  const delivRate = grandTotal > 0 ? Math.round((grandDel / grandTotal) * 100) : 0;

  // Kurye map
  const courierMap: Record<string, Order[]> = {};
  if (data) {
    [...data.kurye.orders].forEach(o => {
      if (o.courierName) {
        courierMap[o.courierName] = courierMap[o.courierName] || [];
        courierMap[o.courierName].push(o);
      }
    });
  }

  // Ödeme dağılımı (tüm teslim edilenler)
  const allDelivered = data ? [
    ...data.masa.orders, ...data.salonPaket.orders, ...data.musteriApp.orders
  ].filter(o => o.status === "delivered") : [];
  const payCounts: Record<string, { count: number; total: number }> = {};
  allDelivered.forEach(o => {
    const k = o.paymentMethod;
    payCounts[k] = payCounts[k] || { count: 0, total: 0 };
    payCounts[k].count++;
    payCounts[k].total += Number(o.totalPrice);
  });
  const payChartData = Object.entries(payCounts).map(([k, v]) => ({ name: PAY_MAP[k] ?? k, value: v.count, amount: v.total, fill: PAY_COLORS[k] ?? "#94a3b8" }));

  // Sipariş tipi dağılımı
  const typeBarData = data ? [
    { name: "Masa", count: data.masa.stats.total, teslim: data.masa.stats.delivered, iptal: data.masa.stats.rejected, fill: TYPE_COLORS.masa },
    { name: "Salon Paket", count: data.salonPaket.stats.total, teslim: data.salonPaket.stats.delivered, iptal: data.salonPaket.stats.rejected, fill: TYPE_COLORS.salonPaket },
    { name: "Müşteri Uyg.", count: data.musteriApp.stats.total, teslim: data.musteriApp.stats.delivered, iptal: data.musteriApp.stats.rejected, fill: TYPE_COLORS.musteriApp },
    { name: "Kurye", count: data.kurye.stats.total, teslim: data.kurye.stats.delivered, iptal: data.kurye.stats.rejected, fill: TYPE_COLORS.kurye },
  ] : [];

  // Restoran bazlı karşılaştırma
  const restaurantMap2: Record<string, { id: number; name: string; orders: Order[] }> = {};
  if (data && restaurantId === "all") {
    const allOrd = [...data.masa.orders, ...data.salonPaket.orders, ...data.musteriApp.orders, ...data.kurye.orders];
    allOrd.forEach(o => {
      const key = String(o.restaurantId);
      if (!restaurantMap2[key]) restaurantMap2[key] = { id: o.restaurantId, name: o.restaurantName, orders: [] };
      restaurantMap2[key].orders.push(o);
    });
  }
  const restaurantTableData = Object.values(restaurantMap2)
    .map(({ id, name, orders }) => {
      const total = orders.length;
      const delivered = orders.filter(o => o.status === "delivered").length;
      const rejected = orders.filter(o => o.status === "rejected").length;
      const active = orders.filter(o => o.status !== "delivered" && o.status !== "rejected").length;
      const revenue = orders.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.totalPrice), 0);
      const rate = total > 0 ? Math.round((delivered / total) * 100) : 0;
      const avg = delivered > 0 ? revenue / delivered : 0;
      return { id, name, total, delivered, rejected, active, revenue, rate, avg };
    })
    .sort((a, b) => b.total - a.total);

  // Günlük sipariş trendi
  const dailyMap: Record<string, { total: number; delivered: number; revenue: number }> = {};
  if (data) {
    const allOrd2 = [...data.masa.orders, ...data.salonPaket.orders, ...data.musteriApp.orders, ...data.kurye.orders];
    allOrd2.forEach(o => {
      const day = o.createdAt.slice(0, 10);
      if (!dailyMap[day]) dailyMap[day] = { total: 0, delivered: 0, revenue: 0 };
      dailyMap[day].total++;
      if (o.status === "delivered") { dailyMap[day].delivered++; dailyMap[day].revenue += Number(o.totalPrice); }
    });
  }
  const dailyTrendData = Object.entries(dailyMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date: new Date(date + "T12:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }),
      Toplam: v.total,
      Teslim: v.delivered,
    }));

  // Saatlik sipariş dağılımı
  const hourlyMap: Record<number, number> = {};
  if (data) {
    const allOrd3 = [...data.masa.orders, ...data.salonPaket.orders, ...data.musteriApp.orders, ...data.kurye.orders];
    allOrd3.forEach(o => {
      const h = new Date(o.createdAt).getHours();
      hourlyMap[h] = (hourlyMap[h] || 0) + 1;
    });
  }
  const hourlyData = Array.from({ length: 24 }, (_, i) => ({
    hour: `${String(i).padStart(2, "0")}`,
    siparis: hourlyMap[i] || 0,
  }));
  const peakHour = hourlyData.reduce((best, cur) => cur.siparis > best.siparis ? cur : best, hourlyData[0]);

  const inputCls = "px-3 py-1.5 rounded-xl border border-border bg-card text-sm text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/40";

  const tabItems: { key: Tab; label: string; icon: React.ReactNode; color: string }[] = [
    { key: "masa",       label: "Masa",         icon: <Utensils className="w-4 h-4" />,    color: "text-teal-600" },
    { key: "salonPaket", label: "Salon Paket",   icon: <ShoppingBag className="w-4 h-4" />, color: "text-blue-600" },
    { key: "musteriApp", label: "Müşteri Uyg.",  icon: <Smartphone className="w-4 h-4" />,  color: "text-purple-600" },
    { key: "kurye",      label: "Kurye",         icon: <Truck className="w-4 h-4" />,       color: "text-orange-600" },
  ];

  return (
    <div className="flex min-h-screen bg-background">

      {/* Print-only */}
      <div className="print-only p-0">
        {activeSection === "rapor" && data && <PrintReport data={data} tables={tables} restaurantLabel={restaurantLabel} authorizedLabel={authorizedLabel} tcNumber={selectedRestaurant?.tcNumber ?? ""} taxNumber={selectedRestaurant?.taxNumber ?? ""} periodLabel={periodLabel} />}
        {activeSection === "muhasebe" && accData && <PrintAccounting accData={accData} />}
      </div>

      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />

      <main className={`no-print ${collapsed ? "ml-14" : "ml-60"} flex-1 p-6 transition-all duration-300 min-w-0`}>
        <div className="max-w-7xl mx-auto space-y-6">

          {/* Header */}
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-primary" />Yönetici Paneli
              </h1>
              <p className="text-muted-foreground text-sm mt-0.5">Sipariş raporları ve muhasebe — yalnızca administrator erişimi</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { setTurkeyMapOpen(true); setSelectedProvince(null); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
              >
                <Map className="w-4 h-4" /> Türkiye
              </button>
              <button
                onClick={() => window.print()}
                disabled={activeSection === "rapor" ? (!data || loading) : (!accData || accLoading)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                <Printer className="w-4 h-4" /> Yazdır / PDF
              </button>
              {activeSection === "rapor" && (
                <button
                  onClick={() => { fetchReport(period, restaurantId, dateFrom, dateTo); fetchTables(restaurantId); }}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted hover:bg-muted/70 text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}Yenile
                </button>
              )}
              {activeSection === "muhasebe" && (
                <button
                  onClick={() => fetchAccounting(accRestId, accDateFrom, accDateTo)}
                  disabled={accLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted hover:bg-muted/70 text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {accLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}Yenile
                </button>
              )}
            </div>
          </div>

          {/* Section Tabs */}
          <div className="flex gap-2 bg-muted/40 p-1 rounded-2xl w-fit border border-border">
            <button
              onClick={() => setActiveSection("rapor")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeSection === "rapor" ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
            >
              <BarChart3 className="w-4 h-4" />Sipariş Raporu
            </button>
            <button
              onClick={() => setActiveSection("muhasebe")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeSection === "muhasebe" ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Calculator className="w-4 h-4" />Muhasebe
            </button>
            <button
              onClick={() => setActiveSection("komisyon")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeSection === "komisyon" ? "bg-card text-foreground shadow-sm border border-border" : "text-muted-foreground hover:text-foreground"}`}
            >
              <BadgePercent className="w-4 h-4" />Komisyon
            </button>
          </div>

          {/* ─── RAPOR BÖLÜMÜ ─── */}
          {activeSection === "rapor" && <>

          {/* Filtreler */}
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Filter className="w-4 h-4 text-primary" />Filtreler
            </div>

            {/* Restoran ID arama */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-xs">
                <Hash className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  type="number"
                  min="1"
                  placeholder="Restoran ID ile ara..."
                  value={restIdSearch}
                  onChange={e => {
                    const val = e.target.value;
                    setRestIdSearch(val);
                    if (val === "") {
                      setRestaurantId("all");
                    } else {
                      const match = allRestaurants.find(r => String(r.id) === val);
                      if (match) setRestaurantId(String(match.id));
                    }
                  }}
                  onKeyDown={e => {
                    if (e.key === "Enter" && restIdSearch) {
                      const match = allRestaurants.find(r => String(r.id) === restIdSearch);
                      if (match) setRestaurantId(String(match.id));
                    }
                    if (e.key === "Escape") { setRestIdSearch(""); setRestaurantId("all"); }
                  }}
                  className="w-full pl-7 pr-3 py-1.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
              {restIdSearch && (
                (() => {
                  const match = allRestaurants.find(r => String(r.id) === restIdSearch);
                  return match ? (
                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg flex items-center gap-1">
                      <Store className="w-3 h-3" />{match.name}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground italic">Restoran bulunamadı</span>
                  );
                })()
              )}
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <select value={restaurantId} onChange={e => { setRestaurantId(e.target.value); setRestIdSearch(e.target.value === "all" ? "" : e.target.value); }} className={inputCls}>
                  <option value="all">Tüm Restoranlar</option>
                  {data?.restaurants.map(r => <option key={r.id} value={String(r.id)}>{r.id} — {r.name}</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <select value={period} onChange={e => setPeriod(e.target.value as Period)} className={inputCls}>
                  {(Object.keys(PERIOD_LABELS) as Period[]).map(p => <option key={p} value={p}>{PERIOD_LABELS[p]}</option>)}
                </select>
              </div>
              {period === "custom" && (
                <>
                  <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className={inputCls} />
                  <span className="text-muted-foreground text-sm">–</span>
                  <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className={inputCls} />
                  <button onClick={applyCustom} className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors">Uygula</button>
                </>
              )}
              {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            </div>
          </div>

          {/* KPI Cards */}
          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
              <KpiCard label="Toplam Sipariş" value={grandTotal} sub={`%${delivRate} teslim oranı`} icon={<Package className="w-5 h-5" />} gradient="bg-gradient-to-br from-blue-500 to-blue-700" textColor="text-white" />
              <KpiCard label="Teslim Edildi" value={grandDel} icon={<CheckCircle2 className="w-5 h-5" />} gradient="bg-gradient-to-br from-emerald-500 to-emerald-700" textColor="text-white" />
              <KpiCard label="İptal / Red" value={grandRej} icon={<XCircle className="w-5 h-5" />} gradient="bg-gradient-to-br from-red-500 to-red-700" textColor="text-white" />
              <KpiCard label="Aktif Sipariş" value={grandAct} icon={<Activity className="w-5 h-5" />} gradient="bg-gradient-to-br from-yellow-400 to-orange-500" textColor="text-white" />
              <KpiCard label="Teslim Cirosu" value={fmtPrice(grandRev)} icon={<TrendingUp className="w-5 h-5" />} gradient="bg-gradient-to-br from-violet-500 to-purple-700" textColor="text-white" />
              <KpiCard label="Toplam Ciro" value={fmtPrice(grandTotalRev)} icon={<Banknote className="w-5 h-5" />} gradient="bg-gradient-to-br from-orange-500 to-rose-600" textColor="text-white" />
            </div>
          )}

          {/* Restoran Karşılaştırma Tablosu */}
          {data && restaurantId === "all" && restaurantTableData.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                <Building2 className="w-5 h-5 text-primary" />
                <div className="flex-1">
                  <p className="font-bold text-foreground">Restoran Karşılaştırması</p>
                  <p className="text-xs text-muted-foreground">{restaurantTableData.length} restoran · Seçili dönem performansı · Siparişe göre sıralı</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40 text-muted-foreground text-xs border-b border-border">
                      <th className="px-4 py-2.5 text-left font-semibold">#</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Restoran</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Sipariş</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Teslim</th>
                      <th className="px-4 py-2.5 text-right font-semibold">İptal</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Başarı Oranı</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Teslim Cirosu</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Ort. Sipariş</th>
                    </tr>
                  </thead>
                  <tbody>
                    {restaurantTableData.map((r, i) => (
                      <tr key={r.id} className="border-b border-border hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3">
                          <span className={`w-6 h-6 inline-flex items-center justify-center rounded-lg text-xs font-bold ${i === 0 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : i === 1 ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400" : i === 2 ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" : "bg-muted text-muted-foreground"}`}>
                            {i + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => { setRestaurantId(String(r.id)); setRestIdSearch(String(r.id)); }}
                            className="text-sm font-semibold text-foreground hover:text-primary transition-colors text-left"
                          >
                            {r.name}
                          </button>
                          <p className="text-[10px] text-muted-foreground">ID: {r.id}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-foreground">{r.total}</td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-600">{r.delivered}</td>
                        <td className="px-4 py-3 text-right font-semibold text-red-500">{r.rejected}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden min-w-[50px]">
                              <div
                                className={`h-full rounded-full transition-all ${r.rate >= 80 ? "bg-emerald-500" : r.rate >= 60 ? "bg-yellow-500" : "bg-red-500"}`}
                                style={{ width: `${r.rate}%` }}
                              />
                            </div>
                            <span className={`text-xs font-semibold w-9 text-right ${r.rate >= 80 ? "text-emerald-600" : r.rate >= 60 ? "text-yellow-600" : "text-red-500"}`}>{r.rate}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-foreground">{fmtPrice(r.revenue)}</td>
                        <td className="px-4 py-3 text-right text-sm text-muted-foreground">{r.delivered > 0 ? fmtPrice(r.avg) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/30 border-t-2 border-border">
                      <td className="px-4 py-3" />
                      <td className="px-4 py-3 text-sm font-bold text-foreground">GENEL TOPLAM</td>
                      <td className="px-4 py-3 text-right font-bold text-foreground">{restaurantTableData.reduce((s, r) => s + r.total, 0)}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-600">{restaurantTableData.reduce((s, r) => s + r.delivered, 0)}</td>
                      <td className="px-4 py-3 text-right font-bold text-red-500">{restaurantTableData.reduce((s, r) => s + r.rejected, 0)}</td>
                      <td className="px-4 py-3">
                        {(() => {
                          const tot = restaurantTableData.reduce((s, r) => s + r.total, 0);
                          const del = restaurantTableData.reduce((s, r) => s + r.delivered, 0);
                          const rate = tot > 0 ? Math.round((del / tot) * 100) : 0;
                          return <span className={`text-xs font-bold ${rate >= 80 ? "text-emerald-600" : rate >= 60 ? "text-yellow-600" : "text-red-500"}`}>{rate}%</span>;
                        })()}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-foreground">{fmtPrice(restaurantTableData.reduce((s, r) => s + r.revenue, 0))}</td>
                      <td className="px-4 py-3 text-right text-sm text-muted-foreground">
                        {(() => {
                          const totalDel = restaurantTableData.reduce((s, r) => s + r.delivered, 0);
                          const totalRev = restaurantTableData.reduce((s, r) => s + r.revenue, 0);
                          return totalDel > 0 ? fmtPrice(totalRev / totalDel) : "—";
                        })()}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Category Cards + Charts */}
          {data && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Category cards */}
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CategoryCard title="Masa Müşterileri" icon={<Utensils className="w-4 h-4" />} stats={data.masa.stats} color="text-teal-600" onView={() => setActiveTab("masa")} />
                <CategoryCard title="Salon Paket" icon={<ShoppingBag className="w-4 h-4" />} stats={data.salonPaket.stats} color="text-blue-600" onView={() => setActiveTab("salonPaket")} />
                <CategoryCard title="Müşteri Uygulaması" icon={<Smartphone className="w-4 h-4" />} stats={data.musteriApp.stats} color="text-purple-600" onView={() => setActiveTab("musteriApp")} />
                <CategoryCard title="Kurye Teslimatı" icon={<Truck className="w-4 h-4" />} stats={data.kurye.stats} color="text-orange-600" onView={() => setActiveTab("kurye")} />
              </div>

              {/* Ödeme Dağılımı Pie Chart */}
              <div className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-primary" />
                  <p className="text-sm font-bold text-foreground">Ödeme Dağılımı</p>
                  <span className="text-xs text-muted-foreground ml-auto">Teslim edilenler</span>
                </div>
                {payChartData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie data={payChartData} cx="50%" cy="50%" innerRadius={45} outerRadius={72} dataKey="value" paddingAngle={3}>
                          {payChartData.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                        </Pie>
                        <Tooltip formatter={(v: any, name: string, props: any) => [`${v} sipariş (${fmtPrice(props.payload.amount)})`, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-1.5">
                      {payChartData.map(d => (
                        <div key={d.name} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.fill }} />
                            <span className="text-muted-foreground">{d.name}</span>
                          </div>
                          <span className="font-semibold text-foreground">{d.value} · {fmtPrice(d.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">Veri yok</div>
                )}
              </div>
            </div>
          )}

          {/* Sipariş Tipi Bar Chart */}
          {data && typeBarData.some(d => d.count > 0) && (
            <div className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-primary" />
                <p className="text-sm font-bold text-foreground">Sipariş Tipi Karşılaştırması</p>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={typeBarData} barCategoryGap="30%">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="teslim" name="Teslim" fill="#10b981" radius={[4,4,0,0]} />
                  <Bar dataKey="iptal" name="İptal" fill="#ef4444" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Günlük Trend + Saatlik Yoğunluk */}
          {data && grandTotal > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Günlük Sipariş Trendi */}
              <div className="bg-card border border-border rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  <p className="text-sm font-bold text-foreground">Günlük Sipariş Trendi</p>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  {dailyTrendData.length > 0 ? `${dailyTrendData.length} günlük veri` : "Bugüne ait veri"}
                </p>
                {dailyTrendData.length > 1 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={dailyTrendData} barCategoryGap="25%">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} interval={Math.max(0, Math.floor(dailyTrendData.length / 10) - 1)} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid hsl(var(--border))", fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Toplam" fill="#3b82f6" radius={[4,4,0,0]} />
                      <Bar dataKey="Teslim" fill="#10b981" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground gap-2">
                    <TrendingUp className="w-8 h-8 opacity-20" />
                    <p className="text-sm">Trend grafiği için en az 2 günlük veri gerekli</p>
                  </div>
                )}
              </div>

              {/* Saatlik Sipariş Yoğunluğu */}
              <div className="bg-card border border-border rounded-2xl p-5">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="w-4 h-4 text-primary" />
                  <p className="text-sm font-bold text-foreground">Saatlik Sipariş Yoğunluğu</p>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  En yoğun saat: <span className="font-semibold text-foreground">{peakHour.hour}:00</span>
                  {peakHour.siparis > 0 && <span className="ml-1">({peakHour.siparis} sipariş)</span>}
                </p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={hourlyData} barCategoryGap="5%">
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="hour"
                      tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
                      axisLine={false}
                      tickLine={false}
                      interval={1}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                      formatter={(v: any) => [v, "Sipariş"]}
                      labelFormatter={(label) => `${label}:00 – ${label}:59`}
                    />
                    <Bar
                      dataKey="siparis"
                      name="Sipariş"
                      radius={[3,3,0,0]}
                      fill="#a855f7"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

            </div>
          )}

          {/* Aktif Masalar */}
          {tables.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border bg-teal-50/50 dark:bg-teal-950/20">
                <Table2 className="w-5 h-5 text-teal-600" />
                <div className="flex-1">
                  <p className="font-bold text-foreground">Aktif Masalar</p>
                  <p className="text-xs text-muted-foreground">{tables.length} masa açık · Toplam {fmtPrice(tables.reduce((s, t) => s + Number(t.totalPrice), 0))}</p>
                </div>
                <div className="flex items-center gap-2 px-3 py-1 bg-teal-100 dark:bg-teal-900/30 rounded-xl">
                  <div className="w-2 h-2 bg-teal-500 rounded-full animate-pulse" />
                  <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">Canlı</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-4">
                {tables.map(t => <TableCard key={t.id} table={t} />)}
              </div>
            </div>
          )}

          {/* Kurye Performansı */}
          {data && Object.keys(courierMap).length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                <Truck className="w-5 h-5 text-orange-500" />
                <div className="flex-1">
                  <p className="font-bold text-foreground">Kurye Performansı</p>
                  <p className="text-xs text-muted-foreground">{Object.keys(courierMap).length} aktif kurye · {data.kurye.stats.total} teslimat</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/40 text-muted-foreground text-xs border-b border-border">
                      <th className="px-4 py-2.5 text-left font-semibold">Kurye</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Toplam</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Teslim</th>
                      <th className="px-4 py-2.5 text-right font-semibold">İptal</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Aktif</th>
                      <th className="px-4 py-2.5 text-left font-semibold">Başarı Oranı</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Ciro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(courierMap).map(([name, ords]) => <CourierRow key={name} name={name} orders={ords} />)}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sipariş Detay Tabs */}
          {data && (
            <div className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="border-b border-border">
                <div className="flex overflow-x-auto">
                  {tabItems.map(t => (
                    <button
                      key={t.key}
                      onClick={() => setActiveTab(activeTab === t.key ? null : t.key)}
                      className={`flex items-center gap-2 px-5 py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap flex-shrink-0 ${
                        activeTab === t.key
                          ? "border-primary text-primary bg-primary/5"
                          : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30"
                      }`}
                    >
                      <span className={activeTab === t.key ? "text-primary" : t.color}>{t.icon}</span>
                      {t.label}
                      <span className={`ml-1 text-xs px-1.5 py-0.5 rounded-full font-medium ${
                        activeTab === t.key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}>
                        {data[t.key].stats.total}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {activeTab && (
                <div className="p-5">
                  <CategorySection data={data[activeTab]} />
                </div>
              )}
              {!activeTab && (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  Yukarıdan bir sekme seçerek sipariş detaylarını görüntüleyin
                </div>
              )}
            </div>
          )}

          {!data && !loading && (
            <div className="bg-card border border-border rounded-2xl p-16 text-center text-muted-foreground">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>Rapor yüklenemedi veya veri bulunamadı.</p>
            </div>
          )}

          </>}

          {/* ─── MUHASEBE BÖLÜMÜ ─── */}
          {activeSection === "muhasebe" && (
            <div className="space-y-6">

              {/* Muhasebe Filtreler */}
              <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Calculator className="w-4 h-4 text-primary" />
                  Muhasebe Filtresi
                  <span className="text-xs text-muted-foreground font-normal ml-1">— Günlük sistem bedeli: 50 ₺ · Uygulama komisyonu: 5 ₺/teslim edilen sipariş</span>
                </div>
                <div className="flex flex-wrap gap-3 items-center">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <select value={accRestId} onChange={e => setAccRestId(e.target.value)} className={inputCls}>
                      <option value="all">Tüm Restoranlar</option>
                      {accData?.restaurants.map(r => <option key={r.restaurantId} value={String(r.restaurantId)}>{r.restaurantName}</option>)}
                      {!accData && data?.restaurants.map(r => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <input type="date" value={accDateFrom} onChange={e => setAccDateFrom(e.target.value)} className={inputCls} />
                    <span className="text-muted-foreground text-sm">–</span>
                    <input type="date" value={accDateTo} onChange={e => setAccDateTo(e.target.value)} className={inputCls} />
                  </div>
                  <button
                    onClick={() => fetchAccounting(accRestId, accDateFrom, accDateTo)}
                    disabled={accLoading}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
                  >
                    {accLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Receipt className="w-4 h-4" />}Hesapla
                  </button>
                </div>
              </div>

              {/* Muhasebe KPI */}
              {accData && (() => {
                const gs = accData.restaurants.reduce((s, r) => s + r.totalSystemFee, 0);
                const gc = accData.restaurants.reduce((s, r) => s + r.totalCommission, 0);
                const gt = accData.restaurants.reduce((s, r) => s + r.grandTotal, 0);
                const totalDel = accData.restaurants.reduce((s, r) => s + r.rows.reduce((ss, row) => ss + row.deliveredApp, 0), 0);
                const totalActive = accData.restaurants.reduce((s, r) => s + r.activeDays, 0);
                return (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
                    <KpiCard label="Restoran Sayısı" value={accData.restaurants.length} icon={<Building2 className="w-5 h-5" />} gradient="bg-gradient-to-br from-slate-500 to-slate-700" textColor="text-white" />
                    <KpiCard label="Toplam Aktif Gün" value={totalActive} icon={<Activity className="w-5 h-5" />} gradient="bg-gradient-to-br from-teal-500 to-teal-700" textColor="text-white" />
                    <KpiCard label="Uygulama Teslim" value={totalDel} sub={`${totalDel} × ${accData.commissionPerOrder} ₺ komisyon`} icon={<Smartphone className="w-5 h-5" />} gradient="bg-gradient-to-br from-purple-500 to-purple-700" textColor="text-white" />
                    <KpiCard label="Sistem Bedeli" value={fmtPrice(gs)} icon={<Banknote className="w-5 h-5" />} gradient="bg-gradient-to-br from-blue-500 to-blue-700" textColor="text-white" />
                    <KpiCard label="Toplam Tahsilat" value={fmtPrice(gt)} sub={`${fmtPrice(gs)} sistem + ${fmtPrice(gc)} komisyon`} icon={<Receipt className="w-5 h-5" />} gradient="bg-gradient-to-br from-orange-500 to-rose-600" textColor="text-white" />
                  </div>
                );
              })()}

              {/* Restoran kartları */}
              {accData && accData.restaurants.length > 0 && (
                <div className="space-y-4">
                  {accData.restaurants.map(ra => (
                    <AccRestaurantCard key={ra.restaurantId} ra={ra} dailyFee={accData.dailyFee} commission={accData.commissionPerOrder} />
                  ))}
                </div>
              )}

              {accData && accData.restaurants.length === 0 && (
                <div className="bg-card border border-border rounded-2xl p-16 text-center text-muted-foreground">
                  <AlertTriangle className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Seçilen dönemde kayıt bulunamadı.</p>
                </div>
              )}

              {accLoading && (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}

          {/* ─── KOMİSYON BÖLÜMÜ ─── */}
          {activeSection === "komisyon" && (
            <div className="space-y-6">

              {/* Aktif Tarife Özeti */}
              {commRates.length > 0 && (() => {
                const todayDate = todayStr();
                // Global aktif tarife
                const globalRates = commRates.filter(r => r.restaurantId === null && r.effectiveFrom <= todayDate);
                const globalActive = globalRates[0] ?? null;
                // Restoran bazlı — her restoran için en son geçerli tarifeyi bul
                const restIds: number[] = [];
                for (const r of commRates) {
                  if (r.restaurantId !== null && !restIds.includes(r.restaurantId)) restIds.push(r.restaurantId);
                }
                const restActives = restIds.map(rid => {
                  const candidates = commRates.filter(r => r.restaurantId === rid && r.effectiveFrom <= todayDate);
                  return candidates[0] ?? null;
                }).filter(Boolean) as CommissionRate[];

                return (
                  <div className="space-y-3">
                    {globalActive && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Genel Tarife (Tüm Restoranlar için Varsayılan)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl p-5 text-white">
                            <div className="flex items-center gap-3 mb-2">
                              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center"><Banknote className="w-4 h-4" /></div>
                              <div><p className="text-xs opacity-80">Günlük Sistem Bedeli</p><p className="text-2xl font-bold">{globalActive.dailyFee} ₺</p></div>
                            </div>
                            <p className="text-[11px] opacity-60">{globalActive.effectiveFrom} tarihinden itibaren</p>
                          </div>
                          <div className="bg-gradient-to-br from-purple-500 to-purple-700 rounded-2xl p-5 text-white">
                            <div className="flex items-center gap-3 mb-2">
                              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center"><Smartphone className="w-4 h-4" /></div>
                              <div><p className="text-xs opacity-80">Uygulama Sipariş Komisyonu</p><p className="text-2xl font-bold">{globalActive.commissionPerOrder} ₺</p></div>
                            </div>
                            <p className="text-[11px] opacity-60">{globalActive.effectiveFrom} tarihinden itibaren</p>
                          </div>
                        </div>
                      </div>
                    )}
                    {restActives.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Restoran Bazlı Özel Tarifeler</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {restActives.map(r => (
                            <div key={r.restaurantId} className="bg-card border border-border rounded-2xl p-4">
                              <div className="font-semibold text-sm mb-3 flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-primary flex-shrink-0" />
                                <span className="truncate">{r.restaurantName}</span>
                              </div>
                              <div className="flex gap-4">
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Sistem Bedeli</p>
                                  <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{r.dailyFee} ₺</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Komisyon</p>
                                  <p className="text-lg font-bold text-purple-600 dark:text-purple-400">{r.commissionPerOrder} ₺</p>
                                </div>
                              </div>
                              <p className="text-[10px] text-muted-foreground mt-2">{r.effectiveFrom} tarihinden itibaren</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Yeni Tarife Formu */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <BadgePercent className="w-4 h-4 text-primary" />Yeni Tarife Ekle
                  <span className="text-xs text-muted-foreground font-normal ml-1">— Belirlenen tarihten itibaren geçerli olur, önceki veriler değişmez</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Uygulanan Restoran</label>
                    <select value={newRestaurantId} onChange={e => setNewRestaurantId(e.target.value)} className={inputCls}>
                      <option value="global">Genel (Tüm Restoranlar)</option>
                      {data?.restaurants.map(r => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Günlük Sistem Bedeli (₺)</label>
                    <input
                      type="number" min="0" step="0.01"
                      value={newDailyFee}
                      onChange={e => setNewDailyFee(e.target.value)}
                      placeholder="50"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Uygulama Komisyonu (₺/sipariş)</label>
                    <input
                      type="number" min="0" step="0.01"
                      value={newCommission}
                      onChange={e => setNewCommission(e.target.value)}
                      placeholder="5"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Geçerlilik Başlangıcı</label>
                    <input
                      type="date"
                      value={newEffectiveFrom}
                      onChange={e => setNewEffectiveFrom(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Not (opsiyonel)</label>
                    <input
                      type="text"
                      value={newNote}
                      onChange={e => setNewNote(e.target.value)}
                      placeholder="Güncelleme nedeni..."
                      className={inputCls}
                    />
                  </div>
                </div>
                <button
                  onClick={saveCommissionRate}
                  disabled={commSaving || !newDailyFee || !newCommission}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60"
                >
                  {commSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgePercent className="w-4 h-4" />}
                  Tarifeyi Kaydet
                </button>
              </div>

              {/* Tarife Geçmişi */}
              <div className="bg-card border border-border rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <CalendarDays className="w-4 h-4 text-primary" />Tarife Geçmişi
                  </div>
                  <button onClick={fetchCommissionRates} disabled={commLoading} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
                    {commLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}Yenile
                  </button>
                </div>
                {commLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : commRates.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground text-sm">Henüz tarife eklenmemiş</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="px-4 py-3 text-left font-semibold text-muted-foreground">#</th>
                          <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Restoran</th>
                          <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Geçerlilik Başlangıcı</th>
                          <th className="px-4 py-3 text-right font-semibold text-muted-foreground">Günlük Sistem Bedeli</th>
                          <th className="px-4 py-3 text-right font-semibold text-muted-foreground">Uygulama Komisyonu</th>
                          <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Not</th>
                          <th className="px-4 py-3 text-left font-semibold text-muted-foreground">Eklenme</th>
                        </tr>
                      </thead>
                      <tbody>
                        {commRates.map(r => (
                          <tr key={r.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-3 text-muted-foreground text-xs">{r.id}</td>
                            <td className="px-4 py-3">
                              {r.restaurantId === null
                                ? <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium"><Globe className="w-3 h-3" />Genel</span>
                                : <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium"><Building2 className="w-3 h-3" />{r.restaurantName}</span>
                              }
                            </td>
                            <td className="px-4 py-3 font-medium">{r.effectiveFrom}</td>
                            <td className="px-4 py-3 text-right font-bold text-blue-600 dark:text-blue-400">{r.dailyFee} ₺</td>
                            <td className="px-4 py-3 text-right font-bold text-purple-600 dark:text-purple-400">{r.commissionPerOrder} ₺</td>
                            <td className="px-4 py-3 text-muted-foreground text-xs">{r.note ?? "—"}</td>
                            <td className="px-4 py-3 text-muted-foreground text-xs">{new Date(r.createdAt).toLocaleDateString("tr-TR")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      </main>

      {/* Türkiye Haritası Modalı */}
      {turkeyMapOpen && (() => {
        const REGIONS = [
          {
            name: "Marmara", color: "blue",
            bg: "bg-blue-500", light: "bg-blue-50 dark:bg-blue-950/40", border: "border-blue-200 dark:border-blue-800",
            text: "text-blue-700 dark:text-blue-300", badge: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
            provinces: ["İstanbul","Tekirdağ","Edirne","Kırklareli","Kocaeli","Sakarya","Düzce","Bursa","Balıkesir","Çanakkale","Yalova","Bilecik"],
          },
          {
            name: "Ege", color: "cyan",
            bg: "bg-cyan-500", light: "bg-cyan-50 dark:bg-cyan-950/40", border: "border-cyan-200 dark:border-cyan-800",
            text: "text-cyan-700 dark:text-cyan-300", badge: "bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300",
            provinces: ["İzmir","Manisa","Aydın","Denizli","Muğla","Uşak","Afyonkarahisar","Kütahya"],
          },
          {
            name: "Akdeniz", color: "orange",
            bg: "bg-orange-500", light: "bg-orange-50 dark:bg-orange-950/40", border: "border-orange-200 dark:border-orange-800",
            text: "text-orange-700 dark:text-orange-300", badge: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300",
            provinces: ["Antalya","Isparta","Burdur","Adana","Mersin","Hatay","Kahramanmaraş","Osmaniye"],
          },
          {
            name: "İç Anadolu", color: "amber",
            bg: "bg-amber-500", light: "bg-amber-50 dark:bg-amber-950/40", border: "border-amber-200 dark:border-amber-800",
            text: "text-amber-700 dark:text-amber-300", badge: "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
            provinces: ["Ankara","Konya","Eskişehir","Aksaray","Karaman","Kırıkkale","Kırşehir","Nevşehir","Niğde","Sivas","Yozgat","Çankırı"],
          },
          {
            name: "Karadeniz", color: "green",
            bg: "bg-green-600", light: "bg-green-50 dark:bg-green-950/40", border: "border-green-200 dark:border-green-800",
            text: "text-green-700 dark:text-green-300", badge: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300",
            provinces: ["Zonguldak","Karabük","Bartın","Kastamonu","Sinop","Samsun","Ordu","Giresun","Trabzon","Rize","Artvin","Bolu","Amasya","Tokat","Çorum","Gümüşhane","Bayburt"],
          },
          {
            name: "Doğu Anadolu", color: "purple",
            bg: "bg-purple-600", light: "bg-purple-50 dark:bg-purple-950/40", border: "border-purple-200 dark:border-purple-800",
            text: "text-purple-700 dark:text-purple-300", badge: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
            provinces: ["Erzurum","Erzincan","Kars","Ardahan","Iğdır","Ağrı","Van","Bitlis","Muş","Bingöl","Tunceli","Elazığ","Malatya","Adıyaman","Hakkari"],
          },
          {
            name: "Güneydoğu Anadolu", color: "red",
            bg: "bg-red-600", light: "bg-red-50 dark:bg-red-950/40", border: "border-red-200 dark:border-red-800",
            text: "text-red-700 dark:text-red-300", badge: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
            provinces: ["Gaziantep","Şanlıurfa","Diyarbakır","Mardin","Batman","Şırnak","Siirt","Kilis"],
          },
        ];

        const provinceRestaurants = selectedProvince
          ? allRestaurants.filter(r => r.city === selectedProvince)
          : [];

        return (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setTurkeyMapOpen(false)}>
            <div
              className="bg-card border border-border rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-border flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
                    <Map className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-bold text-foreground text-lg">Türkiye İl Haritası</h2>
                    <p className="text-xs text-muted-foreground">İle tıklayarak restoranlarınızı görüntüleyin</p>
                  </div>
                </div>
                <button onClick={() => setTurkeyMapOpen(false)} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <div className="flex flex-1 overflow-hidden">
                {/* Left: Map */}
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {REGIONS.map(region => (
                    <div key={region.name} className={`rounded-2xl border ${region.border} ${region.light} p-3`}>
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className={`w-2 h-2 rounded-full ${region.bg}`} />
                        <span className={`text-xs font-bold uppercase tracking-wider ${region.text}`}>{region.name}</span>
                        <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${region.badge}`}>
                          {region.provinces.length} il
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {region.provinces.map(province => {
                          const hasRestaurants = allRestaurants.some(r => r.city === province);
                          const isSelected = selectedProvince === province;
                          return (
                            <button
                              key={province}
                              onClick={() => setSelectedProvince(isSelected ? null : province)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all border ${
                                isSelected
                                  ? `${region.bg} text-white border-transparent shadow-md scale-105`
                                  : hasRestaurants
                                  ? `${region.badge} border-transparent hover:scale-105`
                                  : "bg-card border-border text-muted-foreground hover:bg-secondary/60"
                              }`}
                            >
                              {province}
                              {hasRestaurants && !isSelected && (
                                <span className={`ml-1 inline-block w-1.5 h-1.5 rounded-full ${region.bg} opacity-80`} />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Right: Restaurant list */}
                <div className="w-72 border-l border-border flex flex-col flex-shrink-0">
                  <div className="px-4 py-3 border-b border-border bg-secondary/30 flex-shrink-0">
                    <p className="text-sm font-bold text-foreground">
                      {selectedProvince ? `${selectedProvince} Restoranları` : "İl Seçin"}
                    </p>
                    {selectedProvince && (
                      <p className="text-xs text-muted-foreground mt-0.5">{provinceRestaurants.length} restoran bulundu</p>
                    )}
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {!selectedProvince ? (
                      <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-10">
                        <Map className="w-10 h-10 text-muted-foreground/30" />
                        <p className="text-sm text-muted-foreground">Soldaki haritadan bir il seçin</p>
                      </div>
                    ) : provinceRestaurants.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full gap-3 text-center py-10">
                        <Store className="w-10 h-10 text-muted-foreground/30" />
                        <p className="text-sm text-muted-foreground font-medium">{selectedProvince} ilinde restoran bulunamadı</p>
                        <p className="text-xs text-muted-foreground/70">Restoran eklerken il seçilmemiş olabilir</p>
                      </div>
                    ) : (
                      provinceRestaurants.map(r => (
                        <button
                          key={r.id}
                          onClick={() => {
                            setRestaurantId(String(r.id));
                            setTurkeyMapOpen(false);
                            setActiveSection("rapor");
                          }}
                          className="w-full flex flex-col gap-1.5 px-3 py-3 rounded-xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-all text-left group"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <Store className="w-3.5 h-3.5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">{r.name}</p>
                              <p className="text-[10px] text-muted-foreground">ID: {r.id}</p>
                            </div>
                            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground rotate-[-90deg] group-hover:text-primary transition-colors flex-shrink-0" />
                          </div>
                          {(r.authorizedName || r.phone1 || r.address) && (
                            <div className="pl-9 space-y-0.5">
                              {r.authorizedName && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  <span className="font-medium">Yetkili:</span> {r.authorizedName}
                                </p>
                              )}
                              {r.phone1 && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  <span className="font-medium">Tel:</span> {r.phone1}
                                </p>
                              )}
                              {r.address && (
                                <p className="text-[11px] text-muted-foreground truncate">
                                  <span className="font-medium">Adres:</span> {r.address}
                                </p>
                              )}
                            </div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  {selectedProvince && provinceRestaurants.length > 0 && (
                    <div className="p-3 border-t border-border flex-shrink-0">
                      <p className="text-[10px] text-muted-foreground text-center">Restorana tıklayarak rapor görüntüleyin</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
