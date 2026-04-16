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
  CalendarDays, Store, Filter, Printer, CheckCircle2
} from "lucide-react";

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

const PERIOD_LABELS: Record<Period, string> = {
  today: "Bugün", week: "Son 7 Gün", month: "Bu Ay", year: "Bu Yıl", custom: "Özel Tarih", all: "Tüm Zamanlar",
};
const STATUS_MAP: Record<string, { label: string; cls: string; pCls: string }> = {
  pending:      { label: "Bekliyor",      cls: "bg-yellow-100 text-yellow-700",  pCls: "color:#92400e;background:#fef3c7" },
  preparing:    { label: "Hazırlanıyor",  cls: "bg-blue-100 text-blue-700",      pCls: "color:#1e40af;background:#dbeafe" },
  salon_open:   { label: "Masa Açık",     cls: "bg-teal-100 text-teal-700",      pCls: "color:#0f766e;background:#ccfbf1" },
  "on-the-way": { label: "Yolda",         cls: "bg-orange-100 text-orange-700",  pCls: "color:#c2410c;background:#ffedd5" },
  delivered:    { label: "Teslim Edildi", cls: "bg-emerald-100 text-emerald-700",pCls: "color:#065f46;background:#d1fae5" },
  rejected:     { label: "İptal/Red",     cls: "bg-red-100 text-red-700",        pCls: "color:#991b1b;background:#fee2e2" },
};
const PAY_MAP: Record<string, string> = { cash: "Nakit", card: "Kart", online: "Online" };

