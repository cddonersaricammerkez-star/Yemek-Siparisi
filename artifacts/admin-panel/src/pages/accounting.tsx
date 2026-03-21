import { useState, useMemo } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { subDays, subMonths, format, isToday, isThisWeek, isThisMonth, isThisYear, getHours } from "date-fns";
import { tr } from "date-fns/locale";
import { TrendingUp, ShoppingBag, Package, BarChart2 } from "lucide-react";

type Period = "today" | "week" | "month" | "year";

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
];

function inPeriod(date: Date, period: Period): boolean {
  if (period === "today") return isToday(date);
  if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
  if (period === "month") return isThisMonth(date);
  return isThisYear(date);
}

export default function Accounting() {
  const [period, setPeriod] = useState<Period>("month");

  const { data: allOrders = [], isLoading } = useListAdminOrders();

  const validOrders = useMemo(() => allOrders.filter(o => o.status !== "rejected"), [allOrders]);

  const filteredOrders = useMemo(() =>
    validOrders.filter(o => inPeriod(new Date(o.createdAt), period)),
    [validOrders, period]
  );

  const stats = useMemo(() => {
    const totalRevenue = filteredOrders.reduce((acc, o) => acc + o.totalPrice, 0);
    const orderCount = filteredOrders.length;
    const avgOrder = orderCount > 0 ? totalRevenue / orderCount : 0;
    const delivered = filteredOrders.filter(o => o.status === "delivered").length;
    const deliveryRate = orderCount > 0 ? Math.round((delivered / orderCount) * 100) : 0;
    return { totalRevenue, orderCount, avgOrder, deliveryRate };
  }, [filteredOrders]);

  const paymentData = useMemo(() => {
    const cash = filteredOrders.filter(o => o.paymentMethod === "cash").reduce((acc, o) => acc + o.totalPrice, 0);
    const card = filteredOrders.filter(o => o.paymentMethod === "card").reduce((acc, o) => acc + o.totalPrice, 0);
    return [
      { name: "Nakit", value: cash, color: "#10b981" },
      { name: "Kredi Kartı", value: card, color: "#3b82f6" },
    ];
  }, [filteredOrders]);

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
  }, [validOrders, period]);

  const periodLabel = PERIOD_OPTIONS.find(p => p.id === period)?.label ?? "";

  const totalTopQty = topProductsPieData.reduce((a, p) => a + p.value, 0);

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
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Muhasebe & Raporlar</h1>
          <p className="text-muted-foreground mt-1">Finansal durumunuzu ve sipariş analizlerini inceleyin.</p>
        </div>
        <div className="bg-secondary p-1.5 rounded-xl border border-border flex gap-1">
          {PERIOD_OPTIONS.map(p => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                period === p.id
                  ? "bg-primary text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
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
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <TrendingUp className="w-4.5 h-4.5 text-primary" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Ciro Trendi</h3>
              <p className="text-xs text-muted-foreground">
                {period === "today" && "Bugün saatlik"}
                {period === "week" && "Son 7 gün"}
                {period === "month" && "Son 30 gün"}
                {period === "year" && "Son 12 ay"}
              </p>
            </div>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF5722" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#FF5722" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="display"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  dy={8}
                  interval={period === "month" ? 4 : period === "today" ? 2 : 0}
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
                />
                <Area type="monotone" dataKey="revenue" stroke="#FF5722" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRev)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <BarChart2 className="w-4.5 h-4.5 text-blue-500" />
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

      {/* Best Selling Products Pie + Table */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Pie Chart */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-2 flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Package className="w-4.5 h-4.5 text-primary" />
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
              <div className="w-9 h-9 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <ShoppingBag className="w-4.5 h-4.5 text-orange-500" />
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
    </div>
  );
}

function StatCard({ title, value, subtitle, accent }: {
  title: string;
  value: string;
  subtitle: string;
  accent: "orange" | "blue" | "purple" | "green";
}) {
  const accentClasses = {
    orange: "bg-orange-500/10 text-orange-500",
    blue: "bg-blue-500/10 text-blue-500",
    purple: "bg-purple-500/10 text-purple-500",
    green: "bg-green-500/10 text-green-500",
  };
  return (
    <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-subtle">
      <div className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold mb-3 ${accentClasses[accent]}`}>
        {title}
      </div>
      <h3 className="text-3xl font-display font-bold text-foreground leading-none">{value}</h3>
      <p className="text-xs text-muted-foreground mt-2 font-medium">{subtitle}</p>
    </div>
  );
}
