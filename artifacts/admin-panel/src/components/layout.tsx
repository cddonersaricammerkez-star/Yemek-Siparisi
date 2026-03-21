import { Link, useLocation } from "wouter";
import { LayoutDashboard, ShoppingBag, PieChart, MenuSquare, Store, BellRing, Bike } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useListAdminOrders } from "@workspace/api-client-react";
import { useOrderNotification } from "@/hooks/use-order-notification";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/orders", label: "Siparişler", icon: ShoppingBag },
  { href: "/accounting", label: "Muhasebe", icon: PieChart },
  { href: "/menu", label: "Menü Yönetimi", icon: MenuSquare },
  { href: "/couriers", label: "Kuryeler", icon: Bike },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [bellFlash, setBellFlash] = useState(false);

  const { data: orders = [] } = useListAdminOrders({
    query: {
      refetchInterval: 15000,
    },
  });

  useOrderNotification(orders, () => {
    setBellFlash(true);
    setTimeout(() => setBellFlash(false), 3000);
  });

  const pendingCount = orders.filter((o) => o.status === "pending").length;

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row w-full overflow-hidden selection:bg-primary/20">
      {/* Sidebar */}
      <aside className="w-full md:w-72 bg-sidebar border-r border-sidebar-border flex-shrink-0 flex flex-col z-20 shadow-xl md:shadow-none relative">
        <div className="p-6 md:p-8 flex items-center gap-3 border-b border-sidebar-border/50">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-orange-400 flex items-center justify-center shadow-lg shadow-primary/30">
            <Store className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-sidebar-foreground tracking-tight leading-none">ÇD Döner</h1>
            <p className="text-xs text-sidebar-foreground/60 mt-1 font-medium">Admin Paneli</p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 flex flex-col gap-2 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            const isPending = item.href === "/orders" && pendingCount > 0;
            return (
              <Link key={item.href} href={item.href}>
                <div className="relative group cursor-pointer">
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active"
                      className="absolute inset-0 bg-sidebar-accent rounded-xl"
                      initial={false}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                  <div className={`relative px-4 py-3.5 flex items-center gap-3 rounded-xl transition-colors z-10 ${
                    isActive ? "text-sidebar-accent-foreground font-semibold" : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                  }`}>
                    <item.icon className={`w-5 h-5 ${isActive ? "text-primary" : ""}`} />
                    <span className="flex-1">{item.label}</span>
                    {isPending && (
                      <AnimatePresence>
                        <motion.span
                          key={pendingCount}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-[10px] text-white font-bold shadow"
                        >
                          {pendingCount}
                        </motion.span>
                      </AnimatePresence>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-6 mt-auto">
          <div className="bg-sidebar-accent/50 p-4 rounded-2xl border border-sidebar-border">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm font-medium text-sidebar-foreground">Sistem Aktif</span>
            </div>
            <p className="text-xs text-sidebar-foreground/50 mt-2">v1.0.0 (Live)</p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-background">
        {/* Topbar */}
        <header className="h-16 md:h-20 border-b border-border/50 bg-background/80 backdrop-blur-xl flex flex-shrink-0 items-center justify-between px-6 lg:px-10 z-10 sticky top-0">
          <h2 className="text-lg md:text-xl font-bold text-foreground">
            {NAV_ITEMS.find(i => i.href === location)?.label || "ÇD Döner"}
          </h2>
          <div className="flex items-center gap-4">
            {/* Bell with badge */}
            <motion.button
              animate={bellFlash ? { rotate: [0, -15, 15, -10, 10, 0] } : {}}
              transition={{ duration: 0.5 }}
              className={`relative p-2.5 rounded-full transition-colors ${
                bellFlash
                  ? "bg-primary/15 text-primary"
                  : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <BellRing className={`w-5 h-5 ${bellFlash ? "text-primary" : ""}`} />
              {pendingCount > 0 && (
                <motion.span
                  key={pendingCount}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg shadow-primary/30"
                >
                  {pendingCount}
                </motion.span>
              )}
            </motion.button>

            <div className="w-9 h-9 rounded-full bg-secondary border border-border flex items-center justify-center font-bold text-sm text-foreground">
              AD
            </div>
          </div>
        </header>

        {/* New Order Banner */}
        <AnimatePresence>
          {bellFlash && (
            <motion.div
              initial={{ y: -60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -60, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="flex-shrink-0 bg-primary text-white px-6 lg:px-10 py-3 flex items-center gap-3 shadow-lg shadow-primary/20"
            >
              <motion.div
                animate={{ rotate: [0, -15, 15, -10, 10, 0] }}
                transition={{ duration: 0.5, repeat: 2 }}
              >
                <BellRing className="w-5 h-5" />
              </motion.div>
              <span className="font-semibold text-sm">Yeni sipariş geldi! Siparişler sayfasını kontrol edin.</span>
              <Link href="/orders" className="ml-auto text-white/80 hover:text-white text-xs font-bold underline underline-offset-2">
                Görüntüle →
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-auto">
          <div className="p-6 lg:p-10 max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
