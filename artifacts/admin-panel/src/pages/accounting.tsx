import { useState, useMemo } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";
import { subDays, format, isToday, isThisWeek, isThisMonth, parseISO } from "date-fns";
import { tr } from "date-fns/locale";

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