function fmtPrice(v: string | number) {
  return Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
}
function fmtDate(d: string | null) {
  if (!d) return "—";
  return new Date(d).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function todayStr() { return new Date().toISOString().slice(0, 10); }

// ─── Mini stat card ──────────────────────────────────────────────────────────
function MiniStat({ label, value, cls }: { label: string; value: string | number; cls: string }) {
  return (
    <div className={`rounded-xl px-3 py-2 text-center min-w-0 ${cls}`}>
      <p className="text-lg font-bold leading-tight">{value}</p>
      <p className="text-xs font-medium opacity-80 leading-tight mt-0.5">{label}</p>
    </div>
  );
}

// ─── Interactive order row ───────────────────────────────────────────────────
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

// ─── Interactive category section ────────────────────────────────────────────
function CategorySection({ data }: { data: CategoryData }) {
  const [showAll, setShowAll] = useState(false);
  const { stats, orders } = data;
  const visible = showAll ? orders : orders.slice(0, 50);
  const delivRate = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <MiniStat label="Toplam"        value={stats.total}           cls="bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300" />
        <MiniStat label="Teslim"        value={stats.delivered}       cls="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300" />
        <MiniStat label="İptal / Red"   value={stats.rejected}        cls="bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300" />
        <MiniStat label="Aktif"         value={stats.active}          cls="bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-300" />
        <MiniStat label={`Teslim Cirosu (${delivRate}%)`} value={fmtPrice(stats.revenue)} cls="bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300" />
        <MiniStat label="Tüm Ciro"      value={fmtPrice(stats.totalRevenue)} cls="bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300" />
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

// ─── Genel Özet Tablosu ──────────────────────────────────────────────────────
function SummaryTable({ data, onTabClick }: { data: ReportData; onTabClick?: (t: Tab) => void }) {
  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: "masa",       label: "Masa Müşterileri",  icon: <Utensils className="w-4 h-4" /> },
    { key: "salonPaket", label: "Salon Paket",        icon: <ShoppingBag className="w-4 h-4" /> },
    { key: "musteriApp", label: "Müşteri Uygulaması", icon: <Smartphone className="w-4 h-4" /> },
    { key: "kurye",      label: "Kurye Teslimatı",    icon: <Truck className="w-4 h-4" /> },
  ];
  const grandTotal    = data.masa.stats.total    + data.salonPaket.stats.total    + data.musteriApp.stats.total;
  const grandDel      = data.masa.stats.delivered + data.salonPaket.stats.delivered + data.musteriApp.stats.delivered;
  const grandRej      = data.masa.stats.rejected  + data.salonPaket.stats.rejected  + data.musteriApp.stats.rejected;
  const grandAct      = data.masa.stats.active    + data.salonPaket.stats.active    + data.musteriApp.stats.active;
  const grandRev      = data.masa.stats.revenue   + data.salonPaket.stats.revenue   + data.musteriApp.stats.revenue;
  const grandTotalRev = data.masa.stats.totalRevenue + data.salonPaket.stats.totalRevenue + data.musteriApp.stats.totalRevenue;
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
      <div className="px-4 py-3 border-b border-border bg-muted/30">
        <p className="text-sm font-bold text-foreground">Genel Özet</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground text-xs border-b border-border">
              <th className="px-4 py-2.5 text-left font-semibold">Kategori</th>
              <th className="px-4 py-2.5 text-right font-semibold">Toplam</th>
              <th className="px-4 py-2.5 text-right font-semibold">Teslim</th>
              <th className="px-4 py-2.5 text-right font-semibold">İptal/Red</th>
              <th className="px-4 py-2.5 text-right font-semibold">Aktif</th>
              <th className="px-4 py-2.5 text-right font-semibold">Teslim Cirosu</th>
              <th className="px-4 py-2.5 text-right font-semibold">Tüm Ciro</th>
            </tr>
          </thead>
          <tbody>
            {tabs.map(t => {
              const s = data[t.key].stats;
              return (
                <tr key={t.key} onClick={() => onTabClick?.(t.key)} className={`border-b border-border transition-colors ${onTabClick ? "hover:bg-muted/20 cursor-pointer" : ""}`}>
                  <td className="px-4 py-3"><span className="flex items-center gap-2 font-medium text-foreground"><span className="text-muted-foreground">{t.icon}</span>{t.label}</span></td>
                  <td className="px-4 py-3 text-right font-bold text-foreground">{s.total}</td>
                  <td className="px-4 py-3 text-right text-emerald-600 font-semibold">{s.delivered}</td>
                  <td className="px-4 py-3 text-right text-red-500 font-semibold">{s.rejected}</td>
                  <td className="px-4 py-3 text-right text-yellow-600 font-semibold">{s.active}</td>
                  <td className="px-4 py-3 text-right font-semibold text-foreground">{fmtPrice(s.revenue)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-muted-foreground">{fmtPrice(s.totalRevenue)}</td>
                </tr>
              );
            })}
            <tr className="bg-muted/30 font-bold border-t-2 border-border">
              <td className="px-4 py-3 text-foreground text-sm">TOPLAM</td>
              <td className="px-4 py-3 text-right text-foreground">{grandTotal}</td>
              <td className="px-4 py-3 text-right text-emerald-600">{grandDel}</td>
              <td className="px-4 py-3 text-right text-red-500">{grandRej}</td>
              <td className="px-4 py-3 text-right text-yellow-600">{grandAct}</td>
              <td className="px-4 py-3 text-right text-foreground">{fmtPrice(grandRev)}</td>
              <td className="px-4 py-3 text-right text-muted-foreground">{fmtPrice(grandTotalRev)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Print-only report (all orders, no 50 limit) ─────────────────────────────
function PrintReport({ data, restaurantLabel, authorizedLabel, tcNumber, taxNumber, periodLabel }: {
  data: ReportData;
  restaurantLabel: string;
  authorizedLabel: string;
  tcNumber: string;
  taxNumber: string;
  periodLabel: string;
}) {
  const categories: { key: Tab; label: string }[] = [
    { key: "masa",       label: "Masa Müşterileri" },
    { key: "salonPaket", label: "Salon Paket" },
    { key: "musteriApp", label: "Müşteri Uygulaması" },
    { key: "kurye",      label: "Kurye Teslimatları" },
  ];

  return (
    <div style={{ fontFamily: "Arial, sans-serif", color: "#111", fontSize: 12 }}>
      {/* Başlık */}
      <div style={{ borderBottom: "2px solid #FF5722", paddingBottom: 10, marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            {authorizedLabel && (
              <div style={{ fontSize: 18, fontWeight: 700, color: "#FF5722", lineHeight: 1.2 }}>{authorizedLabel}</div>
            )}
            {authorizedLabel && (tcNumber || taxNumber) && (
              <div style={{ fontSize: 11, color: "#555", marginTop: 2, lineHeight: 1.6 }}>
                {tcNumber && <span>TC: <strong>{tcNumber}</strong></span>}
                {tcNumber && taxNumber && <span style={{ margin: "0 6px" }}>·</span>}
                {taxNumber && <span>Vergi No: <strong>{taxNumber}</strong></span>}
              </div>
            )}
            <div style={{ fontSize: authorizedLabel ? 13 : 18, fontWeight: authorizedLabel ? 600 : 700, color: authorizedLabel ? "#333" : "#FF5722", marginTop: authorizedLabel ? 4 : 0 }}>{restaurantLabel}</div>
            <div style={{ fontSize: 11, color: "#777", marginTop: 5 }}>
              <strong>Dönem:</strong> {periodLabel} &nbsp;|&nbsp;
              <strong>Oluşturulma:</strong> {new Date().toLocaleString("tr-TR")}
            </div>
          </div>
          <div style={{ fontSize: 10, color: "#aaa", textAlign: "right", marginTop: 2 }}>Sipariş Raporu</div>
        </div>
      </div>

      {/* Genel özet tablosu */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6, color: "#333" }}>Genel Özet</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10, tableLayout: "fixed" }}>
          <colgroup>
            <col style={{ width: "28%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "15%" }} />
            <col style={{ width: "16%" }} />
          </colgroup>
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
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", fontWeight: 600 }}>{c.label}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", fontWeight: 700 }}>{s.total}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#059669" }}>{s.delivered}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#dc2626" }}>{s.rejected}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#d97706" }}>{s.active}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right" }}>{fmtPrice(s.revenue)}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#555" }}>{fmtPrice(s.totalRevenue)}</td>
                </tr>
              );
            })}
            {/* Genel toplam */}
            {(() => {
              const g = {
                total: data.masa.stats.total + data.salonPaket.stats.total + data.musteriApp.stats.total,
                del: data.masa.stats.delivered + data.salonPaket.stats.delivered + data.musteriApp.stats.delivered,
                rej: data.masa.stats.rejected + data.salonPaket.stats.rejected + data.musteriApp.stats.rejected,
                act: data.masa.stats.active + data.salonPaket.stats.active + data.musteriApp.stats.active,
                rev: data.masa.stats.revenue + data.salonPaket.stats.revenue + data.musteriApp.stats.revenue,
                tot: data.masa.stats.totalRevenue + data.salonPaket.stats.totalRevenue + data.musteriApp.stats.totalRevenue,
              };
              return (
                <tr style={{ background: "#f9fafb", fontWeight: 700 }}>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px" }}>TOPLAM</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right" }}>{g.total}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#059669" }}>{g.del}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#dc2626" }}>{g.rej}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#d97706" }}>{g.act}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right" }}>{fmtPrice(g.rev)}</td>
                  <td style={{ border: "1px solid #ddd", padding: "5px 8px", textAlign: "right", color: "#555" }}>{fmtPrice(g.tot)}</td>
                </tr>
              );
            })()}
          </tbody>
        </table>
      </div>

      {/* Kategori detayları */}
      {categories.map(c => {
        const { stats, orders } = data[c.key];
        const delivRate = stats.total > 0 ? Math.round((stats.delivered / stats.total) * 100) : 0;
        return (
          <div key={c.key} style={{ marginBottom: 18, pageBreakBefore: "auto" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#FF5722", marginBottom: 5, borderBottom: "1px solid #fce7d9", paddingBottom: 3 }}>
              {c.label}
              <span style={{ fontSize: 10, fontWeight: 400, color: "#555", marginLeft: 10 }}>
                {stats.total} sipariş · {stats.delivered} teslim · {stats.rejected} iptal · {delivRate}% teslim · Ciro: {fmtPrice(stats.revenue)}
              </span>
            </div>
            {orders.length === 0 ? (
              <p style={{ color: "#999", fontSize: 10, fontStyle: "italic" }}>Bu kategoride sipariş bulunmuyor.</p>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9, tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "18%" }} />
                  <col style={{ width: "16%" }} />
                  <col style={{ width: "14%" }} />
                  <col style={{ width: "8%" }} />
                  <col style={{ width: "13%" }} />
                  <col style={{ width: "23%" }} />
                </colgroup>
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    {["No","Restoran","Müşteri/Masa","Durum","Ödeme","Tutar","Tarih"].map(h => (
                      <th key={h} style={{ border: "1px solid #ddd", padding: "3px 4px", textAlign: h === "Tutar" ? "right" : "left", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o, idx) => {
                    const st = STATUS_MAP[o.status];
                    return (
                      <tr key={o.id} style={{ background: idx % 2 === 0 ? "#fff" : "#fafafa" }}>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>#{o.monthlyNumber ?? o.dailyNumber ?? o.id}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.restaurantName}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.tableNumber ? `Masa ${o.tableNumber}` : o.phoneNumber || "—"}</td>
                        <td style={{ border: "1px solid #ddd", padding: "3px 4px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {st?.label ?? o.status}
                        </td>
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

      <div style={{ borderTop: "1px solid #ddd", paddingTop: 8, fontSize: 10, color: "#999", textAlign: "center" }}>
        ÇD Döner GO — Yönetici Raporu &nbsp;·&nbsp; {new Date().toLocaleString("tr-TR")}
      </div>
    </div>
  );
}

// ─── Ana Sayfa ───────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const [, navigate] = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [period, setPeriod] = useState<Period>("today");
  const [restaurantId, setRestaurantId] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState(todayStr());
  const [dateTo, setDateTo] = useState(todayStr());
  const [activeTab, setActiveTab] = useState<Tab>("masa");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  // Print CSS — inject once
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

  const toggleSidebar = () => {
    setCollapsed(prev => { const next = !prev; localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0"); return next; });
  };

  const fetchReport = useCallback(async (p: Period, rId: string, dFrom: string, dTo: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (p === "custom") {
        params.set("dateFrom", dFrom);
        params.set("dateTo", dTo);
        params.set("period", "all");
      } else {
        params.set("period", p);
      }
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

  useEffect(() => {
    if (period === "custom" && (!dateFrom || !dateTo)) return;
    fetchReport(period, restaurantId, dateFrom, dateTo);
  }, [period, restaurantId, fetchReport]);

  const applyCustom = () => {
    if (!dateFrom || !dateTo) return;
    fetchReport("custom", restaurantId, dateFrom, dateTo);
  };

  const selectedRestaurant = restaurantId === "all" ? null : data?.restaurants.find(r => String(r.id) === restaurantId);
  const restaurantLabel = restaurantId === "all" ? "Tüm Restoranlar" : selectedRestaurant?.name ?? restaurantId;
  const authorizedLabel = selectedRestaurant?.authorizedName ?? "";
  const tcNumberLabel = selectedRestaurant?.tcNumber ?? "";
  const taxNumberLabel = selectedRestaurant?.taxNumber ?? "";

  const periodLabel = period === "custom"
    ? `${dateFrom} – ${dateTo}`
    : PERIOD_LABELS[period];

  const tabs: { key: Tab; label: string; icon: React.ReactNode; color: string }[] = [
    { key: "masa",       label: "Masa",         icon: <Utensils className="w-4 h-4" />,    color: "text-teal-600" },
    { key: "salonPaket", label: "Salon Paket",   icon: <ShoppingBag className="w-4 h-4" />, color: "text-blue-600" },
    { key: "musteriApp", label: "Müşteri Uyg.",  icon: <Smartphone className="w-4 h-4" />,  color: "text-purple-600" },
    { key: "kurye",      label: "Kurye",         icon: <Truck className="w-4 h-4" />,       color: "text-orange-600" },
  ];

  const inputCls = "px-3 py-1.5 rounded-xl border border-border bg-card text-sm text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <div className="flex min-h-screen bg-background">

      {/* ── Print-only view ────────────────────────────────────── */}
      <div className="print-only p-0">
        {data && <PrintReport data={data} restaurantLabel={restaurantLabel} authorizedLabel={authorizedLabel} tcNumber={tcNumberLabel} taxNumber={taxNumberLabel} periodLabel={periodLabel} />}
      </div>

      {/* ── Sidebar ─────────────────────────────────────────────── */}
      <aside className={`no-print ${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}>
        <div className={`flex items-center border-b border-sidebar-border ${collapsed ? "justify-center px-0 py-5" : "gap-3 px-4 py-5"}`}>
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (<div className="flex-1 min-w-0"><p className="text-white font-bold text-sm leading-tight">Administrator</p><p className="text-slate-400 text-xs">muratsen</p></div>)}
          <button onClick={toggleSidebar} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0" title={collapsed ? "Menüyü Aç" : "Menüyü Kapat"}>
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1">
          <div onClick={() => navigate("/")} title="Restoranlar" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />{!collapsed && "Restoranlar"}
          </div>
          <div title="Raporlar" className={`flex items-center rounded-xl bg-sidebar-accent text-white text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <BarChart3 className="w-4 h-4 flex-shrink-0" />{!collapsed && "Raporlar"}
          </div>
          <div onClick={() => navigate("/backup")} title="Yedek / Arşiv" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <Archive className="w-4 h-4 flex-shrink-0" />{!collapsed && "Yedek / Arşiv"}
          </div>
          <div onClick={() => navigate("/settings")} title="Ayarlar" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <Settings className="w-4 h-4 flex-shrink-0" />{!collapsed && "Ayarlar"}
          </div>
          <a href={`https://${PROD}`} target="_blank" rel="noopener noreferrer" title="Canlı Site" className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all no-underline ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <Globe className="w-4 h-4 flex-shrink-0" />{!collapsed && <><span>Canlı Site</span><ExternalLink className="w-3 h-3 ml-auto" /></>}
          </a>
        </nav>
        <div className="px-2 py-4 border-t border-sidebar-border">
          <button onClick={() => { logout(); navigate("/login"); }} title="Çıkış Yap" className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}>
            <LogOut className="w-4 h-4 flex-shrink-0" />{!collapsed && "Çıkış Yap"}
          </button>
        </div>
      </aside>

      {/* ── Main ────────────────────────────────────────────────── */}
      <main className={`no-print ${collapsed ? "ml-14" : "ml-60"} flex-1 p-6 transition-all duration-300 min-w-0`}>
        <div className="max-w-7xl mx-auto">

          {/* Header */}
          <div className="flex items-start justify-between mb-5 flex-wrap gap-3">
            <div>
              <h1 className="text-2xl font-bold text-foreground flex items-center gap-2"><BarChart3 className="w-6 h-6 text-primary" />Sipariş Raporları</h1>
              <p className="text-muted-foreground text-sm mt-0.5">Tüm restoranların sipariş verileri — yalnızca administrator erişimi</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                disabled={!data || loading}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                <Printer className="w-4 h-4" /> Yazdır / PDF
              </button>
              <button onClick={() => fetchReport(period, restaurantId, dateFrom, dateTo)} disabled={loading} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-muted hover:bg-muted/70 text-sm font-semibold transition-colors disabled:opacity-60">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}Yenile
              </button>
            </div>
          </div>

          {/* ── Filtreler ─────────────────────────────────────── */}
          <div className="bg-card border border-border rounded-2xl p-4 mb-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Filter className="w-4 h-4 text-primary" />Filtreler
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <select value={restaurantId} onChange={e => setRestaurantId(e.target.value)} className={inputCls}>
                  <option value="all">Tüm Restoranlar</option>
                  {data?.restaurants.map(r => <option key={r.id} value={String(r.id)}>{r.name}</option>)}
                </select>
              </div>
              <div className="flex bg-muted rounded-xl p-1 gap-1 flex-wrap">
                {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
                  <button
                    key={p}
                    onClick={() => setPeriod(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${period === p ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {p === "custom" ? <><CalendarDays className="w-3 h-3 inline mr-1" />{PERIOD_LABELS[p]}</> : PERIOD_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>
            {period === "custom" && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Başlangıç</label>
                  <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className={inputCls} />
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Bitiş</label>
                  <input type="date" value={dateTo} min={dateFrom} onChange={e => setDateTo(e.target.value)} className={inputCls} />
                </div>
                <button onClick={applyCustom} disabled={!dateFrom || !dateTo || loading} className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}Uygula
                </button>
              </div>
            )}
          </div>

          {/* Yükleniyor */}
          {loading && <div className="flex items-center justify-center py-24"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>}

          {/* İçerik */}
          {!loading && data && (
            <>
              <SummaryTable data={data} onTabClick={t => setActiveTab(t)} />

              <div className="flex gap-2 mb-5 flex-wrap">
                {tabs.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${activeTab === t.key ? "bg-primary text-primary-foreground shadow-sm" : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/70"}`}
                  >
                    {t.icon}{t.label}
                    <span className={`text-xs font-bold ml-0.5 ${activeTab === t.key ? "opacity-80" : ""}`}>({data[t.key].stats.total})</span>
                  </button>
                ))}
              </div>

              <CategorySection data={data[activeTab]} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
