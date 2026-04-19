import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency, formatCurrencyInt } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { subDays, subMonths, format, isToday, isThisWeek, isThisMonth, isThisYear, getHours, parseISO, startOfDay, endOfDay, eachDayOfInterval, differenceInDays } from "date-fns";
import { tr } from "date-fns/locale";
import { TrendingUp, ShoppingBag, Package, BarChart2, Printer, X, FileText, CalendarRange, CreditCard, Banknote, UtensilsCrossed, Users, Phone, Loader2, ChevronDown } from "lucide-react";
import { loadClosedSalonOrders, type ClosedSalonOrder } from "@/pages/salon";
import { loadPaketOrders, type PaketOrder } from "@/pages/paket";
import { useRestaurant } from "@/context/RestaurantContext";

type Period = "today" | "week" | "month" | "year" | "custom";

const PIE_COLORS = [
  "#FF5722", "#FF9800", "#FFC107", "#4CAF50",
  "#2196F3", "#9C27B0", "#E91E63", "#00BCD4",
  "#8BC34A", "#FF6F00"
];

const PERIOD_OPTIONS: { id: Period; label: string }[] = [
  { id: "today", label: "Günlük" },
  { id: "week", label: "Haftalık" },
  { id: "month", label: "Aylık" },
  { id: "year", label: "Yıllık" },
  { id: "custom", label: "Özel Tarih" },
];

function todayLocalStr() {
  return format(new Date(), "yyyy-MM-dd");
}

