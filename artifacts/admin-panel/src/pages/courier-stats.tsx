import { useState, useMemo, useCallback, useEffect } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency, formatPhone } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { isToday, isThisWeek, isThisMonth, isThisYear, format, startOfDay, endOfDay } from "date-fns";
import { tr } from "date-fns/locale";
import {
  Package, TrendingUp, Bike, ChevronDown, ChevronUp,
  MapPin, Clock, CreditCard, Banknote, Phone, Calendar, FileDown,
  Send, PackageCheck, Hourglass, Trash2,
} from "lucide-react";

type Period = "today" | "week" | "month" | "year" | "custom";

const PERIOD_LABELS: Record<Period, string> = {
  today: "Günlük",
  week: "Haftalık",
  month: "Aylık",
  year: "Yıllık",
  custom: "Özel Tarih",
};

function todayStr() {
  return format(new Date(), "yyyy-MM-dd");
}

function filterByPeriod(
  date: Date,
  period: Period,
  customStart: string,
  customEnd: string
): boolean {
  if (period === "today") return isToday(date);
  if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
  if (period === "month") return isThisMonth(date);
  if (period === "year") return isThisYear(date);
  if (period === "custom") {
    const start = startOfDay(new Date(customStart));
    const end = endOfDay(new Date(customEnd));
    return date >= start && date <= end;
  }
  return true;
}

function periodLabel(period: Period, customStart: string, customEnd: string): string {
  if (period === "custom") {
    if (customStart === customEnd) return format(new Date(customStart), "d MMMM yyyy", { locale: tr });
    return `${format(new Date(customStart), "d MMM yyyy", { locale: tr })} – ${format(new Date(customEnd), "d MMM yyyy", { locale: tr })}`;
  }
  return PERIOD_LABELS[period];
}

