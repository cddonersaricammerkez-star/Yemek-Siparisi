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
    {
      title: "Bugünkü Sipariş",
      value: todayOrderCount,
      icon: ShoppingBag,
      gradient: "from-blue-500 to-blue-600",
      glow: "shadow-blue-500/30",
      ring: "ring-blue-400/30",
      blob1: "bg-blue-400/20",
      blob2: "bg-blue-300/10",
    },
    {
      title: "Bekleyen Sipariş",
      value: pendingCount,
      icon: Clock,
      gradient: "from-amber-400 to-orange-500",
      glow: "shadow-amber-500/30",
      ring: "ring-amber-400/30",
      blob1: "bg-amber-400/20",
      blob2: "bg-orange-300/10",
    },
    {
      title: "Bugünkü Ciro",
      value: formatCurrency(todayRevenue),
      icon: TrendingUp,
      gradient: "from-emerald-500 to-teal-600",
      glow: "shadow-emerald-500/30",
      ring: "ring-emerald-400/30",
      blob1: "bg-emerald-400/20",
      blob2: "bg-teal-300/10",
    },
    {
      title: "Toplam Teslimat",
      value: deliveredCount,
      icon: CheckCircle2,
      gradient: "from-orange-500 to-red-500",
      glow: "shadow-orange-500/30",
      ring: "ring-orange-400/30",
      blob1: "bg-orange-400/20",
      blob2: "bg-red-300/10",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, type: "spring", stiffness: 260, damping: 20 }}
            className={`relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br ${stat.gradient} shadow-lg ${stat.glow} ring-1 ${stat.ring} group hover:-translate-y-1 hover:shadow-xl transition-all duration-300`}
          >
            {/* Background blobs */}
            <div className={`absolute -top-4 -right-4 w-24 h-24 rounded-full ${stat.blob1} blur-2xl`} />
            <div className={`absolute -bottom-6 -left-2 w-20 h-20 rounded-full ${stat.blob2} blur-2xl`} />

            {/* Icon */}
            <div className="relative mb-4">
              <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center ring-1 ring-white/30 group-hover:scale-110 transition-transform duration-300">
                <stat.icon className="w-5 h-5 text-white" />
              </div>
            </div>

            {/* Content */}
            <div className="relative">
              <p className="text-xs font-semibold text-white/70 uppercase tracking-wider mb-1">{stat.title}</p>
              <h3 className="text-3xl font-bold text-white leading-none">{stat.value}</h3>
            </div>

            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent rounded-2xl pointer-events-none" />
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
