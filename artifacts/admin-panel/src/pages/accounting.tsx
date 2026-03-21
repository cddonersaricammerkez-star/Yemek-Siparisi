import { useState, useMemo } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { subDays, format, isToday, isThisWeek, isThisMonth, isThisYear } from "date-fns";
import { tr } from "date-fns/locale";
import { ShoppingBag } from "lucide-react";

type Period = "today" | "week" | "month" | "all";

export default function Accounting() {
  const [period, setPeriod] = useState<Period>("month");
  
  const { data: orders = [], isLoading } = useListAdminOrders();

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      // Only count valid revenue orders
      if (o.status === "rejected") return false;
      
      const date = new Date(o.createdAt);
      if (period === "today") return isToday(date);
      if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
      if (period === "month") return isThisMonth(date);
      return true;
    });
  }, [orders, period]);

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
      { name: "Kredi Kartı", value: card, color: "#3b82f6" }
    ];
  }, [filteredOrders]);

  const productSales = useMemo(() => {
    type ProductRow = {
      name: string;
      unitPrice: number;
      today: number;
      week: number;
      month: number;
      year: number;
      total: number;
    };
    const map = new Map<string, ProductRow>();

    const validOrders = orders.filter(o => o.status !== "rejected");
    validOrders.forEach(order => {
      const d = new Date(order.createdAt);
      const items = (order.items ?? []) as Array<{ name: string; price: number; quantity: number }>;
      items.forEach(item => {
        const key = item.name;
        if (!map.has(key)) {
          map.set(key, { name: item.name, unitPrice: item.price, today: 0, week: 0, month: 0, year: 0, total: 0 });
        }
        const row = map.get(key)!;
        const qty = item.quantity;
        if (isToday(d)) row.today += qty;
        if (isThisWeek(d, { weekStartsOn: 1 })) row.week += qty;
        if (isThisMonth(d)) row.month += qty;
        if (isThisYear(d)) row.year += qty;
        row.total += qty;
      });
    });
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [orders]);

  const chartData = useMemo(() => {
    // Generate last 7 days
    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = subDays(new Date(), 6 - i);
      return {
        dateStr: format(d, 'yyyy-MM-dd'),
        display: format(d, 'dd MMM', { locale: tr }),
        revenue: 0,
        orders: 0
      };
    });

    // We only map the 7 day chart if viewing week or all, otherwise it's weird, but let's keep it as a 7-day trend always
    orders.forEach(o => {
      if (o.status === "rejected") return;
      const dStr = format(new Date(o.createdAt), 'yyyy-MM-dd');
      const day = days.find(day => day.dateStr === dStr);
      if (day) {
        day.revenue += o.totalPrice;
        day.orders += 1;
      }
    });

    return days;
  }, [orders]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="w-64 h-12 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-[400px] lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-[400px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Muhasebe & Raporlar</h1>
          <p className="text-muted-foreground mt-1">Finansal durumunuzu ve sipariş analizlerini inceleyin.</p>
        </div>
        
        <div className="bg-secondary p-1.5 rounded-xl border border-border flex gap-1">
          {[
            { id: "today", label: "Bugün" },
            { id: "week", label: "Bu Hafta" },
            { id: "month", label: "Bu Ay" },
            { id: "all", label: "Tüm Zamanlar" }
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id as Period)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                period === p.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Toplam Ciro" value={formatCurrency(stats.totalRevenue)} subtitle={`${stats.orderCount} geçerli siparişten`} />
        <StatCard title="Sipariş Sayısı" value={stats.orderCount.toString()} subtitle="Reddedilenler hariç" />
        <StatCard title="Ortalama Sepet Tutarı" value={formatCurrency(stats.avgOrder)} subtitle="Sipariş başına" />
        <StatCard title="Teslimat Başarısı" value={`%${stats.deliveryRate}`} subtitle="Tamamlanan sipariş oranı" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Chart */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle lg:col-span-2">
          <h3 className="text-lg font-bold mb-6">Son 7 Günlük Ciro Trendi</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="display" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(val) => `₺${val}`} />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: 'var(--shadow-floating)' }}
                  formatter={(value: number) => [formatCurrency(value), "Ciro"]}
                  labelStyle={{ fontWeight: 'bold', color: 'hsl(var(--foreground))', marginBottom: '4px' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle flex flex-col">
          <h3 className="text-lg font-bold mb-6">Ödeme Yöntemleri Dağılımı</h3>
          {stats.totalRevenue === 0 ? (
             <div className="flex-1 flex items-center justify-center text-muted-foreground">Veri bulunmuyor</div>
          ) : (
            <div className="flex-1 min-h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={90}
                    paddingAngle={5}
                    dataKey="value"
                    stroke="none"
                  >
                    {paymentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value: number) => [formatCurrency(value), "Tutar"]}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: 'var(--shadow-floating)' }}
                  />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Product Sales Breakdown */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-bold text-foreground">Ürün Satış Dökümü</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Tüm zamanlar — gün / hafta / ay / yıl bazında satış adetleri</p>
          </div>
          <div className="flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full">
            <ShoppingBag className="w-4 h-4" />
            <span className="text-sm font-bold">{productSales.reduce((a, p) => a + p.total, 0)} toplam adet</span>
          </div>
        </div>

        {productSales.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground">
            <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">Henüz satış verisi bulunamadı.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b border-border/60">
                  <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 pr-4">Ürün Adı</th>
                  <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 px-3">
                    <span className="inline-flex items-center gap-1">Bugün</span>
                  </th>
                  <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 px-3">Bu Hafta</th>
                  <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 px-3">Bu Ay</th>
                  <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 px-3">Bu Yıl</th>
                  <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide pb-3 pl-3">Toplam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {productSales.map((product, idx) => (
                  <tr key={product.name} className="group hover:bg-secondary/30 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-semibold text-foreground text-sm">{product.name}</span>
                          <span className="text-xs text-muted-foreground ml-2">{formatCurrency(product.unitPrice)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <PeriodBadge value={product.today} color="orange" />
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <PeriodBadge value={product.week} color="blue" />
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <PeriodBadge value={product.month} color="purple" />
                    </td>
                    <td className="py-3.5 px-3 text-center">
                      <PeriodBadge value={product.year} color="green" />
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <span className="font-bold text-foreground text-sm">{product.total} adet</span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-border bg-secondary/10">
                  <td className="pt-4 pb-2 font-bold text-foreground text-sm pr-4">Toplam</td>
                  <td className="pt-4 pb-2 text-center px-3 font-bold text-foreground text-sm">{productSales.reduce((a, p) => a + p.today, 0)}</td>
                  <td className="pt-4 pb-2 text-center px-3 font-bold text-foreground text-sm">{productSales.reduce((a, p) => a + p.week, 0)}</td>
                  <td className="pt-4 pb-2 text-center px-3 font-bold text-foreground text-sm">{productSales.reduce((a, p) => a + p.month, 0)}</td>
                  <td className="pt-4 pb-2 text-center px-3 font-bold text-foreground text-sm">{productSales.reduce((a, p) => a + p.year, 0)}</td>
                  <td className="pt-4 pb-2 text-right pl-3 font-bold text-primary text-base">{productSales.reduce((a, p) => a + p.total, 0)} adet</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle }: { title: string, value: string, subtitle: string }) {
  return (
    <div className="bg-card rounded-2xl p-6 border border-border/50 shadow-subtle">
      <p className="text-sm font-medium text-muted-foreground mb-2">{title}</p>
      <h3 className="text-3xl font-display font-bold text-foreground">{value}</h3>
      <p className="text-xs text-muted-foreground mt-2 font-medium">{subtitle}</p>
    </div>
  );
}

function PeriodBadge({ value, color }: { value: number; color: "orange" | "blue" | "purple" | "green" }) {
  if (value === 0) {
    return <span className="text-sm text-muted-foreground/40 font-medium">—</span>;
  }
  const colors = {
    orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    purple: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
    green: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  };
  return (
    <span className={`inline-flex items-center justify-center min-w-[36px] h-7 px-2 rounded-full text-sm font-bold ${colors[color]}`}>
      {value}
    </span>
  );
}