export default function Accounting() {
  const [period, setPeriod] = useState<Period>("month");
  const [customStart, setCustomStart] = useState(todayLocalStr);
  const [customEnd, setCustomEnd] = useState(todayLocalStr);
  const [printOpen, setPrintOpen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const zPrintRef = useRef<HTMLDivElement>(null);

  const [zStart, setZStart] = useState(todayLocalStr);
  const [zEnd, setZEnd] = useState(todayLocalStr);
  const [zPrintOpen, setZPrintOpen] = useState(false);

  const [salonDate, setSalonDate] = useState(todayLocalStr);
  const [salonOrders, setSalonOrders] = useState<ClosedSalonOrder[]>(() => loadClosedSalonOrders());
  const [paketOrders, setPaketOrders] = useState<PaketOrder[]>(() => loadPaketOrders());

  type CustomerStat = { phoneNumber: string; orderCount: number; lastOrderDate: string };
  const [customerStats, setCustomerStats] = useState<CustomerStat[]>([]);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsDays, setStatsDays] = useState(30);
  const [statsOpen, setStatsOpen] = useState(false);

  const fetchCustomerStats = async (days: number) => {
    setStatsLoading(true);
    try {
      const r = await fetch(`/api/orders/customer-stats?restaurantId=3&days=${days}`);
      const d = await r.json();
      setCustomerStats(Array.isArray(d) ? d : []);
    } catch { /* ignore */ }
    finally { setStatsLoading(false); }
  };

  useEffect(() => {
    if (statsOpen) fetchCustomerStats(statsDays);
  }, [statsOpen, statsDays]);

  useEffect(() => {
    const refresh = () => {
      setSalonOrders(loadClosedSalonOrders());
      setPaketOrders(loadPaketOrders());
    };
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  const { restaurantId } = useRestaurant();
  const { data: _todayData = [], isLoading: todayLoading } = useListAdminOrders();
  type OrderItem = (typeof _todayData)[number];
  const [allOrdersRaw, setAllOrdersRaw] = useState<OrderItem[]>([]);
  const [allOrdersLoading, setAllOrdersLoading] = useState(true);
  const isLoading = todayLoading || allOrdersLoading;

  // Tüm tarihsel siparişleri çek — 60 saniyede bir otomatik yenile
  const fetchAllOrders = useCallback(async (initial = false) => {
    try {
      const r = await fetch(`/api/orders/admin?date=all&restaurantId=${restaurantId}`);
      const data = await r.json();
      setAllOrdersRaw(Array.isArray(data) ? data : []);
      if (initial) setAllOrdersLoading(false);
    } catch {
      if (initial) setAllOrdersLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    fetchAllOrders(true);
    const id = setInterval(() => fetchAllOrders(false), 60_000);
    return () => clearInterval(id);
  }, [fetchAllOrders]);

  const validOrders = useMemo(() => allOrdersRaw.filter(o => o.status !== "rejected"), [allOrdersRaw]);

  const filterFn = useMemo((): ((date: Date) => boolean) => {
    if (period === "today") return (d) => isToday(d);
    if (period === "week") return (d) => isThisWeek(d, { weekStartsOn: 1 });
    if (period === "month") return (d) => isThisMonth(d);
    if (period === "year") return (d) => isThisYear(d);
    if (period === "custom" && customStart && customEnd) {
      const from = startOfDay(parseISO(customStart));
      const to = endOfDay(parseISO(customEnd));
      return (d) => d >= from && d <= to;
    }
    return () => false;
  }, [period, customStart, customEnd]);

  const filteredOrders = useMemo(() =>
    validOrders.filter(o => filterFn(new Date(o.createdAt))),
    [validOrders, filterFn]
  );

  // Yerel salon (masa) ve paket siparişleri seçili dönem için filtrele
  const salonInPeriod = useMemo(() =>
    salonOrders.filter(o => filterFn(new Date(o.closedAt))),
    [salonOrders, filterFn]
  );

  const paketInPeriod = useMemo(() =>
    paketOrders.filter(o => filterFn(new Date(o.createdAt))),
    [paketOrders, filterFn]
  );

  const stats = useMemo(() => {
    const apiRevenue = filteredOrders.reduce((acc, o) => acc + o.totalPrice, 0);
    const salonRevenue = salonInPeriod.reduce((acc, o) => acc + o.total, 0);
    const paketRevenue = paketInPeriod.reduce((acc, o) => acc + o.total, 0);
    const totalRevenue = apiRevenue + salonRevenue + paketRevenue;

    const apiCount = filteredOrders.length;
    const salonCount = salonInPeriod.length;
    const paketCount = paketInPeriod.length;
    const orderCount = apiCount + salonCount + paketCount;

    const avgOrder = orderCount > 0 ? totalRevenue / orderCount : 0;
    const delivered = filteredOrders.filter(o => o.status === "delivered").length + salonCount + paketCount;
    const deliveryRate = orderCount > 0 ? Math.round((delivered / orderCount) * 100) : 0;
    return { totalRevenue, orderCount, avgOrder, deliveryRate };
  }, [filteredOrders, salonInPeriod, paketInPeriod]);

  const paymentData = useMemo(() => {
    const apiCash = filteredOrders.filter(o => o.paymentMethod === "cash").reduce((acc, o) => acc + o.totalPrice, 0);
    const apiCard = filteredOrders.filter(o => o.paymentMethod === "card").reduce((acc, o) => acc + o.totalPrice, 0);
    const apiOnline = filteredOrders.filter(o => o.paymentMethod === "online").reduce((acc, o) => acc + o.totalPrice, 0);
    const localCash = salonInPeriod.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.total, 0)
      + paketInPeriod.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.total, 0);
    const localCard = salonInPeriod.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.total, 0)
      + paketInPeriod.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.total, 0);
    const localOnline = paketInPeriod.filter(o => o.paymentMethod === "online").reduce((s, o) => s + o.total, 0);
    return [
      { name: "Nakit", value: apiCash + localCash, color: "#10b981" },
      { name: "Kredi Kartı", value: apiCard + localCard, color: "#3b82f6" },
      { name: "Online", value: apiOnline + localOnline, color: "#8b5cf6" },
    ];
  }, [filteredOrders, salonInPeriod, paketInPeriod]);

  const productSalesForPeriod = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    filteredOrders.forEach(order => {
      const items = (order.items ?? []) as Array<{ name: string; price: number; quantity: number }>;
      items.forEach(item => {
        const existing = map.get(item.name) ?? { name: item.name, qty: 0, revenue: 0 };
        existing.qty += item.quantity;
        existing.revenue += item.price * item.quantity;
        map.set(item.name, existing);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.qty - a.qty);
  }, [filteredOrders]);

  // ── Günlük Ürün Raporu (her zaman bugün) ──────────────────────────────────
  const dailyProductReport = useMemo(() => {
    const map = new Map<string, { name: string; unitPrice: number; qty: number; total: number }>();
    validOrders
      .filter(o => isToday(new Date(o.createdAt)))
      .forEach(order => {
        const items = (order.items ?? []) as Array<{ name: string; price: number; quantity: number }>;
        items.forEach(item => {
          const existing = map.get(item.name) ?? { name: item.name, unitPrice: item.price, qty: 0, total: 0 };
          existing.qty += item.quantity;
          existing.total += item.price * item.quantity;
          map.set(item.name, existing);
        });
      });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "tr"));
  }, [validOrders]);

  const dailyGrandTotal = useMemo(() =>
    dailyProductReport.reduce((acc, p) => acc + p.total, 0),
    [dailyProductReport]
  );

  // ── Salon Siparişleri ─────────────────────────────────────────────────────

  const toLocalDateStr = (isoStr: string) => {
    const d = new Date(isoStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const salonDateFiltered = useMemo(() => {
    if (!salonDate) return salonOrders;
    return salonOrders.filter(o => toLocalDateStr(o.closedAt) === salonDate);
  }, [salonOrders, salonDate]);

  const salonStats = useMemo(() => {
    const cash = salonDateFiltered.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.total, 0);
    const card = salonDateFiltered.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.total, 0);
    const online = salonDateFiltered.filter(o => o.paymentMethod === "online").reduce((s, o) => s + o.total, 0);
    return { cash, card, online, total: cash + card + online, count: salonDateFiltered.length };
  }, [salonDateFiltered]);

  const paketDateFiltered = useMemo(() => {
    if (!salonDate) return paketOrders;
    return paketOrders.filter(o => toLocalDateStr(o.createdAt) === salonDate);
  }, [paketOrders, salonDate]);

  const paketStats = useMemo(() => {
    const cash = paketDateFiltered.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.total, 0);
    const card = paketDateFiltered.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.total, 0);
    const online = paketDateFiltered.filter(o => o.paymentMethod === "online").reduce((s, o) => s + o.total, 0);
    return { cash, card, online, total: cash + card + online, count: paketDateFiltered.length };
  }, [paketDateFiltered]);

  const combinedStats = useMemo(() => ({
    cash: salonStats.cash + paketStats.cash,
    card: salonStats.card + paketStats.card,
    online: salonStats.online + paketStats.online,
    total: salonStats.total + paketStats.total,
    count: salonStats.count + paketStats.count,
  }), [salonStats, paketStats]);

  const fmt = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2 });

  const printZRaporu = () => {
    const dateLabel = salonDate ? format(parseISO(salonDate), "dd MMMM yyyy", { locale: tr }) : "Tüm Günler";
    // Platform dağılımı (API siparişlerinden hesapla)
    const platformPrintMap = new Map<string, { cash: number; card: number; online: number; total: number }>();
    validOrders
      .filter(o => !salonDate || toLocalDateStr((o as any).createdAt) === salonDate)
      .forEach((o: any) => {
        const note = (o.note ?? "") as string;
        const match = note.match(/^\[([^\]]+)\]/);
        if (match) {
          const platform = match[1];
          const pm = (o.paymentMethod ?? "") as string;
          const ex = platformPrintMap.get(platform) ?? { cash: 0, card: 0, online: 0, total: 0 };
          ex.total += o.totalPrice;
          if (pm === "cash") ex.cash += o.totalPrice;
          else if (pm === "card") ex.card += o.totalPrice;
          else ex.online += o.totalPrice;
          platformPrintMap.set(platform, ex);
        }
      });
    const platformPrintStats = Array.from(platformPrintMap.entries())
      .map(([name, s]) => ({ name, cash: s.cash, card: s.card, online: s.online, total: s.total }))
      .sort((a, b) => b.total - a.total);

    const salonRows = salonDateFiltered.map(o => `<tr>
      <td>Masa ${o.tableNum}</td>
      <td>${format(new Date(o.closedAt), "HH:mm", { locale: tr })}</td>
      <td>${o.paymentMethod === "cash" ? "Nakit" : o.paymentMethod === "online" ? "Online" : "Kredi Kartı"}</td>
      <td class="r">${fmt(o.total)} ₺</td>
    </tr>`).join("");
    const paketRows = paketDateFiltered.map((o, idx) => `<tr>
      <td>Paket #${idx + 1}</td>
      <td>${format(new Date(o.createdAt), "HH:mm", { locale: tr })}</td>
      <td>${o.paymentMethod === "cash" ? "Nakit" : o.paymentMethod === "online" ? "Online" : "Kredi Kartı"}</td>
      <td class="r">${fmt(o.total)} ₺</td>
    </tr>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <style>
      body { font-family: monospace; font-size: 13px; margin: 24px; color: #111; }
      h2 { font-size: 18px; margin: 0 0 4px; }
      h3 { font-size: 14px; margin: 16px 0 6px; padding: 4px 8px; background: #f0f0f0; border-left: 3px solid #FF5722; }
      .sub { font-size: 12px; color: #555; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
      th { text-align: left; border-bottom: 2px solid #333; padding: 4px 6px; font-size: 11px; text-transform: uppercase; }
      td { padding: 4px 6px; border-bottom: 1px solid #eee; font-size: 12px; }
      td.r { text-align: right; }
      .subtotal-row td { font-weight: bold; font-size: 12px; border-top: 1px solid #ccc; background: #fafafa; }
      .grand-row { background: #FF5722; color: white; }
      .grand-row td { font-weight: bold; font-size: 15px; padding: 8px 6px; border: none; }
      .summary { display: flex; gap: 16px; margin: 16px 0; }
      .sum-box { flex: 1; background: #f9f9f9; border: 1px solid #ddd; border-radius: 8px; padding: 10px 14px; }
      .sum-box .label { font-size: 11px; color: #666; text-transform: uppercase; }
      .sum-box .val { font-size: 17px; font-weight: bold; }
      .empty { color: #999; font-style: italic; font-size: 12px; padding: 6px; }
      @media print { @page { margin: 8mm; size: auto; } html, body { height: fit-content !important; overflow: hidden !important; } .summary { page-break-inside: avoid; } }
    </style></head><body>
    <h2>ÇD Döner GO · Z Raporu</h2>
    <div class="sub">${dateLabel}</div>

    <div class="summary">
      <div class="sum-box"><div class="label">Toplam Nakit</div><div class="val">${fmt(combinedStats.cash)} ₺</div></div>
      <div class="sum-box"><div class="label">Toplam Kart</div><div class="val">${fmt(combinedStats.card)} ₺</div></div>
      <div class="sum-box" style="background:#f5f3ff;border-color:#8b5cf6"><div class="label">Toplam Online</div><div class="val" style="color:#8b5cf6">${fmt(combinedStats.online)} ₺</div></div>
      <div class="sum-box" style="background:#fff3f0;border-color:#FF5722"><div class="label">Genel Toplam</div><div class="val" style="color:#FF5722">${fmt(combinedStats.total)} ₺</div></div>
    </div>

    <h3>SALON SİPARİŞLERİ (${salonStats.count} sipariş)</h3>
    ${salonDateFiltered.length === 0
      ? `<div class="empty">Bu tarihte salon siparişi bulunmuyor.</div>`
      : `<table>
        <thead><tr><th>Masa</th><th>Saat</th><th>Ödeme</th><th class="r">Tutar</th></tr></thead>
        <tbody>${salonRows}</tbody>
        <tfoot><tr class="subtotal-row">
          <td colspan="3">Salon Ara Toplam</td>
          <td class="r">${fmt(salonStats.total)} ₺</td>
        </tr></tfoot>
      </table>`
    }

    <h3>PAKET SİPARİŞLERİ (${paketStats.count} sipariş)</h3>
    ${paketDateFiltered.length === 0
      ? `<div class="empty">Bu tarihte paket siparişi bulunmuyor.</div>`
      : `<table>
        <thead><tr><th>Sipariş</th><th>Saat</th><th>Ödeme</th><th class="r">Tutar</th></tr></thead>
        <tbody>${paketRows}</tbody>
        <tfoot><tr class="subtotal-row">
          <td colspan="3">Paket Ara Toplam</td>
          <td class="r">${fmt(paketStats.total)} ₺</td>
        </tr></tfoot>
      </table>`
    }

    ${platformPrintStats.length > 0 ? `
    <h3>PLATFORM DAĞILIMI (bilgi amaçlı)</h3>
    <table>
      <thead><tr>
        <th>Platform</th><th class="r">Nakit</th><th class="r">Kredi Kartı</th><th class="r">Online</th><th class="r">Toplam</th>
      </tr></thead>
      <tbody>
        ${platformPrintStats.map(p => `
        <tr>
          <td style="font-weight:bold">${p.name.toLowerCase().includes("yemeksepeti") ? "🍽️ Yemeksepeti" : p.name.toLowerCase().includes("trendyol") ? "🛍️ Trendyol" : p.name.toLowerCase().includes("getir") ? "⚡ Getir" : p.name}</td>
          <td class="r">${p.cash > 0 ? fmt(p.cash) + " ₺" : "—"}</td>
          <td class="r">${p.card > 0 ? fmt(p.card) + " ₺" : "—"}</td>
          <td class="r">${p.online > 0 ? fmt(p.online) + " ₺" : "—"}</td>
          <td class="r" style="font-weight:bold">${fmt(p.total)} ₺</td>
        </tr>`).join("")}
        ${platformPrintStats.length > 1 ? `<tr style="border-top:2px solid #000;font-weight:bold">
          <td>Platform Toplam</td>
          <td class="r">${platformPrintStats.reduce((a,p)=>a+p.cash,0) > 0 ? fmt(platformPrintStats.reduce((a,p)=>a+p.cash,0))+" ₺" : "—"}</td>
          <td class="r">${platformPrintStats.reduce((a,p)=>a+p.card,0) > 0 ? fmt(platformPrintStats.reduce((a,p)=>a+p.card,0))+" ₺" : "—"}</td>
          <td class="r">${platformPrintStats.reduce((a,p)=>a+p.online,0) > 0 ? fmt(platformPrintStats.reduce((a,p)=>a+p.online,0))+" ₺" : "—"}</td>
          <td class="r">${fmt(platformPrintStats.reduce((a,p)=>a+p.total,0))} ₺</td>
        </tr>` : ""}
      </tbody>
    </table>` : ""}

    <table style="margin-top:16px">
      <tfoot>
        <tr class="grand-row">
          <td colspan="2">GENEL TOPLAM · ${combinedStats.count} sipariş</td>
          <td class="r" colspan="2">${fmt(combinedStats.total)} ₺</td>
        </tr>
      </tfoot>
    </table>
    </body></html>`;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  // ── Z Raporu ─────────────────────────────────────────────────────────────────
  const zFilteredOrders = useMemo(() => {
    if (!zStart || !zEnd) return [];
    const from = startOfDay(parseISO(zStart));
    const to = endOfDay(parseISO(zEnd));
    return validOrders.filter(o => {
      const d = new Date(o.createdAt);
      return d >= from && d <= to;
    });
  }, [validOrders, zStart, zEnd]);

  type ZProduct = { name: string; unitPrice: number; qty: number; total: number };
  type ZGroup = { label: string; products: ZProduct[]; subtotal: number; qty: number };

  const Z_GROUPS: Array<{ label: string; test: (n: string) => boolean }> = [
    { label: "Tavuk", test: n => /tavuk|piliç/i.test(n) && !/hamburger|burger/i.test(n) },
    { label: "Et", test: n => /\bet\b|etli|döner|adana|köfte|kuzu|beef/i.test(n) && !/tavuk|piliç|hamburger|burger|çıtır|nugget/i.test(n) },
    { label: "Hamburger", test: n => /hamburger|burger/i.test(n) },
    { label: "Çıtırlar", test: n => /çıtır|nugget|kanat|parmak|strips/i.test(n) },
    { label: "İçecekler", test: n => /içecek|kola|cola|pepsi|fanta|sprite|su\b|limonata|ayran|soda|çay|kahve|meşrubat|juice|drink/i.test(n) },
  ];

  const zProductReport = useMemo(() => {
    const map = new Map<string, ZProduct>();
    zFilteredOrders.forEach(order => {
      const items = (order.items ?? []) as Array<{ name: string; price: number; quantity: number }>;
      items.forEach(item => {
        const ex = map.get(item.name) ?? { name: item.name, unitPrice: item.price, qty: 0, total: 0 };
        ex.qty += item.quantity;
        ex.total += item.price * item.quantity;
        map.set(item.name, ex);
      });
    });
    return Array.from(map.values());
  }, [zFilteredOrders]);

  const zGroupedReport = useMemo((): ZGroup[] => {
    const assigned = new Set<string>();
    const groups: ZGroup[] = Z_GROUPS.map(g => {
      const products = zProductReport
        .filter(p => g.test(p.name))
        .sort((a, b) => a.name.localeCompare(b.name, "tr"));
      products.forEach(p => assigned.add(p.name));
      return {
        label: g.label,
        products,
        subtotal: products.reduce((a, p) => a + p.total, 0),
        qty: products.reduce((a, p) => a + p.qty, 0),
      };
    });
    const digerProducts = zProductReport
      .filter(p => !assigned.has(p.name))
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
    if (digerProducts.length > 0) {
      groups.push({
        label: "Diğer",
        products: digerProducts,
        subtotal: digerProducts.reduce((a, p) => a + p.total, 0),
        qty: digerProducts.reduce((a, p) => a + p.qty, 0),
      });
    }
    return groups.filter(g => g.products.length > 0);
  }, [zProductReport]);

  const zStats = useMemo(() => {
    const total = zFilteredOrders.reduce((a, o) => a + o.totalPrice, 0);
    const cash = zFilteredOrders.filter(o => o.paymentMethod === "cash").reduce((a, o) => a + o.totalPrice, 0);
    const card = zFilteredOrders.filter(o => o.paymentMethod === "card").reduce((a, o) => a + o.totalPrice, 0);
    const online = zFilteredOrders.filter(o => o.paymentMethod === "online").reduce((a, o) => a + o.totalPrice, 0);
    const delivered = zFilteredOrders.filter(o => o.status === "delivered").length;
    return { total, cash, card, online, count: zFilteredOrders.length, delivered };
  }, [zFilteredOrders]);

  const zGrandTotal = useMemo(() => zProductReport.reduce((a, p) => a + p.total, 0), [zProductReport]);

  const platformStats = useMemo(() => {
    const map = new Map<string, { cash: number; card: number; online: number; total: number }>();
    zFilteredOrders.forEach(o => {
      const note = ((o as any).note ?? "") as string;
      const match = note.match(/^\[([^\]]+)\]/);
      if (match) {
        const platform = match[1];
        const pm = (o as any).paymentMethod ?? "";
        const ex = map.get(platform) ?? { cash: 0, card: 0, online: 0, total: 0 };
        ex.total += o.totalPrice;
        if (pm === "cash") ex.cash += o.totalPrice;
        else if (pm === "card") ex.card += o.totalPrice;
        else ex.online += o.totalPrice;
        map.set(platform, ex);
      }
    });
    return Array.from(map.entries())
      .map(([name, s]) => ({ name, cash: s.cash, card: s.card, online: s.online, total: s.total }))
      .sort((a, b) => b.total - a.total);
  }, [zFilteredOrders]);

  const platformTotals = useMemo(() => ({
    cash: platformStats.reduce((a, p) => a + p.cash, 0),
    card: platformStats.reduce((a, p) => a + p.card, 0),
    online: platformStats.reduce((a, p) => a + p.online, 0),
    total: platformStats.reduce((a, p) => a + p.total, 0),
  }), [platformStats]);

  const handleZPrint = () => {
    const el = zPrintRef.current;
    if (!el) return;
    const win = window.open("", "_blank", "width=800,height=700");
    if (!win) return;
    const startFmt = format(parseISO(zStart), "dd MMMM yyyy", { locale: tr });
    const endFmt = format(parseISO(zEnd), "dd MMMM yyyy", { locale: tr });
    const rangeLabel = zStart === zEnd ? startFmt : `${startFmt} — ${endFmt}`;
    win.document.write(`
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8" />
        <title>Z Raporu — ${rangeLabel}</title>
        <style>
          @page { margin: 4mm 6mm; size: auto; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { height: auto !important; overflow: hidden; }
          body { font-family: Arial, sans-serif; font-size: 11px; color: #000; display: table; width: 100%; }
          h1 { font-size: 14px; font-weight: bold; margin-bottom: 1px; }
          p.sub { font-size: 10px; color: #555; margin-bottom: 8px; border-bottom: 1px solid #ccc; padding-bottom: 6px; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          col.c-idx { width: 22px; }
          col.c-name { width: auto; }
          col.c-unit { width: 58px; }
          col.c-qty { width: 32px; }
          col.c-total { width: 60px; }
          th { text-align: left; padding: 4px 4px; font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1px solid #000; border-top: 1px solid #000; white-space: nowrap; overflow: hidden; }
          th.num { text-align: right; }
          td { padding: 3px 4px; font-size: 11px; border-bottom: 1px dotted #ccc; }
          td.num { text-align: right; white-space: nowrap; }
          td.name-col { word-break: break-word; overflow-wrap: break-word; }
          .subtotal-row td { font-weight: bold; font-size: 10px; background: #f5f5f5; border-top: 1px solid #bbb; border-bottom: 1.5px solid #bbb; font-style: italic; }
          .grand-total-row td { font-weight: bold; font-size: 13px; border-top: 2px solid #000; border-bottom: 2px solid #000; padding-top: 6px; padding-bottom: 5px; background: #f0f0f0; }
          .summary { margin-top: 10px; border-top: 2px solid #000; padding-top: 6px; }
          .summary-row { display: flex; justify-content: space-between; padding: 2px 4px; font-size: 11px; }
          .summary-row.bold { font-weight: bold; font-size: 12px; border-top: 1px solid #ccc; margin-top: 3px; padding-top: 4px; }
          .summary-row.grand { font-weight: bold; font-size: 13px; border-top: 2px solid #000; margin-top: 5px; padding-top: 5px; background: #f0f0f0; padding-left: 4px; padding-right: 4px; }
        </style>
      </head>
      <body>
        ${el.innerHTML}
      </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 400);
  };

  const topProductsPieData = useMemo(() => {
    const top = productSalesForPeriod.slice(0, 8);
    const otherQty = productSalesForPeriod.slice(8).reduce((a, p) => a + p.qty, 0);
    const result = top.map(p => ({ name: p.name, value: p.qty }));
    if (otherQty > 0) result.push({ name: "Diğer", value: otherQty });
    return result;
  }, [productSalesForPeriod]);

  const trendData = useMemo(() => {
    if (period === "today") {
      const hours = Array.from({ length: 24 }, (_, h) => ({
        display: `${h.toString().padStart(2, "0")}:00`,
        revenue: 0,
        orders: 0,
        hour: h,
      }));
      validOrders.forEach(o => {
        if (!isToday(new Date(o.createdAt))) return;
        const h = getHours(new Date(o.createdAt));
        hours[h].revenue += o.totalPrice;
        hours[h].orders += 1;
      });
      const lastWithOrders = [...hours].reverse().findIndex(h => h.orders > 0);
      const lastActiveHour = Math.max(getHours(new Date()), lastWithOrders >= 0 ? 23 - lastWithOrders : 0);
      return hours.slice(0, Math.min(lastActiveHour + 2, 24));
    }
    if (period === "week") {
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = subDays(new Date(), 6 - i);
        return { dateStr: format(d, "yyyy-MM-dd"), display: format(d, "EEE", { locale: tr }), revenue: 0, orders: 0 };
      });
      validOrders.forEach(o => {
        const dStr = format(new Date(o.createdAt), "yyyy-MM-dd");
        const day = days.find(d => d.dateStr === dStr);
        if (day) { day.revenue += o.totalPrice; day.orders += 1; }
      });
      return days;
    }
    if (period === "month") {
      const days = Array.from({ length: 30 }, (_, i) => {
        const d = subDays(new Date(), 29 - i);
        return { dateStr: format(d, "yyyy-MM-dd"), display: format(d, "dd MMM", { locale: tr }), revenue: 0, orders: 0 };
      });
      validOrders.forEach(o => {
        if (!isThisMonth(new Date(o.createdAt))) return;
        const dStr = format(new Date(o.createdAt), "yyyy-MM-dd");
        const day = days.find(d => d.dateStr === dStr);
        if (day) { day.revenue += o.totalPrice; day.orders += 1; }
      });
      return days;
    }
    if (period === "custom" && customStart && customEnd) {
      const from = parseISO(customStart);
      const to = parseISO(customEnd);
      const diffDays = differenceInDays(to, from);
      if (diffDays <= 31) {
        const days = eachDayOfInterval({ start: from, end: to }).map(d => ({
          dateStr: format(d, "yyyy-MM-dd"),
          display: format(d, diffDays <= 6 ? "EEE dd" : "dd MMM", { locale: tr }),
          revenue: 0,
          orders: 0,
        }));
        filteredOrders.forEach(o => {
          const dStr = format(new Date(o.createdAt), "yyyy-MM-dd");
          const day = days.find(d => d.dateStr === dStr);
          if (day) { day.revenue += o.totalPrice; day.orders += 1; }
        });
        return days;
      }
      const months: Array<{ monthStr: string; display: string; revenue: number; orders: number }> = [];
      let cur = new Date(from.getFullYear(), from.getMonth(), 1);
      const toMonth = new Date(to.getFullYear(), to.getMonth(), 1);
      while (cur <= toMonth) {
        months.push({ monthStr: format(cur, "yyyy-MM"), display: format(cur, "MMM yy", { locale: tr }), revenue: 0, orders: 0 });
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      }
      filteredOrders.forEach(o => {
        const mStr = format(new Date(o.createdAt), "yyyy-MM");
        const m = months.find(m => m.monthStr === mStr);
        if (m) { m.revenue += o.totalPrice; m.orders += 1; }
      });
      return months;
    }
    const months = Array.from({ length: 12 }, (_, i) => {
      const d = subMonths(new Date(), 11 - i);
      return { monthStr: format(d, "yyyy-MM"), display: format(d, "MMM", { locale: tr }), revenue: 0, orders: 0 };
    });
    validOrders.forEach(o => {
      const mStr = format(new Date(o.createdAt), "yyyy-MM");
      const m = months.find(m => m.monthStr === mStr);
      if (m) { m.revenue += o.totalPrice; m.orders += 1; }
    });
    return months;
  }, [validOrders, period, customStart, customEnd, filteredOrders]);

  const periodLabel = useMemo(() => {
    if (period === "custom" && customStart && customEnd) {
      const s = format(parseISO(customStart), "dd MMM", { locale: tr });
      const e = format(parseISO(customEnd), "dd MMM yyyy", { locale: tr });
      return customStart === customEnd ? s : `${s} – ${e}`;
    }
    return PERIOD_OPTIONS.find(p => p.id === period)?.label ?? "";
  }, [period, customStart, customEnd]);

  const totalTopQty = topProductsPieData.reduce((a, p) => a + p.value, 0);

  const handlePrint = () => {
    const el = printRef.current;
    if (!el) return;
    const win = window.open("", "_blank", "width=800,height=700");
    if (!win) return;
    const today = format(new Date(), "dd MMMM yyyy", { locale: tr });
    win.document.write(`
      <!DOCTYPE html>
      <html lang="tr">
      <head>
        <meta charset="UTF-8" />
        <title>Günlük Satış Raporu — ${today}</title>
        <style>
          @page { margin: 4mm 6mm; size: auto; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { height: auto !important; overflow: hidden; }
          body { font-family: Arial, sans-serif; font-size: 11px; color: #000; display: table; width: 100%; }
          h1 { font-size: 14px; font-weight: bold; margin-bottom: 1px; }
          p.sub { font-size: 10px; color: #555; margin-bottom: 8px; border-bottom: 1px solid #ccc; padding-bottom: 6px; }
          table { width: 100%; border-collapse: collapse; }
          th { text-align: left; padding: 4px 5px; font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; border-bottom: 1px solid #000; border-top: 1px solid #000; }
          th.num { text-align: right; }
          td { padding: 3px 5px; font-size: 11px; border-bottom: 1px dotted #ccc; }
          td.num { text-align: right; }
          td.name-col { word-break: break-word; max-width: 180px; }
          .total-row td { font-weight: bold; font-size: 12px; border-top: 1.5px solid #000; border-bottom: none; padding-top: 5px; padding-bottom: 2px; }
          .total-label { color: #000; }
        </style>
      </head>
      <body>
        ${el.innerHTML}
      </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 400);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="w-72 h-12 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[380px] lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-[380px] rounded-2xl" />
        </div>
        <Skeleton className="h-[420px] rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header + Period Tabs */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/30">
            <BarChart2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Raporlar</h1>
            <p className="text-sm text-muted-foreground">Finansal durum ve sipariş analizleri</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="bg-secondary/80 p-1 rounded-xl border border-border flex gap-0.5 shadow-sm">
            {PERIOD_OPTIONS.map(p => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                  period === p.id
                    ? "bg-gradient-to-r from-primary to-primary/85 text-white shadow-md shadow-primary/25"
                    : "text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/40"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {period === "custom" && (
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-2 shadow-sm">
              <CalendarRange className="w-4 h-4 text-primary flex-shrink-0" />
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={e => setCustomStart(e.target.value)}
                className="text-sm bg-transparent border-none outline-none text-foreground [color-scheme:light] dark:[color-scheme:dark]"
              />
              <span className="text-muted-foreground text-sm">–</span>
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={e => setCustomEnd(e.target.value)}
                className="text-sm bg-transparent border-none outline-none text-foreground [color-scheme:light] dark:[color-scheme:dark]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Toplam Ciro"
          value={formatCurrency(stats.totalRevenue)}
          subtitle={`${stats.orderCount} sipariş — ${periodLabel}`}
          accent="orange"
        />
        <StatCard
          title="Sipariş Sayısı"
          value={stats.orderCount.toString()}
          subtitle={`${periodLabel} geçerli sipariş`}
          accent="blue"
        />
        <StatCard
          title="Ortalama Sepet"
          value={formatCurrency(stats.avgOrder)}
          subtitle="Sipariş başına düşen"
          accent="purple"
        />
        <StatCard
          title="Teslimat Başarısı"
          value={`%${stats.deliveryRate}`}
          subtitle="Tamamlanan sipariş oranı"
          accent="green"
        />
      </div>

      {/* Trend Chart + Payment Pie */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-2 overflow-hidden relative">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Ciro Trendi</h3>
              <p className="text-xs text-muted-foreground">
                {period === "today" && "Bugün saatlik"}
                {period === "week" && "Son 7 gün"}
                {period === "month" && "Son 30 gün"}
                {period === "year" && "Son 12 ay"}
                {period === "custom" && periodLabel}
              </p>
            </div>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} barCategoryGap="30%">
                <defs>
                  <linearGradient id="barGradRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF5722" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#FF8A65" stopOpacity={0.6} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="display"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  dy={8}
                  interval={period === "month" ? 4 : period === "today" ? 2 : period === "custom" && customStart && customEnd && differenceInDays(parseISO(customEnd), parseISO(customStart)) > 14 ? 3 : 0}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={v => `₺${v}`}
                />
                <RechartsTooltip
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}
                  formatter={(value: number) => [formatCurrency(value), "Ciro"]}
                  labelStyle={{ fontWeight: "bold", color: "hsl(var(--foreground))", marginBottom: "4px" }}
                  cursor={{ fill: "hsl(var(--muted))", radius: 6 }}
                />
                <Bar dataKey="revenue" fill="url(#barGradRev)" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle flex flex-col overflow-hidden relative">
          <div className="absolute top-0 right-0 w-24 h-24 rounded-full bg-blue-500/5 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Ödeme Dağılımı</h3>
              <p className="text-xs text-muted-foreground">{periodLabel} — nakit / kart</p>
            </div>
          </div>
          {stats.totalRevenue === 0 ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">Bu dönemde veri yok</div>
          ) : (
            <div className="flex-1 min-h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    cx="50%"
                    cy="45%"
                    innerRadius={65}
                    outerRadius={90}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {paymentData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    formatter={(value: number) => [formatCurrency(value), "Tutar"]}
                    contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.12)" }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ── Günlük Satış Raporu ── */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
              <FileText className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Günlük Satış Raporu</h3>
              <p className="text-xs text-muted-foreground">{format(new Date(), "dd MMMM yyyy", { locale: tr })} — bugünün ürün dökümü</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPrintOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-sm font-semibold transition-all"
            >
              <FileText className="w-4 h-4" />
              Önizle
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-bold transition-all shadow-sm shadow-primary/25"
            >
              <Printer className="w-4 h-4" />
              Yazdır
            </button>
          </div>
        </div>

        {dailyProductReport.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3 text-muted-foreground">
            <ShoppingBag className="w-10 h-10 opacity-20" />
            <p className="text-sm">Bugün için satış verisi bulunamadı.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/50">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/40 border-b border-border">
                  <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">#</th>
                  <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Ürün Adı</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Birim Fiyat</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Adet</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Toplam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {dailyProductReport.map((p, idx) => (
                  <tr key={p.name} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-5 py-3.5 text-muted-foreground font-medium">{idx + 1}</td>
                    <td className="px-4 py-3.5 font-semibold text-foreground lowercase">{p.name}</td>
                    <td className="px-4 py-3.5 text-right text-muted-foreground">{formatCurrencyInt(p.unitPrice)}</td>
                    <td className="px-4 py-3.5 text-right font-bold text-foreground">{p.qty}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-foreground">{formatCurrencyInt(p.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-primary/5 border-t-2 border-primary/30">
                  <td colSpan={3} className="px-5 py-4 font-bold text-primary text-sm">Genel Toplam</td>
                  <td className="px-4 py-4 text-right font-black text-foreground">
                    {dailyProductReport.reduce((a, p) => a + p.qty, 0)}
                  </td>
                  <td className="px-5 py-4 text-right font-black text-primary text-base">
                    {formatCurrencyInt(dailyGrandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ── Z Raporu ── */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-violet-500/5 blur-3xl pointer-events-none" />
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-500/5 border border-violet-500/20 flex items-center justify-center">
              <CalendarRange className="w-4 h-4 text-violet-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Z Raporu</h3>
              <p className="text-xs text-muted-foreground">Tarih aralığına göre detaylı satış dökümü</p>
            </div>
          </div>
          {/* Date range pickers + actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Başlangıç</span>
              <input
                type="date"
                value={zStart}
                max={zEnd}
                onChange={e => setZStart(e.target.value)}
                className="bg-transparent text-sm font-semibold text-foreground focus:outline-none cursor-pointer"
              />
            </div>
            <span className="text-muted-foreground text-sm font-bold">—</span>
            <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Bitiş</span>
              <input
                type="date"
                value={zEnd}
                min={zStart}
                max={todayLocalStr()}
                onChange={e => setZEnd(e.target.value)}
                className="bg-transparent text-sm font-semibold text-foreground focus:outline-none cursor-pointer"
              />
            </div>
            <button
              onClick={() => setZPrintOpen(true)}
              disabled={zFilteredOrders.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-sm font-semibold transition-all disabled:opacity-40"
            >
              <FileText className="w-4 h-4" />
              Önizle
            </button>
            <button
              onClick={handleZPrint}
              disabled={zFilteredOrders.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold transition-all shadow-sm disabled:opacity-40"
            >
              <Printer className="w-4 h-4" />
              Yazdır
            </button>
          </div>
        </div>

        {/* Özet istatistikler */}
        {zFilteredOrders.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="bg-secondary/40 rounded-2xl p-4 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Toplam Ciro</p>
              <p className="text-xl font-black text-foreground">{formatCurrencyInt(zStats.total)}</p>
            </div>
            <div className="bg-secondary/40 rounded-2xl p-4 border border-border/50">
              <p className="text-xs text-muted-foreground font-semibold mb-1">Sipariş Sayısı</p>
              <p className="text-xl font-black text-foreground">{zStats.count}</p>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl p-4 border border-green-200/60 dark:border-green-800/40">
              <div className="flex items-center gap-1.5 mb-1">
                <Banknote className="w-3 h-3 text-green-600" />
                <p className="text-xs text-green-700 dark:text-green-400 font-semibold">Nakit</p>
              </div>
              <p className="text-xl font-black text-green-700 dark:text-green-300">{formatCurrencyInt(zStats.cash)}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-2xl p-4 border border-blue-200/60 dark:border-blue-800/40">
              <div className="flex items-center gap-1.5 mb-1">
                <CreditCard className="w-3 h-3 text-blue-600" />
                <p className="text-xs text-blue-700 dark:text-blue-400 font-semibold">Kredi Kartı</p>
              </div>
              <p className="text-xl font-black text-blue-700 dark:text-blue-300">{formatCurrencyInt(zStats.card)}</p>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-2xl p-4 border border-purple-200/60 dark:border-purple-800/40">
              <div className="flex items-center gap-1.5 mb-1">
                <CreditCard className="w-3 h-3 text-purple-600" />
                <p className="text-xs text-purple-700 dark:text-purple-400 font-semibold">Online</p>
              </div>
              <p className="text-xl font-black text-purple-700 dark:text-purple-300">{formatCurrencyInt(zStats.online)}</p>
            </div>
          </div>
        )}

        {/* Platform Dağılımı */}
        {zFilteredOrders.length > 0 && platformStats.length > 0 && (
          <div className="mb-6 rounded-2xl border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20 p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">Platform Satışları (bilgi amaçlı)</p>
              <button
                onClick={() => {
                  const icon = (name: string) => name.toLowerCase().includes("yemeksepeti") ? "🍽️ Yemeksepeti" : name.toLowerCase().includes("trendyol") ? "🛍️ Trendyol" : name.toLowerCase().includes("getir") ? "⚡ Getir" : name;
                  const fmtP = (n: number) => n > 0 ? n.toLocaleString("tr-TR", { minimumFractionDigits: 2 }) + " ₺" : "—";
                  const rows = platformStats.map(p => `<tr>
                    <td style="padding:5px 8px;font-weight:bold;border-bottom:1px dotted #ddd">${icon(p.name)}</td>
                    <td style="padding:5px 8px;text-align:right;border-bottom:1px dotted #ddd;color:#15803d">${fmtP(p.cash)}</td>
                    <td style="padding:5px 8px;text-align:right;border-bottom:1px dotted #ddd;color:#1d4ed8">${fmtP(p.card)}</td>
                    <td style="padding:5px 8px;text-align:right;border-bottom:1px dotted #ddd;color:#7e22ce">${fmtP(p.online)}</td>
                    <td style="padding:5px 8px;text-align:right;border-bottom:1px dotted #ddd;font-weight:bold">${fmtP(p.total)}</td>
                  </tr>`).join("");
                  const totalRow = platformStats.length > 1 ? `<tr style="border-top:2px solid #000;font-weight:bold">
                    <td style="padding:6px 8px">Platform Toplam</td>
                    <td style="padding:6px 8px;text-align:right">${fmtP(platformTotals.cash)}</td>
                    <td style="padding:6px 8px;text-align:right">${fmtP(platformTotals.card)}</td>
                    <td style="padding:6px 8px;text-align:right">${fmtP(platformTotals.online)}</td>
                    <td style="padding:6px 8px;text-align:right">${fmtP(platformTotals.total)}</td>
                  </tr>` : "";
                  const label = zStart === zEnd ? zStart : `${zStart} – ${zEnd}`;
                  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Platform Satışları</title>
                  <style>@page{margin:8mm 10mm;size:auto}*{box-sizing:border-box;margin:0;padding:0}body{font-family:Arial,sans-serif;font-size:12px}h2{font-size:14px;font-weight:bold;margin-bottom:2px}p.sub{font-size:10px;color:#555;margin-bottom:10px}table{width:100%;border-collapse:collapse}th{text-align:left;padding:5px 8px;font-size:10px;font-weight:bold;text-transform:uppercase;letter-spacing:.4px;border-top:2px solid #000;border-bottom:1px solid #000}th.r{text-align:right}</style>
                  </head><body>
                  <h2>Platform Satışları</h2>
                  <p class="sub">${label}</p>
                  <table><thead><tr><th>Platform</th><th class="r">Nakit</th><th class="r">Kredi Kartı</th><th class="r">Online</th><th class="r">Toplam</th></tr></thead>
                  <tbody>${rows}${totalRow}</tbody></table>
                  <script>window.onload=()=>{window.print();window.onafterprint=()=>window.close();}<\/script>
                  </body></html>`;
                  const win = window.open("", "_blank");
                  if (!win) return;
                  win.document.write(html);
                  win.document.close();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition-all shadow-sm"
              >
                <Printer className="w-3.5 h-3.5" />
                Yazdır
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-violet-200 dark:border-violet-700">
                    <th className="text-left pb-2 pr-4 text-xs font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wide">Platform</th>
                    <th className="text-right pb-2 px-3 text-xs font-bold text-green-600 dark:text-green-400 uppercase tracking-wide">Nakit</th>
                    <th className="text-right pb-2 px-3 text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wide">Kredi Kartı</th>
                    <th className="text-right pb-2 px-3 text-xs font-bold text-purple-600 dark:text-purple-400 uppercase tracking-wide">Online</th>
                    <th className="text-right pb-2 pl-3 text-xs font-bold text-violet-700 dark:text-violet-300 uppercase tracking-wide">Toplam</th>
                  </tr>
                </thead>
                <tbody>
                  {platformStats.map(p => (
                    <tr key={p.name} className="border-b border-violet-100 dark:border-violet-900/40 last:border-0">
                      <td className="py-2 pr-4 font-semibold text-foreground">
                        <span className="mr-1.5">{p.name.toLowerCase().includes("yemeksepeti") ? "🍽️" : p.name.toLowerCase().includes("trendyol") ? "🛍️" : p.name.toLowerCase().includes("getir") ? "⚡" : "🌐"}</span>
                        {p.name}
                      </td>
                      <td className="py-2 px-3 text-right text-green-700 dark:text-green-300 font-medium">{p.cash > 0 ? formatCurrencyInt(p.cash) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="py-2 px-3 text-right text-blue-700 dark:text-blue-300 font-medium">{p.card > 0 ? formatCurrencyInt(p.card) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="py-2 px-3 text-right text-purple-700 dark:text-purple-300 font-medium">{p.online > 0 ? formatCurrencyInt(p.online) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="py-2 pl-3 text-right font-black text-violet-700 dark:text-violet-300">{formatCurrencyInt(p.total)}</td>
                    </tr>
                  ))}
                </tbody>
                {platformStats.length > 1 && (
                  <tfoot>
                    <tr className="border-t-2 border-violet-300 dark:border-violet-600">
                      <td className="pt-2 pr-4 font-black text-violet-700 dark:text-violet-300 text-xs uppercase tracking-wide">Platform Toplam</td>
                      <td className="pt-2 px-3 text-right font-bold text-green-700 dark:text-green-300">{platformTotals.cash > 0 ? formatCurrencyInt(platformTotals.cash) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="pt-2 px-3 text-right font-bold text-blue-700 dark:text-blue-300">{platformTotals.card > 0 ? formatCurrencyInt(platformTotals.card) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="pt-2 px-3 text-right font-bold text-purple-700 dark:text-purple-300">{platformTotals.online > 0 ? formatCurrencyInt(platformTotals.online) : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="pt-2 pl-3 text-right font-black text-violet-800 dark:text-violet-200 text-base">{formatCurrencyInt(platformTotals.total)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* Ürün tablosu */}
        {zFilteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-3 text-muted-foreground">
            <CalendarRange className="w-10 h-10 opacity-20" />
            <p className="text-sm">Seçili tarih aralığında sipariş bulunamadı.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border/50">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/40 border-b border-border">
                  <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">#</th>
                  <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Ürün Adı</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Birim Fiyat</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3">Adet</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Toplam</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  let rowIdx = 0;
                  return zGroupedReport.map(group => (
                    <>
                      {/* Grup başlığı */}
                      <tr key={`g-${group.label}`} className="bg-violet-50 dark:bg-violet-900/20 border-y border-violet-200/60 dark:border-violet-800/40">
                        <td colSpan={5} className="px-5 py-2 font-black text-violet-700 dark:text-violet-300 text-xs uppercase tracking-widest">
                          {group.label}
                        </td>
                      </tr>
                      {/* Grup ürünleri */}
                      {group.products.map(p => {
                        rowIdx += 1;
                        return (
                          <tr key={p.name} className="hover:bg-secondary/20 transition-colors border-b border-border/30">
                            <td className="px-5 py-3 text-muted-foreground font-medium text-xs">{rowIdx}</td>
                            <td className="px-4 py-3 font-semibold text-foreground">{p.name}</td>
                            <td className="px-4 py-3 text-right text-muted-foreground">{formatCurrencyInt(p.unitPrice)}</td>
                            <td className="px-4 py-3 text-right font-bold text-foreground">{p.qty}</td>
                            <td className="px-5 py-3 text-right font-bold text-foreground">{formatCurrencyInt(p.total)}</td>
                          </tr>
                        );
                      })}
                      {/* Grup ara toplamı */}
                      <tr key={`st-${group.label}`} className="bg-secondary/30 border-b-2 border-border/60">
                        <td colSpan={3} className="px-5 py-2 text-xs font-bold text-muted-foreground italic">
                          {group.label} ara toplam
                        </td>
                        <td className="px-4 py-2 text-right font-bold text-foreground text-sm">{group.qty}</td>
                        <td className="px-5 py-2 text-right font-bold text-foreground text-sm">{formatCurrencyInt(group.subtotal)}</td>
                      </tr>
                    </>
                  ));
                })()}
              </tbody>
              <tfoot>
                <tr className="bg-violet-500/10 border-t-2 border-violet-400/50">
                  <td colSpan={3} className="px-5 py-4 font-black text-violet-700 dark:text-violet-300 text-sm uppercase tracking-wide">Genel Toplam</td>
                  <td className="px-4 py-4 text-right font-black text-foreground text-base">
                    {zGroupedReport.reduce((a, g) => a + g.qty, 0)}
                  </td>
                  <td className="px-5 py-4 text-right font-black text-violet-700 dark:text-violet-300 text-base">
                    {formatCurrencyInt(zGrandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Best Selling Products Pie + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Pie Chart */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-2 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center">
              <Package className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">En Çok Satılan Ürünler</h3>
              <p className="text-xs text-muted-foreground">{periodLabel} — adet bazında</p>
            </div>
          </div>
          {topProductsPieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">Bu dönemde veri yok</div>
          ) : (
            <>
              <div className="flex-1 min-h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={topProductsPieData}
                      cx="50%"
                      cy="48%"
                      outerRadius={95}
                      innerRadius={50}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                      label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                        if (percent < 0.05) return null;
                        const RADIAN = Math.PI / 180;
                        const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                        const x = cx + radius * Math.cos(-midAngle * RADIAN);
                        const y = cy + radius * Math.sin(-midAngle * RADIAN);
                        return (
                          <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight="bold">
                            {`%${(percent * 100).toFixed(0)}`}
                          </text>
                        );
                      }}
                      labelLine={false}
                    >
                      {topProductsPieData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value: number, name: string) => [`${value} adet (%${totalTopQty > 0 ? ((value / totalTopQty) * 100).toFixed(1) : 0})`, name]}
                      contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 8px 24px rgba(0,0,0,0.12)", fontSize: "13px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              {/* Legend */}
              <div className="mt-4 space-y-1.5">
                {topProductsPieData.map((entry, i) => (
                  <div key={i} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="text-xs text-foreground truncate font-medium">{entry.name}</span>
                    </div>
                    <span className="text-xs font-bold text-muted-foreground flex-shrink-0">{entry.value} adet</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Product Sales Table */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500/20 to-orange-500/5 border border-orange-500/20 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-orange-500" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Ürün Sıralama</h3>
                <p className="text-xs text-muted-foreground">{periodLabel} — adet & ciro</p>
              </div>
            </div>
            <div className="bg-primary/10 text-primary px-3 py-1.5 rounded-full flex items-center gap-1.5">
              <span className="text-xs font-bold">{productSalesForPeriod.reduce((a, p) => a + p.qty, 0)} adet</span>
            </div>
          </div>

          {productSalesForPeriod.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground py-10 gap-3">
              <ShoppingBag className="w-10 h-10 opacity-20" />
              <p className="text-sm">Bu dönemde satış verisi bulunamadı.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 max-h-[440px] pr-1">
              {productSalesForPeriod.map((product, idx) => {
                const maxQty = productSalesForPeriod[0].qty;
                const pct = maxQty > 0 ? (product.qty / maxQty) * 100 : 0;
                const color = PIE_COLORS[idx % PIE_COLORS.length];
                return (
                  <div key={product.name} className="flex items-center gap-3 group">
                    <span className="w-6 text-center text-xs font-bold text-muted-foreground flex-shrink-0">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold text-foreground truncate">{product.name}</span>
                        <span className="text-xs font-bold text-foreground ml-2 flex-shrink-0">{product.qty} adet</span>
                      </div>
                      <div className="relative h-2 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="absolute left-0 top-0 h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: color }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0 w-20 text-right">
                      {formatCurrency(product.revenue)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {/* Gizli yazdırma alanı */}
      <div style={{ display: "none" }}>
        <div ref={printRef}>
          <h1>ÇD Döner — Günlük Satış Raporu</h1>
          <p className="sub">{format(new Date(), "dd MMMM yyyy", { locale: tr })}</p>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Ürün Adı</th>
                <th className="num">Birim Fiyat</th>
                <th className="num">Adet</th>
                <th className="num">Toplam</th>
              </tr>
            </thead>
            <tbody>
              {dailyProductReport.map((p, idx) => (
                <tr key={p.name}>
                  <td>{idx + 1}</td>
                  <td className="name-col">{p.name.toLowerCase()}</td>
                  <td className="num">{formatCurrencyInt(p.unitPrice)}</td>
                  <td className="num">{p.qty}</td>
                  <td className="num">{formatCurrencyInt(p.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="total-row">
                <td colSpan={3} className="total-label">Genel Toplam</td>
                <td className="num">{dailyProductReport.reduce((a, p) => a + p.qty, 0)}</td>
                <td className="num">{formatCurrencyInt(dailyGrandTotal)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Z Raporu — Gizli yazdırma alanı */}
      <div style={{ display: "none" }}>
        <div ref={zPrintRef}>
          <h1>ÇD Döner — Z Raporu</h1>
          <p className="sub">
            {zStart === zEnd
              ? format(parseISO(zStart), "dd MMMM yyyy", { locale: tr })
              : `${format(parseISO(zStart), "dd MMMM yyyy", { locale: tr })} — ${format(parseISO(zEnd), "dd MMMM yyyy", { locale: tr })}`
            }
            {" "}· {zStats.count} sipariş
          </p>
          <table>
            <colgroup>
              <col className="c-idx" />
              <col className="c-name" />
              <col className="c-unit" />
              <col className="c-qty" />
              <col className="c-total" />
            </colgroup>
            <thead>
              <tr>
                <th>#</th>
                <th>Ürün Adı</th>
                <th className="num">Birim Fiyat</th>
                <th className="num">Adet</th>
                <th className="num">Toplam</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                let idx = 0;
                return zGroupedReport.map(group => (
                  <>
                    <tr key={`pg-${group.label}`} style={{ backgroundColor: "#f0ebff" }}>
                      <td colSpan={5} style={{ fontWeight: "bold", fontSize: "10px", textTransform: "uppercase", letterSpacing: "1px", padding: "3px 4px", borderBottom: "1px solid #999" }}>
                        {group.label}
                      </td>
                    </tr>
                    {group.products.map(p => {
                      idx += 1;
                      return (
                        <tr key={p.name}>
                          <td>{idx}</td>
                          <td className="name-col">{p.name}</td>
                          <td className="num">{formatCurrencyInt(p.unitPrice)}</td>
                          <td className="num">{p.qty}</td>
                          <td className="num">{formatCurrencyInt(p.total)}</td>
                        </tr>
                      );
                    })}
                    <tr key={`pst-${group.label}`} className="subtotal-row">
                      <td colSpan={3}>{group.label} ara toplam</td>
                      <td className="num">{group.qty}</td>
                      <td className="num">{formatCurrencyInt(group.subtotal)}</td>
                    </tr>
                  </>
                ));
              })()}
            </tbody>
          </table>
          <div className="summary">
            <div className="summary-row"><span>Nakit Tahsilat</span><span>{formatCurrencyInt(zStats.cash)}</span></div>
            <div className="summary-row"><span>Kredi Kartı Tahsilat</span><span>{formatCurrencyInt(zStats.card)}</span></div>
            <div className="summary-row"><span>Online Tahsilat</span><span>{formatCurrencyInt(zStats.online)}</span></div>
            {platformStats.length > 0 && (
              <>
                <div className="summary-row" style={{ borderTop: "1px dashed #ccc", marginTop: "4px", paddingTop: "4px", color: "#555", fontSize: "10px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  <span>Platform Dağılımı (bilgi amaçlı)</span>
                </div>
                {platformStats.map(p => (
                  <div key={p.name}>
                    <div className="summary-row" style={{ paddingLeft: "10px", fontWeight: "bold" }}>
                      <span>{p.name.toLowerCase().includes("yemeksepeti") ? "🍽️" : p.name.toLowerCase().includes("trendyol") ? "🛍️" : p.name.toLowerCase().includes("getir") ? "⚡" : "🌐"} {p.name}</span>
                      <span>{formatCurrencyInt(p.total)}</span>
                    </div>
                    {p.cash > 0 && <div className="summary-row" style={{ paddingLeft: "20px", fontSize: "10px", color: "#555" }}><span>↳ Nakit</span><span>{formatCurrencyInt(p.cash)}</span></div>}
                    {p.card > 0 && <div className="summary-row" style={{ paddingLeft: "20px", fontSize: "10px", color: "#555" }}><span>↳ Kredi Kartı</span><span>{formatCurrencyInt(p.card)}</span></div>}
                    {p.online > 0 && <div className="summary-row" style={{ paddingLeft: "20px", fontSize: "10px", color: "#555" }}><span>↳ Online</span><span>{formatCurrencyInt(p.online)}</span></div>}
                  </div>
                ))}
                {platformStats.length > 1 && (
                  <div className="summary-row" style={{ paddingLeft: "10px", borderTop: "1px solid #ddd", marginTop: "2px", paddingTop: "2px", fontWeight: "bold", color: "#6d28d9" }}>
                    <span>Platform Genel Toplam</span>
                    <span>{formatCurrencyInt(platformTotals.total)}</span>
                  </div>
                )}
              </>
            )}
            <div className="summary-row bold"><span>TOPLAM CİRO</span><span>{formatCurrencyInt(zStats.total)}</span></div>
            <div className="summary-row grand">
              <span>GENEL TOPLAM ({zGroupedReport.reduce((a, g) => a + g.qty, 0)} adet)</span>
              <span>{formatCurrencyInt(zGrandTotal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Z Raporu Önizleme Modalı */}
      {zPrintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setZPrintOpen(false)} />
          <div className="bg-white dark:bg-card w-full max-w-2xl rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-secondary/30 flex-shrink-0">
              <div className="flex items-center gap-2">
                <CalendarRange className="w-5 h-5 text-violet-500" />
                <h2 className="font-bold text-lg">Z Raporu Önizleme</h2>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={handleZPrint} className="flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-sm font-bold transition-all">
                  <Printer className="w-4 h-4" />
                  Yazdır
                </button>
                <button onClick={() => setZPrintOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <div className="bg-white rounded-xl border border-border shadow-sm p-6 font-mono text-sm text-black">
                <div className="mb-4">
                  <div className="text-lg font-bold">ÇD Döner — Z Raporu</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {zStart === zEnd
                      ? format(parseISO(zStart), "dd MMMM yyyy", { locale: tr })
                      : `${format(parseISO(zStart), "dd MMMM yyyy", { locale: tr })} — ${format(parseISO(zEnd), "dd MMMM yyyy", { locale: tr })}`
                    }
                    {" "}· {zStats.count} sipariş
                  </div>
                </div>
                {/* Özet */}
                <div className="grid grid-cols-3 gap-3 mb-5 text-center">
                  <div className="bg-gray-50 rounded-lg p-3 border">
                    <div className="text-xs text-gray-500 font-semibold">Toplam Ciro</div>
                    <div className="text-base font-black text-gray-800 mt-0.5">{formatCurrencyInt(zStats.total)}</div>
                  </div>
                  <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                    <div className="text-xs text-green-600 font-semibold">Nakit</div>
                    <div className="text-base font-black text-green-700 mt-0.5">{formatCurrencyInt(zStats.cash)}</div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                    <div className="text-xs text-blue-600 font-semibold">Kredi Kartı</div>
                    <div className="text-base font-black text-blue-700 mt-0.5">{formatCurrencyInt(zStats.card)}</div>
                  </div>
                </div>
                {/* Ürün tablosu */}
                <table className="w-full text-sm border-collapse" style={{ tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "28px" }} />
                    <col />
                    <col style={{ width: "70px" }} />
                    <col style={{ width: "40px" }} />
                    <col style={{ width: "72px" }} />
                  </colgroup>
                  <thead>
                    <tr className="border-b-2 border-gray-300">
                      <th className="text-left py-2 px-1 text-xs font-bold text-gray-500 uppercase">#</th>
                      <th className="text-left py-2 px-2 text-xs font-bold text-gray-500 uppercase">Ürün Adı</th>
                      <th className="text-right py-2 px-1 text-xs font-bold text-gray-500 uppercase">Birim</th>
                      <th className="text-right py-2 px-1 text-xs font-bold text-gray-500 uppercase">Adet</th>
                      <th className="text-right py-2 px-1 text-xs font-bold text-gray-500 uppercase">Toplam</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      let rowIdx = 0;
                      return zGroupedReport.map(group => (
                        <>
                          <tr key={`mg-${group.label}`} className="bg-violet-50 border-y border-violet-200">
                            <td colSpan={5} className="py-1.5 px-2 font-black text-violet-700 text-xs uppercase tracking-widest">{group.label}</td>
                          </tr>
                          {group.products.map(p => {
                            rowIdx += 1;
                            return (
                              <tr key={p.name} className="border-b border-gray-100">
                                <td className="py-2 px-1 text-gray-400 text-xs">{rowIdx}</td>
                                <td className="py-2 px-2 font-semibold text-gray-800 break-words leading-tight">{p.name}</td>
                                <td className="py-2 px-1 text-right text-gray-500 text-xs tabular-nums">{formatCurrencyInt(p.unitPrice)}</td>
                                <td className="py-2 px-1 text-right font-bold text-gray-800 text-xs tabular-nums">{p.qty}</td>
                                <td className="py-2 px-1 text-right font-bold text-gray-800 text-xs tabular-nums">{formatCurrencyInt(p.total)}</td>
                              </tr>
                            );
                          })}
                          <tr key={`mst-${group.label}`} className="bg-gray-50 border-b-2 border-gray-300">
                            <td colSpan={3} className="py-1.5 px-2 text-xs text-gray-500 italic">{group.label} ara toplam</td>
                            <td className="py-1.5 px-1 text-right font-bold text-gray-700 text-xs tabular-nums">{group.qty}</td>
                            <td className="py-1.5 px-1 text-right font-bold text-gray-700 text-xs tabular-nums">{formatCurrencyInt(group.subtotal)}</td>
                          </tr>
                        </>
                      ));
                    })()}
                  </tbody>
                </table>
                {/* Özet */}
                <div className="mt-4 border-t border-gray-200 pt-3 space-y-1 font-mono text-sm text-black">
                  <div className="flex justify-between text-xs text-gray-500 pb-1">
                    <span>Nakit Tahsilat</span><span>{formatCurrencyInt(zStats.cash)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Kart Tahsilat</span><span>{formatCurrencyInt(zStats.card)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Online Tahsilat</span><span>{formatCurrencyInt(zStats.online)}</span>
                  </div>
                  {platformStats.length > 0 && (
                    <>
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pt-2 border-t border-dashed border-gray-200">Platform Dağılımı (bilgi amaçlı)</div>
                      {platformStats.map(p => (
                        <div key={p.name} className="pl-2 mt-1">
                          <div className="flex justify-between text-xs text-gray-700 font-bold">
                            <span>{p.name.toLowerCase().includes("yemeksepeti") ? "🍽️" : p.name.toLowerCase().includes("trendyol") ? "🛍️" : p.name.toLowerCase().includes("getir") ? "⚡" : "🌐"} {p.name}</span>
                            <span>{formatCurrencyInt(p.total)}</span>
                          </div>
                          {p.cash > 0 && <div className="flex justify-between text-[10px] text-green-600 pl-3"><span>↳ Nakit</span><span>{formatCurrencyInt(p.cash)}</span></div>}
                          {p.card > 0 && <div className="flex justify-between text-[10px] text-blue-600 pl-3"><span>↳ Kredi Kartı</span><span>{formatCurrencyInt(p.card)}</span></div>}
                          {p.online > 0 && <div className="flex justify-between text-[10px] text-purple-600 pl-3"><span>↳ Online</span><span>{formatCurrencyInt(p.online)}</span></div>}
                        </div>
                      ))}
                      {platformStats.length > 1 && (
                        <div className="flex justify-between text-xs font-bold text-violet-700 border-t border-gray-200 pt-1 mt-1 pl-2">
                          <span>Platform Genel Toplam</span>
                          <span>{formatCurrencyInt(platformTotals.total)}</span>
                        </div>
                      )}
                    </>
                  )}
                  <div className="flex justify-between font-black text-sm border-t border-gray-800 pt-2 mt-1">
                    <span>TOPLAM CİRO</span><span>{formatCurrencyInt(zStats.total)}</span>
                  </div>
                  <div className="flex justify-between font-black text-sm border-t-2 border-black pt-2 mt-2 bg-gray-50 rounded px-2 py-2">
                    <span>GENEL TOPLAM ({zGroupedReport.reduce((a, g) => a + g.qty, 0)} adet)</span>
                    <span>{formatCurrencyInt(zGrandTotal)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Önizleme Modalı */}
      {printOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setPrintOpen(false)} />
          <div className="bg-white dark:bg-card w-full max-w-2xl rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-secondary/30 flex-shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                <h2 className="font-bold text-lg">Günlük Satış Raporu Önizleme</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold transition-all"
                >
                  <Printer className="w-4 h-4" />
                  Yazdır
                </button>
                <button onClick={() => setPrintOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {/* Önizleme içeriği */}
              <div className="bg-white rounded-xl border border-border shadow-sm p-6 font-mono text-sm text-black">
                <div className="mb-4">
                  <div className="text-lg font-bold">ÇD Döner — Günlük Satış Raporu</div>
                  <div className="text-xs text-gray-500 mt-0.5">{format(new Date(), "dd MMMM yyyy", { locale: tr })}</div>
                </div>

                {dailyProductReport.length === 0 ? (
                  <p className="text-gray-400 text-sm text-center py-6">Bugün için satış verisi bulunmuyor.</p>
                ) : (
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b-2 border-gray-300">
                        <th className="text-left py-2 px-2 text-xs font-bold text-gray-500 uppercase">#</th>
                        <th className="text-left py-2 px-2 text-xs font-bold text-gray-500 uppercase">Ürün</th>
                        <th className="text-right py-2 px-2 text-xs font-bold text-gray-500 uppercase">Birim</th>
                        <th className="text-right py-2 px-2 text-xs font-bold text-gray-500 uppercase">Adet</th>
                        <th className="text-right py-2 px-2 text-xs font-bold text-gray-500 uppercase">Toplam</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailyProductReport.map((p, idx) => (
                        <tr key={p.name} className="border-b border-gray-100">
                          <td className="py-2 px-2 text-gray-400">{idx + 1}</td>
                          <td className="py-2 px-2 font-semibold text-gray-800 lowercase break-words">{p.name}</td>
                          <td className="py-2 px-2 text-right text-gray-500">{formatCurrencyInt(p.unitPrice)}</td>
                          <td className="py-2 px-2 text-right font-bold text-gray-800">{p.qty}</td>
                          <td className="py-2 px-2 text-right font-bold text-gray-800">{formatCurrencyInt(p.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-orange-400 bg-orange-50">
                        <td colSpan={3} className="py-3 px-2 font-black text-orange-600 text-base">Genel Toplam</td>
                        <td className="py-3 px-2 text-right font-black text-gray-800">
                          {dailyProductReport.reduce((a, p) => a + p.qty, 0)}
                        </td>
                        <td className="py-3 px-2 text-right font-black text-orange-600 text-base">
                          {formatCurrencyInt(dailyGrandTotal)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Salon Siparişleri ── */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle relative overflow-hidden">
        <div className="absolute top-0 right-0 w-36 h-36 rounded-full bg-emerald-500/5 blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/20 flex items-center justify-center">
              <UtensilsCrossed className="w-4 h-4 text-emerald-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Salon Siparişleri</h3>
              <p className="text-xs text-muted-foreground">Masa hesapları ve ödeme raporu</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-xl px-3 py-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Tarih</span>
              <input
                type="date"
                value={salonDate}
                max={todayLocalStr()}
                onChange={e => {
                  setSalonDate(e.target.value);
                  setSalonOrders(loadClosedSalonOrders());
                }}
                className="bg-transparent text-sm font-semibold text-foreground focus:outline-none cursor-pointer"
              />
            </div>
            <button
              onClick={() => { setSalonOrders(loadClosedSalonOrders()); setPaketOrders(loadPaketOrders()); }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
              title="Yenile"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
              Yenile
            </button>
            <button
              onClick={printZRaporu}
              disabled={combinedStats.count === 0}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              Z Raporu
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Banknote className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nakit</span>
            </div>
            <p className="text-2xl font-display font-bold text-foreground">{formatCurrencyInt(salonStats.cash)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Kart</span>
            </div>
            <p className="text-2xl font-display font-bold text-foreground">{formatCurrencyInt(salonStats.card)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-primary/5 p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Toplam</span>
            </div>
            <p className="text-2xl font-display font-bold text-primary">{formatCurrencyInt(salonStats.total)}</p>
          </div>
        </div>

        {/* Order list */}
        {salonDateFiltered.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-8">
            {salonDate
              ? "Bu tarihte salon siparişi bulunmuyor."
              : "Henüz salon siparişi yok."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b-2 border-border">
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Masa</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Ürünler</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Saat</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Ödeme</th>
                  <th className="text-right py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {[...salonDateFiltered].reverse().map(order => (
                  <tr key={order.id} className="border-b border-border/40 hover:bg-secondary/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-foreground">Masa {order.tableNum}</td>
                    <td className="py-2.5 px-3 text-muted-foreground text-xs max-w-[220px]">
                      {order.items.map(i => `${i.qty}× ${i.name}`).join(", ")}
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">
                      {format(new Date(order.closedAt), "HH:mm", { locale: tr })}
                    </td>
                    <td className="py-2.5 px-3">
                      {order.paymentMethod === "cash" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full">
                          <Banknote className="w-3 h-3" /> Nakit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-full">
                          <CreditCard className="w-3 h-3" /> Kart
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-foreground">{formatCurrencyInt(order.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-primary/30 bg-primary/5">
                  <td colSpan={4} className="py-3 px-3 font-black text-primary text-sm">
                    Salon Toplam ({salonStats.count} sipariş)
                  </td>
                  <td className="py-3 px-3 text-right font-black text-primary text-base">{formatCurrencyInt(salonStats.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ── Paket Siparişleri ── */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle relative overflow-hidden">
        <div className="absolute top-0 right-0 w-36 h-36 rounded-full bg-blue-500/5 blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center">
              <Package className="w-4 h-4 text-blue-500" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Paket Siparişleri</h3>
              <p className="text-xs text-muted-foreground">Gel-al paket siparişleri · {salonDate ? format(parseISO(salonDate), "dd MMM yyyy", { locale: tr }) : "Tüm günler"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Tarih filtresi Salon bölümünden değiştirin</span>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Banknote className="w-4 h-4 text-emerald-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nakit</span>
            </div>
            <p className="text-2xl font-display font-bold text-foreground">{formatCurrencyInt(paketStats.cash)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <CreditCard className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Kart</span>
            </div>
            <p className="text-2xl font-display font-bold text-foreground">{formatCurrencyInt(paketStats.card)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-blue-500/5 p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Toplam</span>
            </div>
            <p className="text-2xl font-display font-bold text-blue-600">{formatCurrencyInt(paketStats.total)}</p>
          </div>
        </div>

        {/* Order list */}
        {paketDateFiltered.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-8">
            Bu tarihte paket siparişi bulunmuyor.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b-2 border-border">
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">#</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Ürünler</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Saat</th>
                  <th className="text-left py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Ödeme</th>
                  <th className="text-right py-2.5 px-3 text-xs font-bold text-muted-foreground uppercase">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {[...paketDateFiltered].reverse().map((order, idx) => (
                  <tr key={order.id} className="border-b border-border/40 hover:bg-secondary/20 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-muted-foreground">#{paketDateFiltered.length - idx}</td>
                    <td className="py-2.5 px-3 text-muted-foreground text-xs max-w-[220px]">
                      {order.items.map(i => `${i.qty}× ${i.name}`).join(", ")}
                    </td>
                    <td className="py-2.5 px-3 text-muted-foreground">
                      {format(new Date(order.createdAt), "HH:mm", { locale: tr })}
                    </td>
                    <td className="py-2.5 px-3">
                      {order.paymentMethod === "cash" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full">
                          <Banknote className="w-3 h-3" /> Nakit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-full">
                          <CreditCard className="w-3 h-3" /> Kart
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-foreground">{formatCurrencyInt(order.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-blue-400/30 bg-blue-500/5">
                  <td colSpan={4} className="py-3 px-3 font-black text-blue-600 text-sm">
                    Paket Toplam ({paketStats.count} sipariş)
                  </td>
                  <td className="py-3 px-3 text-right font-black text-blue-600 text-base">{formatCurrencyInt(paketStats.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* ── Birleşik Günlük Özet ── */}
      <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-3xl p-6 shadow-subtle">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/25 to-primary/10 border border-primary/25 flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">Günlük Toplam Özet</h3>
            <p className="text-xs text-muted-foreground">Salon + Paket birleşik · {salonDate ? format(parseISO(salonDate), "dd MMM yyyy", { locale: tr }) : "Tüm günler"}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-50 dark:bg-emerald-950/20 p-4">
            <div className="flex items-center gap-1.5 mb-1.5">
              <Banknote className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase">Nakit</span>
            </div>
            <p className="text-xl font-display font-bold text-emerald-700 dark:text-emerald-400">{formatCurrencyInt(combinedStats.cash)}</p>
          </div>
          <div className="rounded-2xl border border-blue-400/30 bg-blue-50 dark:bg-blue-950/20 p-4">
            <div className="flex items-center gap-1.5 mb-1.5">
              <CreditCard className="w-3.5 h-3.5 text-blue-600" />
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase">Kart</span>
            </div>
            <p className="text-xl font-display font-bold text-blue-700 dark:text-blue-400">{formatCurrencyInt(combinedStats.card)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 mb-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-muted-foreground uppercase">Sipariş</span>
            </div>
            <p className="text-xl font-display font-bold text-foreground">{combinedStats.count}</p>
          </div>
          <div className="rounded-2xl border-2 border-primary/30 bg-primary/8 p-4">
            <div className="flex items-center gap-1.5 mb-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold text-primary uppercase">Genel Toplam</span>
            </div>
            <p className="text-xl font-display font-bold text-primary">{formatCurrencyInt(combinedStats.total)}</p>
          </div>
        </div>
      </div>

      {/* ── Müşteri Sipariş Sıklığı (Accordion) ── */}
      <div className="bg-card rounded-3xl border border-border/50 shadow-subtle overflow-hidden">
        <button
          onClick={() => setStatsOpen(v => !v)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-secondary/30 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <div className="text-left">
              <h2 className="font-bold text-foreground">Müşteri Sipariş Sıklığı</h2>
              <p className="text-xs text-muted-foreground mt-0.5">En çok sipariş veren müşterileri görüntüle</p>
            </div>
          </div>
          <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${statsOpen ? "rotate-180" : ""}`} />
        </button>

        {statsOpen && (
          <>
            <div className="flex items-center gap-2 px-6 py-3 border-t border-border bg-secondary/20">
              {([7, 15, 30, 60] as const).map(d => (
                <button
                  key={d}
                  onClick={() => setStatsDays(d)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${statsDays === d ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40"}`}
                >
                  {d} gün
                </button>
              ))}
              <button
                onClick={() => fetchCustomerStats(statsDays)}
                disabled={statsLoading}
                className="ml-auto px-3 py-1 rounded-lg text-xs font-semibold border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
              >
                {statsLoading ? <Loader2 className="w-3 h-3 animate-spin inline" /> : "↻"}
              </button>
            </div>

            <div className="divide-y divide-border">
              {statsLoading ? (
                <div className="flex items-center justify-center py-12 gap-3 text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-sm">Yükleniyor...</span>
                </div>
              ) : customerStats.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
                  <Users className="w-8 h-8 opacity-25" />
                  <p className="text-sm">Bu dönemde sipariş bulunamadı</p>
                </div>
              ) : (
                customerStats.slice(0, 10).map((s, i) => (
                  <div key={s.phoneNumber} className="flex items-center gap-4 px-6 py-3 hover:bg-secondary/30 transition-colors">
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                      i === 0 ? "bg-amber-400/20 text-amber-600" :
                      i === 1 ? "bg-slate-300/30 text-slate-500" :
                      i === 2 ? "bg-orange-400/15 text-orange-600" :
                      "bg-secondary text-muted-foreground"
                    }`}>
                      {i + 1}
                    </span>
                    <Phone className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                    <span className="flex-1 font-mono text-sm font-medium tracking-wide text-foreground">
                      {s.phoneNumber}
                    </span>
                    <div className="text-right">
                      <p className="text-sm font-bold text-foreground">
                        <span className="text-primary text-base">{s.orderCount}</span>
                        <span className="text-muted-foreground font-normal text-xs ml-1">sipariş</span>
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        Son: {new Date(s.lastOrderDate).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {customerStats.length > 0 && (
              <div className="px-6 py-3 border-t border-border bg-secondary/20">
                <p className="text-xs text-muted-foreground">
                  Toplam <span className="font-bold text-foreground">{customerStats.length}</span> farklı müşteri · <span className="font-bold text-foreground">{customerStats.reduce((s, c) => s + c.orderCount, 0)}</span> sipariş (son {statsDays} gün)
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, accent }: {
  title: string;
  value: string;
  subtitle: string;
  accent: "orange" | "blue" | "purple" | "green";
}) {
  const styles = {
    orange: { gradient: "from-orange-500 to-amber-500", glow: "shadow-orange-500/25", ring: "ring-orange-400/25", blob: "bg-orange-300/20" },
    blue:   { gradient: "from-blue-500 to-blue-600",    glow: "shadow-blue-500/25",   ring: "ring-blue-400/25",   blob: "bg-blue-300/20" },
    purple: { gradient: "from-violet-500 to-purple-600",glow: "shadow-violet-500/25", ring: "ring-violet-400/25", blob: "bg-purple-300/20" },
    green:  { gradient: "from-emerald-500 to-teal-500", glow: "shadow-emerald-500/25",ring: "ring-emerald-400/25",blob: "bg-emerald-300/20" },
  }[accent];
  return (
    <div className={`relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br ${styles.gradient} shadow-lg ${styles.glow} ring-1 ${styles.ring} group hover:-translate-y-0.5 hover:shadow-xl transition-all duration-300`}>
      <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full ${styles.blob} blur-2xl`} />
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent pointer-events-none rounded-2xl" />
      <p className="relative text-[10px] font-bold text-white/65 uppercase tracking-widest mb-2">{title}</p>
      <h3 className="relative text-3xl font-bold text-white leading-none mb-2">{value}</h3>
      <p className="relative text-[11px] text-white/60 font-medium">{subtitle}</p>
    </div>
  );
}