function exportReport(
  couriersData: Array<{
    id: number;
    firstName: string;
    lastName: string;
    phone: string;
    periodOrders: Array<{
      id: number;
      phoneNumber: string;
      deliveryAddress?: string | null;
      paymentMethod: string;
      totalPrice: string | number;
      createdAt: string;
    }>;
  }>,
  period: Period,
  customStart: string,
  customEnd: string,
  totalOrders: number,
  totalRevenue: number,
  totalCash: number,
  totalCard: number
) {
  const label = periodLabel(period, customStart, customEnd);
  const now = format(new Date(), "d MMMM yyyy HH:mm", { locale: tr });

  const fmt = (n: number) =>
    n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

  const courierRows = couriersData.map((courier) => {
    const cash = courier.periodOrders.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + Number(o.totalPrice), 0);
    const card = courier.periodOrders.filter(o => o.paymentMethod === "card").reduce((s, o) => s + Number(o.totalPrice), 0);
    const total = cash + card;
    const cashCount = courier.periodOrders.filter(o => o.paymentMethod === "cash").length;
    const cardCount = courier.periodOrders.filter(o => o.paymentMethod === "card").length;

    const orderRows = courier.periodOrders
      .slice()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((o) => `
        <tr>
          <td>${format(new Date(o.createdAt), "d MMM HH:mm", { locale: tr })}</td>
          <td>${formatPhone(o.phoneNumber)}</td>
          <td>${o.deliveryAddress}</td>
          <td class="${o.paymentMethod === "cash" ? "cash" : "card"}">${o.paymentMethod === "cash" ? "Nakit" : "Kart"}</td>
          <td class="amount">${fmt(Number(o.totalPrice))}</td>
        </tr>
      `).join("");

    return `
      <div class="courier-block">
        <div class="courier-header">
          <div class="courier-avatar">${courier.firstName[0] ?? ""}${courier.lastName[0] ?? ""}</div>
          <div>
            <div class="courier-name">${courier.firstName} ${courier.lastName}</div>
            <div class="courier-phone">${courier.phone}</div>
          </div>
          <div class="courier-summary">
            <span class="badge cash-badge">Nakit: ${fmt(cash)} (${cashCount} sipariş)</span>
            <span class="badge card-badge">Kart: ${fmt(card)} (${cardCount} sipariş)</span>
            <span class="badge total-badge">Toplam: ${fmt(total)}</span>
          </div>
        </div>
        ${courier.periodOrders.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Tarih/Saat</th>
              <th>Telefon</th>
              <th>Adres</th>
              <th>Ödeme</th>
              <th class="amount">Tutar</th>
            </tr>
          </thead>
          <tbody>${orderRows}</tbody>
        </table>` : `<div class="no-order">Bu dönemde teslimat yok</div>`}
      </div>
    `;
  }).join("");

  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8" />
<title>Kurye İstatistikleri — ${label}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #111; background: #fff; padding: 24px; }
  .report-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #FF5722; padding-bottom: 12px; margin-bottom: 20px; }
  .report-title { font-size: 20px; font-weight: 800; color: #FF5722; }
  .report-subtitle { font-size: 12px; color: #666; margin-top: 2px; }
  .report-meta { text-align: right; font-size: 11px; color: #666; }
  .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 24px; }
  .summary-card { border: 1px solid #e5e5e5; border-radius: 10px; padding: 12px; }
  .summary-label { font-size: 10px; color: #888; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px; }
  .summary-value { font-size: 18px; font-weight: 800; margin-top: 4px; }
  .summary-value.orange { color: #FF5722; }
  .summary-value.green { color: #16a34a; }
  .summary-value.blue { color: #2563eb; }
  .summary-value.gray { color: #111; }
  .courier-block { margin-bottom: 24px; border: 1px solid #e5e5e5; border-radius: 12px; overflow: hidden; page-break-inside: avoid; }
  .courier-header { display: flex; align-items: center; gap: 12px; background: #f9f9f9; padding: 12px 16px; border-bottom: 1px solid #e5e5e5; flex-wrap: wrap; }
  .courier-avatar { width: 36px; height: 36px; border-radius: 50%; background: #FF5722; color: white; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .courier-name { font-weight: 700; font-size: 13px; }
  .courier-phone { font-size: 11px; color: #666; margin-top: 1px; }
  .courier-summary { display: flex; gap: 6px; flex-wrap: wrap; margin-left: auto; }
  .badge { display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; }
  .cash-badge { background: #dcfce7; color: #15803d; }
  .card-badge { background: #dbeafe; color: #1d4ed8; }
  .total-badge { background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; }
  table { width: 100%; border-collapse: collapse; }
  thead tr { background: #fff7ed; }
  th { padding: 8px 12px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #888; font-weight: 700; border-bottom: 1px solid #f0f0f0; }
  td { padding: 8px 12px; border-bottom: 1px solid #f7f7f7; font-size: 12px; }
  tr:last-child td { border-bottom: none; }
  .amount { text-align: right; font-weight: 700; }
  .cash { color: #15803d; font-weight: 600; }
  .card { color: #1d4ed8; font-weight: 600; }
  .no-order { padding: 16px; text-align: center; color: #999; font-style: italic; }
  .footer { margin-top: 24px; border-top: 1px solid #e5e5e5; padding-top: 10px; text-align: center; font-size: 10px; color: #aaa; }
  @media print {
    body { padding: 12px; }
    .courier-block { page-break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="report-header">
    <div>
      <div class="report-title">ÇD Döner GO — Kurye Raporu</div>
      <div class="report-subtitle">Dönem: ${label}</div>
    </div>
    <div class="report-meta">
      Oluşturulma: ${now}<br/>
      Toplam ${couriersData.length} kurye
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-card">
      <div class="summary-label">Toplam Sipariş</div>
      <div class="summary-value gray">${totalOrders}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Toplam Ciro</div>
      <div class="summary-value orange">${fmt(totalRevenue)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Nakit Toplam</div>
      <div class="summary-value green">${fmt(totalCash)}</div>
    </div>
    <div class="summary-card">
      <div class="summary-label">Kart Toplam</div>
      <div class="summary-value blue">${fmt(totalCard)}</div>
    </div>
  </div>

  ${couriersData.length === 0 ? '<div class="no-order" style="padding:32px;font-size:14px;">Bu dönemde teslimat kaydı bulunamadı.</div>' : courierRows}

  <div class="footer">ÇD Döner GO Admin Paneli &mdash; Otomatik oluşturuldu</div>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 600);
}

type Courier = { id: number; firstName: string; lastName: string; isActive: boolean };
type ManualTask = { id: number; courierId: number; amount: number; note: string | null; status: string; createdAt: string };

export default function CourierStats() {
  const { toast } = useToast();
  const [period, setPeriod] = useState<Period>("today");
  const [expandedCourier, setExpandedCourier] = useState<number | null>(null);
  const [customStart, setCustomStart] = useState(todayStr);
  const [customEnd, setCustomEnd] = useState(todayStr);

  // Manuel görev state
  const [allCouriers, setAllCouriers] = useState<Courier[]>([]);
  const [manualCourierId, setManualCourierId] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [sendingTask, setSendingTask] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);
  const [manualTasks, setManualTasks] = useState<ManualTask[]>([]);

  const loadManualTasks = useCallback(async () => {
    const res = await fetch("/api/couriers/manual-tasks");
    if (res.ok) setManualTasks(await res.json());
  }, []);

  useEffect(() => {
    fetch("/api/couriers").then(r => r.ok ? r.json() : []).then(setAllCouriers);
    loadManualTasks();
  }, [loadManualTasks]);

  const sendManualTask = async () => {
    if (!manualCourierId || !manualAmount || Number(manualAmount) <= 0) return;
    setSendingTask(true);
    try {
      const res = await fetch("/api/couriers/manual-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: Number(manualCourierId), amount: Number(manualAmount), note: manualNote || undefined }),
      });
      if (res.ok) {
        toast({ title: "Görev gönderildi" });
        setManualAmount(""); setManualNote("");
        loadManualTasks();
      }
    } finally { setSendingTask(false); }
  };

  const deleteManualTask = async (id: number) => {
    setDeletingTaskId(id);
    try {
      const res = await fetch(`/api/couriers/manual-tasks/${id}`, { method: "DELETE" });
      if (res.ok) { toast({ title: "Görev silindi" }); loadManualTasks(); }
    } finally { setDeletingTaskId(null); }
  };

  const { data: allOrders = [], isLoading } = useListAdminOrders();

  const couriersData = useMemo(() => {
    const ordersWithCourier = allOrders.filter(
      (o) => o.courierId != null && o.status !== "rejected"
    );

    const map = new Map<number, {
      id: number;
      firstName: string;
      lastName: string;
      phone: string;
      periodOrders: typeof ordersWithCourier;
      todayCount: number;
      weekCount: number;
      monthCount: number;
      yearCount: number;
    }>();

    for (const o of ordersWithCourier) {
      const cid = o.courierId!;
      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          firstName: o.courierFirstName ?? "",
          lastName: o.courierLastName ?? "",
          phone: o.courierPhone ?? "",
          periodOrders: [],
          todayCount: 0,
          weekCount: 0,
          monthCount: 0,
          yearCount: 0,
        });
      }
      const entry = map.get(cid)!;
      const d = new Date(o.createdAt);
      if (isThisYear(d)) entry.yearCount++;
      if (isToday(d)) entry.todayCount++;
      if (isThisWeek(d, { weekStartsOn: 1 })) entry.weekCount++;
      if (isThisMonth(d)) entry.monthCount++;
      if (filterByPeriod(d, period, customStart, customEnd)) entry.periodOrders.push(o);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.periodOrders.length - a.periodOrders.length
    );
  }, [allOrders, period, customStart, customEnd]);

  const totalOrdersInPeriod = couriersData.reduce((s, c) => s + c.periodOrders.length, 0);
  const totalRevenueInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders.reduce((r, o) => r + Number(o.totalPrice), 0), 0
  );
  const totalCashInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders.filter(o => o.paymentMethod === "cash").reduce((r, o) => r + Number(o.totalPrice), 0), 0
  );
  const totalCardInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders.filter(o => o.paymentMethod === "card").reduce((r, o) => r + Number(o.totalPrice), 0), 0
  );

  const toggle = (id: number) =>
    setExpandedCourier((prev) => (prev === id ? null : id));

  const handleExport = () => {
    exportReport(
      couriersData,
      period,
      customStart,
      customEnd,
      totalOrdersInPeriod,
      totalRevenueInPeriod,
      totalCashInPeriod,
      totalCardInPeriod
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Kurye İstatistikleri</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Kuryeye tıklayarak sipariş detaylarını görüntüleyin
            </p>
          </div>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm shadow-primary/20 self-start"
          >
            <FileDown className="w-4 h-4" />
            Dışa Aktar / Yazdır
          </button>
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-secondary/50 rounded-xl p-1 gap-1 flex-wrap">
            {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => { setPeriod(p); setExpandedCourier(null); }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  period === p
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p === "custom" && <Calendar className="w-3.5 h-3.5" />}
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        {/* Custom date range inputs */}
        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-3 bg-card border border-border rounded-2xl p-4">
            <Calendar className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-sm font-semibold text-foreground">Tarih Aralığı:</span>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex flex-col gap-1">
                <label className="text-xs text-muted-foreground font-medium">Başlangıç</label>
                <input
                  type="date"
                  value={customStart}
                  max={customEnd}
                  onChange={(e) => {
                    setCustomStart(e.target.value);
                    setExpandedCourier(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <span className="text-muted-foreground text-sm mt-5">—</span>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-muted-foreground font-medium">Bitiş</label>
                <input
                  type="date"
                  value={customEnd}
                  min={customStart}
                  max={todayStr()}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setExpandedCourier(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </div>
            {customStart && customEnd && (
              <div className="ml-auto text-xs text-muted-foreground bg-secondary px-3 py-1.5 rounded-lg font-medium">
                {periodLabel("custom", customStart, customEnd)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Sipariş</p>
            <p className="text-xl font-bold text-foreground">{totalOrdersInPeriod}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Ciro</p>
            <p className="text-xl font-bold text-foreground">{formatCurrency(totalRevenueInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Nakit Toplam</p>
            <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(totalCashInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Kart Toplam</p>
            <p className="text-xl font-bold text-blue-700 dark:text-blue-400">{formatCurrency(totalCardInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Aktif Kurye</p>
            <p className="text-xl font-bold text-foreground">
              {couriersData.filter((c) => c.periodOrders.length > 0).length}
            </p>
          </div>
        </div>
      </div>

      {/* Courier list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : couriersData.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center">
          <Bike className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium">
            {period === "today" ? "Bugün henüz teslimat yok" :
             period === "week" ? "Bu hafta henüz teslimat yok" :
             period === "month" ? "Bu ay henüz teslimat yok" :
             period === "year" ? "Bu yıl henüz teslimat yok" :
             "Seçili tarih aralığında teslimat yok"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {couriersData.map((courier) => {
            const isExpanded = expandedCourier === courier.id;
            const periodTotal = courier.periodOrders.reduce(
              (s, o) => s + Number(o.totalPrice), 0
            );
            const cashTotal = courier.periodOrders
              .filter(o => o.paymentMethod === "cash")
              .reduce((s, o) => s + Number(o.totalPrice), 0);
            const cardTotal = courier.periodOrders
              .filter(o => o.paymentMethod === "card")
              .reduce((s, o) => s + Number(o.totalPrice), 0);
            const cashCount = courier.periodOrders.filter(o => o.paymentMethod === "cash").length;
            const cardCount = courier.periodOrders.filter(o => o.paymentMethod === "card").length;
            const initials = (courier.firstName[0] ?? "") + (courier.lastName[0] ?? "");

            return (
              <div
                key={courier.id}
                className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm transition-shadow hover:shadow-md"
              >
                <button
                  onClick={() => toggle(courier.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-secondary/30 transition-colors"
                >
                  <div className="w-11 h-11 rounded-full bg-primary/10 border-2 border-primary/25 flex items-center justify-center font-bold text-primary text-sm shrink-0">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground text-base leading-tight">
                      {courier.firstName} {courier.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {courier.phone}
                    </p>
                  </div>

                  <div className="hidden sm:flex items-center gap-3 shrink-0">
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center gap-1">
                        <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Nakit</span>
                      </div>
                      <span className="font-bold text-sm text-foreground">{formatCurrency(cashTotal)}</span>
                      <span className="text-[10px] text-muted-foreground">{cashCount} sipariş</span>
                    </div>
                    <div className="w-px h-10 bg-border" />
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                        <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">Kart</span>
                      </div>
                      <span className="font-bold text-sm text-foreground">{formatCurrency(cardTotal)}</span>
                      <span className="text-[10px] text-muted-foreground">{cardCount} sipariş</span>
                    </div>
                    {period !== "custom" && (
                      <>
                        <div className="w-px h-10 bg-border" />
                        <div className="flex items-center gap-2">
                          <StatBadge label="Bugün" value={courier.todayCount} color="orange" />
                          <StatBadge label="Hafta" value={courier.weekCount} color="blue" />
                          <StatBadge label="Ay" value={courier.monthCount} color="purple" />
                          <StatBadge label="Yıl" value={courier.yearCount} color="gray" />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex sm:hidden items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Banknote className="w-3 h-3 text-emerald-600" />
                        <span className="text-xs font-bold text-emerald-700">{formatCurrency(cashTotal)}</span>
                      </div>
                      <div className="flex items-center gap-1 justify-end mt-0.5">
                        <CreditCard className="w-3 h-3 text-blue-600" />
                        <span className="text-xs font-bold text-blue-700">{formatCurrency(cardTotal)}</span>
                      </div>
                    </div>
                    {isExpanded
                      ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
                      : <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    }
                  </div>

                  <div className="hidden sm:block shrink-0">
                    {isExpanded
                      ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
                      : <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    }
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-border/60">
                    {courier.periodOrders.length === 0 ? (
                      <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                        Bu dönemde teslimat yok
                      </div>
                    ) : (
                      <>
                        <div className="hidden sm:grid grid-cols-[2fr_3fr_90px_100px] gap-4 px-6 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide bg-secondary/20">
                          <span>Müşteri</span>
                          <span>Adres</span>
                          <span>Ödeme</span>
                          <span className="text-right">Tutar</span>
                        </div>
                        <div className="divide-y divide-border/40">
                          {courier.periodOrders
                            .slice()
                            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                            .map((order) => (
                              <div
                                key={order.id}
                                className="px-6 py-3.5 sm:grid sm:grid-cols-[2fr_3fr_90px_100px] sm:gap-4 sm:items-center flex flex-col gap-1"
                              >
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{formatPhone(order.phoneNumber)}</p>
                                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                    <Clock className="w-3 h-3" />
                                    {format(new Date(order.createdAt), "d MMM, HH:mm", { locale: tr })}
                                  </p>
                                </div>
                                <p className="text-sm text-muted-foreground flex items-start gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span className="break-words min-w-0">{order.deliveryAddress}</span>
                                </p>
                                <div className="flex items-center gap-1.5">
                                  {order.paymentMethod === "cash"
                                    ? <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                                    : <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                                  }
                                  <span className={`text-xs font-medium ${
                                    order.paymentMethod === "cash"
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-blue-700 dark:text-blue-400"
                                  }`}>
                                    {order.paymentMethod === "cash" ? "Nakit" : "Kart"}
                                  </span>
                                </div>
                                <p className="sm:text-right font-bold text-foreground">
                                  {formatCurrency(Number(order.totalPrice))}
                                </p>
                              </div>
                            ))}
                        </div>
                        <div className="border-t-2 border-primary/20 bg-primary/5">
                          <div className="px-6 py-3 grid grid-cols-3 gap-4 text-sm">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 text-emerald-600">
                                <Banknote className="w-4 h-4" />
                                <span className="font-semibold text-xs uppercase tracking-wide">Nakit</span>
                              </div>
                              <span className="font-bold text-base text-foreground">{formatCurrency(cashTotal)}</span>
                              <span className="text-xs text-muted-foreground">{cashCount} sipariş</span>
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 text-blue-600">
                                <CreditCard className="w-4 h-4" />
                                <span className="font-semibold text-xs uppercase tracking-wide">Kart</span>
                              </div>
                              <span className="font-bold text-base text-foreground">{formatCurrency(cardTotal)}</span>
                              <span className="text-xs text-muted-foreground">{cardCount} sipariş</span>
                            </div>
                            <div className="flex flex-col gap-0.5 items-end">
                              <span className="font-semibold text-xs uppercase tracking-wide text-muted-foreground">
                                {period === "custom" ? periodLabel("custom", customStart, customEnd) : PERIOD_LABELS[period]} Toplamı
                              </span>
                              <span className="font-bold text-lg text-primary">{formatCurrency(periodTotal)}</span>
                              <span className="text-xs text-muted-foreground">{courier.periodOrders.length} sipariş</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Manuel Paket Gönder ── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-foreground flex items-center gap-2">
          <Send className="w-4 h-4 text-primary" /> Manuel Paket Gönder
        </h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={manualCourierId}
            onChange={e => setManualCourierId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Kurye seç…</option>
            {allCouriers.filter(c => c.isActive).map(c => (
              <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            placeholder="Tutar (₺)"
            value={manualAmount}
            onChange={e => setManualAmount(e.target.value)}
            className="w-36 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <input
            type="text"
            placeholder="Not (opsiyonel)"
            value={manualNote}
            onChange={e => setManualNote(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button
            onClick={sendManualTask}
            disabled={sendingTask || !manualCourierId || !manualAmount || Number(manualAmount) <= 0}
            className="px-5 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            <Send className="w-4 h-4" /> Gönder
          </button>
        </div>

        {manualTasks.length > 0 && (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {manualTasks.slice(0, 20).map(task => {
              const courier = allCouriers.find(c => c.id === task.courierId);
              const statusIcon = task.status === "delivered"
                ? <PackageCheck className="w-3.5 h-3.5 text-green-500" />
                : task.status === "accepted"
                ? <Hourglass className="w-3.5 h-3.5 text-blue-500" />
                : <Clock className="w-3.5 h-3.5 text-amber-500" />;
              const statusLabel = task.status === "delivered" ? "Teslim edildi" : task.status === "accepted" ? "Kabul edildi" : "Bekliyor";
              return (
                <div key={task.id} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-secondary/40 text-sm">
                  {statusIcon}
                  <span className="font-medium">{courier ? `${courier.firstName} ${courier.lastName}` : `#${task.courierId}`}</span>
                  <span className="font-bold text-primary">₺{task.amount.toFixed(2)}</span>
                  {task.note && <span className="text-muted-foreground truncate flex-1">{task.note}</span>}
                  <span className="ml-auto text-xs text-muted-foreground whitespace-nowrap">{statusLabel}</span>
                  <button
                    onClick={() => deleteManualTask(task.id)}
                    disabled={deletingTaskId === task.id}
                    className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40 flex-shrink-0"
                    title="Görevi Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function StatBadge({
  label, value, color,
}: {
  label: string;
  value: number;
  color: "orange" | "blue" | "purple" | "gray";
}) {
  const colors = {
    orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    purple: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
    gray: "bg-secondary text-foreground",
  };
  return (
    <div className={`flex flex-col items-center px-3 py-1.5 rounded-xl text-xs font-semibold min-w-[48px] ${colors[color]}`}>
      <span className="text-base font-bold leading-none">{value}</span>
      <span className="font-medium opacity-80 mt-0.5">{label}</span>
    </div>
  );
}
