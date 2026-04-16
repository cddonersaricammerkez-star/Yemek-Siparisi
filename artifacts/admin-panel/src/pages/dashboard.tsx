import { useListAdminOrders, getListAdminOrdersQueryKey } from "@workspace/api-client-react";
import { formatCurrency, formatDate, formatPhone } from "@/lib/format";
import { 
  TrendingUp, 
  ShoppingBag, 
  Clock, 
  CheckCircle2, 
  ArrowRight,
  PackageCheck
} from "lucide-react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { isToday } from "date-fns";
import { useState, useEffect } from "react";
import { loadClosedSalonOrders } from "@/pages/salon";
import { loadPaketOrders } from "@/pages/paket";

export default function Dashboard() {
  const { data: orders = [], isLoading } = useListAdminOrders({
    query: { queryKey: getListAdminOrdersQueryKey(), refetchInterval: 5000 },
  });

  const [localSalonOrders, setLocalSalonOrders] = useState(() => loadClosedSalonOrders());
  const [localPaketOrders, setLocalPaketOrders] = useState(() => loadPaketOrders());

  useEffect(() => {
    const refresh = () => {
      setLocalSalonOrders(loadClosedSalonOrders());
      setLocalPaketOrders(loadPaketOrders());
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener("focus", refresh); window.removeEventListener("storage", refresh); };
  }, []);

  // Calculate metrics — API siparişleri + yerel masa/paket siparişleri
  const todayApiOrders = orders.filter(o => isToday(new Date(o.createdAt)));
  const todaySalonOrders = localSalonOrders.filter(o => isToday(new Date(o.closedAt)));
  const todayPaketOrders = localPaketOrders.filter(o => isToday(new Date(o.createdAt)));
  const pendingCount = orders.filter(o => o.status === "pending").length;
  const todayRevenue = todayApiOrders.reduce((acc, o) => acc + o.totalPrice, 0)
    + todaySalonOrders.reduce((acc, o) => acc + o.total, 0)
    + todayPaketOrders.reduce((acc, o) => acc + o.total, 0);
  const todayOrderCount = todayApiOrders.length + todaySalonOrders.length + todayPaketOrders.length;
  const deliveredCount = orders.filter(o => o.status === "delivered").length;

  const recentOrders = orders.slice(0, 10);

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
        <Skeleton className="h-[400px] rounded-2xl" />
      </div>
    );
  }

  const statCards = [
    { title: "Bugünkü Sipariş", value: todayOrderCount, icon: ShoppingBag, color: "text-blue-500", bg: "bg-blue-500/10" },
    { title: "Bekleyen Sipariş", value: pendingCount, icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10" },
    { title: "Bugünkü Ciro", value: formatCurrency(todayRevenue), icon: TrendingUp, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { title: "Toplam Teslimat", value: deliveredCount, icon: CheckCircle2, color: "text-primary", bg: "bg-primary/10" },
  ];

  return (
    <div className="space-y-8">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-card rounded-2xl p-6 border border-border/50 shadow-subtle hover:shadow-floating transition-all duration-300 relative overflow-hidden group"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">{stat.title}</p>
                <h3 className="text-3xl font-display font-bold text-foreground">{stat.value}</h3>
              </div>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.bg} ${stat.color} transition-transform group-hover:scale-110`}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
            <div className="absolute -bottom-6 -right-6 w-24 h-24 rounded-full bg-gradient-to-br from-transparent to-black/5 opacity-50 blur-xl" />
          </motion.div>
        ))}
      </div>

      {/* Recent Orders List */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-card rounded-2xl border border-border/50 shadow-subtle overflow-hidden"
      >
        <div className="p-6 border-b border-border/50 flex items-center justify-between bg-secondary/30">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-primary" />
            Son Gelen Siparişler
          </h2>
          <Link href="/orders" className="text-sm font-medium text-primary hover:text-primary-border flex items-center gap-1 transition-colors">
            Tümünü Gör <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-secondary/50 text-muted-foreground font-medium border-b border-border">
              <tr>
                <th className="px-6 py-4 rounded-tl-xl">Sipariş No</th>
                <th className="px-6 py-4">Müşteri</th>
                <th className="px-6 py-4">Tutar</th>
                <th className="px-6 py-4">Tarih</th>
                <th className="px-6 py-4 rounded-tr-xl">Durum</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                    Henüz sipariş bulunmuyor.
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-secondary/20 transition-colors group">
                    <td className="px-6 py-4 font-semibold text-foreground">#{order.id}</td>
                    <td className="px-6 py-4 text-muted-foreground">{formatPhone(order.phoneNumber)}</td>
                    <td className="px-6 py-4 font-bold text-foreground">{formatCurrency(order.totalPrice)}</td>
                    <td className="px-6 py-4 text-muted-foreground">{formatDate(order.createdAt)}</td>
                    <td className="px-6 py-4">
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

// Reusable Status Badge
export function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; classes: string }> = {
    "pending": { label: "Bekliyor", classes: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20" },
    "preparing": { label: "Hazırlanıyor", classes: "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-500/10 dark:text-yellow-400 dark:border-yellow-500/20" },
    "on-the-way": { label: "Yolda", classes: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20" },
    "delivered": { label: "Teslim Edildi", classes: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20" },
    "rejected": { label: "Reddedildi", classes: "bg-red-100 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20" },
    "salon_open": { label: "Masada Açık", classes: "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20" },
  };

  const c = config[status] || { label: status, classes: "bg-gray-100 text-gray-700 border-gray-200" };

  return (
    <span className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-semibold border ${c.classes}`}>
      {c.label}
    </span>
  );
}
