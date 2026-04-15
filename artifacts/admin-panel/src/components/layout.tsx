import { Link, useLocation } from "wouter";
import {
  LayoutDashboard, ShoppingBag, PieChart, MenuSquare,
  BellRing, Bike, Users, LogOut, BarChart2, Menu, X, ChevronRight, Clock, Power, Tag, Share2, Calculator, UserCog, Zap, Settings, MessageSquare, UtensilsCrossed, Package, BookUser, Store, ChevronDown, CheckCircle2 as CheckCircle, Plus, MapPin, QrCode, Copy, Smartphone, Send, PanelLeftClose, PanelLeftOpen
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { motion, AnimatePresence } from "framer-motion";
import { useListAdminOrders, getListAdminOrdersQueryKey } from "@workspace/api-client-react";
import { useOrderNotification } from "@/hooks/use-order-notification";
import { useState, useEffect, useRef } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import type { AdminUser } from "@/App";
import { CampaignModal } from "@/components/campaign-modal";
import { useRestaurant } from "@/context/RestaurantContext";

const API = "/api";

type NavLeaf = { href: string; label: string; icon: LucideIcon };
type NavGroup = { label: string; icon: LucideIcon; children: NavLeaf[] };
type NavEntry = NavLeaf | NavGroup;

function isGroup(e: NavEntry): e is NavGroup {
  return "children" in e;
}

const NAV_ENTRIES: NavEntry[] = [
  { href: "/", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/orders", label: "Siparişler", icon: ShoppingBag },
  { href: "/salon", label: "Salon", icon: UtensilsCrossed },
  { href: "/paket", label: "Paket Sipariş", icon: Package },
  { href: "/address-book", label: "Adres Bilgileri", icon: BookUser },
  { href: "/menu", label: "Menü Yönetimi", icon: MenuSquare },
  { href: "/qr-menu", label: "QR Menü", icon: QrCode },
  {
    label: "Muhasebe",
    icon: PieChart,
    children: [
      { href: "/accounting", label: "Raporlar", icon: PieChart },
      { href: "/cost-table", label: "Maliyet Tablosu", icon: Calculator },
      { href: "/personnel", label: "Personel", icon: UserCog },
    ],
  },
  {
    label: "Kurye",
    icon: Bike,
    children: [
      { href: "/courier-map", label: "Kurye Haritası", icon: MapPin },
      { href: "/couriers", label: "Kurye Muhasebe", icon: Bike },
      { href: "/courier-stats", label: "Kurye İstatistikleri", icon: BarChart2 },
      { href: "/manual-task", label: "Manuel Paket Gönder", icon: Send },
      { href: "/messages", label: "Mesajlar", icon: MessageSquare },
    ],
  },
  { href: "/working-hours", label: "Çalışma Saatleri", icon: Clock },
  { href: "/social-media", label: "Sosyal Medya", icon: Share2 },
  { href: "/settings", label: "Ayarlar", icon: Settings },
  { href: "/restaurants", label: "Restoranlar", icon: Store },
];

function NavList({
  location,
  pendingCount,
  collapsed = false,
  onNavigate,
}: {
  location: string;
  pendingCount: number;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    NAV_ENTRIES.forEach(e => {
      if (isGroup(e)) {
        init[e.label] = e.children.some(c => c.href === location);
      }
    });
    return init;
  });

  const toggleGroup = (label: string) =>
    setOpenGroups(prev => ({ ...prev, [label]: !prev[label] }));

  if (collapsed) {
    return (
      <nav className="flex-1 px-2 py-2 flex flex-col gap-0.5 overflow-y-auto items-center">
        {NAV_ENTRIES.map((entry, idx) => {
          if (isGroup(entry)) {
            const anyChildActive = entry.children.some(c => c.href === location);
            const firstChild = entry.children[0];
            return (
              <Link key={`group-${idx}`} href={firstChild.href} onClick={onNavigate}>
                <div
                  title={entry.label}
                  className={`w-10 h-10 flex items-center justify-center rounded-xl cursor-pointer transition-colors ${
                    anyChildActive
                      ? "bg-sidebar-accent text-primary"
                      : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                  }`}
                >
                  <entry.icon className="w-5 h-5 flex-shrink-0" />
                </div>
              </Link>
            );
          }
          const isActive = location === entry.href;
          const isPending = entry.href === "/orders" && pendingCount > 0;
          return (
            <Link key={entry.href} href={entry.href} onClick={onNavigate}>
              <div
                title={entry.label}
                className={`relative w-10 h-10 flex items-center justify-center rounded-xl cursor-pointer transition-colors ${
                  isActive
                    ? "bg-sidebar-accent text-primary"
                    : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`}
              >
                <entry.icon className="w-5 h-5 flex-shrink-0" />
                {isPending && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary rounded-full flex items-center justify-center text-[9px] text-white font-bold shadow">
                    {pendingCount > 9 ? "9+" : pendingCount}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="flex-1 px-3 py-2 flex flex-col gap-0.5 overflow-y-auto">
      {NAV_ENTRIES.map((entry, idx) => {
        if (isGroup(entry)) {
          const anyChildActive = entry.children.some(c => c.href === location);
          const open = openGroups[entry.label] ?? anyChildActive;
          return (
            <div key={`group-${idx}`}>
              <button
                onClick={() => toggleGroup(entry.label)}
                className={`w-full px-3 py-2 flex items-center gap-2.5 rounded-xl transition-colors text-left ${
                  anyChildActive
                    ? "text-sidebar-accent-foreground font-semibold bg-sidebar-accent/60"
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`}
              >
                <entry.icon className={`w-4 h-4 flex-shrink-0 ${anyChildActive ? "text-primary" : ""}`} />
                <span className="flex-1 text-xs">{entry.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                />
              </button>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l-2 border-primary/20 pl-2">
                      {entry.children.map(child => {
                        const isActive = location === child.href;
                        return (
                          <Link key={child.href} href={child.href} onClick={onNavigate}>
                            <div className="relative group cursor-pointer">
                              {isActive && (
                                <motion.div
                                  layoutId="sidebar-active"
                                  className="absolute inset-0 bg-sidebar-accent rounded-xl"
                                  initial={false}
                                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                />
                              )}
                              <div
                                className={`relative px-3 py-2 flex items-center gap-2.5 rounded-xl transition-colors z-10 ${
                                  isActive
                                    ? "text-sidebar-accent-foreground font-semibold"
                                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                                }`}
                              >
                                <child.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-primary" : ""}`} />
                                <span className="flex-1 text-xs">{child.label}</span>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        }

        const isActive = location === entry.href;
        const isPending = entry.href === "/orders" && pendingCount > 0;
        return (
          <Link key={entry.href} href={entry.href} onClick={onNavigate}>
            <div className="relative group cursor-pointer">
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 bg-sidebar-accent rounded-xl"
                  initial={false}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <div
                className={`relative px-3 py-2 flex items-center gap-2.5 rounded-xl transition-colors z-10 ${
                  isActive
                    ? "text-sidebar-accent-foreground font-semibold"
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`}
              >
                <entry.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-primary" : ""}`} />
                <span className="flex-1 text-xs">{entry.label}</span>
                {isPending && (
                  <motion.span
                    key={pendingCount}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-[10px] text-white font-bold shadow"
                  >
                    {pendingCount}
                  </motion.span>
                )}
              </div>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}

export function Layout({ children, user, onLogout }: { children: React.ReactNode; user: AdminUser; onLogout: () => void }) {
  const [location] = useLocation();
  const [bellFlash, setBellFlash] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => localStorage.getItem("cd_sound_muted") === "1");
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("cd_sidebar_collapsed") === "1");
  const [brandName, setBrandName] = useState(() => localStorage.getItem("cd_app_name") || "ÇD-GO");
  const [brandLogo, setBrandLogo] = useState(() => localStorage.getItem("cd_logo_url") || "");
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const [closedUntil, setClosedUntil] = useState<Date | null>(null);
  const [schedulerOverride, setSchedulerOverride] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [showCloseMenu, setShowCloseMenu] = useState(false);
  const [showOpenMenu, setShowOpenMenu] = useState(false);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [qrModal, setQrModal] = useState<{ url: string; title: string; desc: string; emoji: string; showInstall?: boolean } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [busyUntil, setBusyUntilDate] = useState<Date | null>(null);
  const [togglingBusy, setTogglingBusy] = useState(false);
  const [showBusyMenu, setShowBusyMenu] = useState(false);
  const [busyRemainingSec, setBusyRemainingSec] = useState<number | null>(null);
  const closeMenuRef = useRef<HTMLDivElement>(null);
  const busyMenuRef = useRef<HTMLDivElement>(null);
  const [showRestaurantPicker, setShowRestaurantPicker] = useState(false);
  const restaurantPickerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const { restaurantId, restaurant, restaurants, setRestaurantId } = useRestaurant();

  const { data: orders = [] } = useListAdminOrders({
    query: { queryKey: getListAdminOrdersQueryKey(), refetchInterval: 5000 },
  });

  const notificationOrders = orders.filter((o: any) =>
    !(o.orderType === "counter" && (!o.phoneNumber || o.phoneNumber === "0000000000"))
  );
  useOrderNotification(notificationOrders, () => {
    setBellFlash(true);
    setTimeout(() => setBellFlash(false), 3000);
  }, soundMuted);

  const toggleSoundMuted = () => {
    const next = !soundMuted;
    setSoundMuted(next);
    localStorage.setItem("cd_sound_muted", next ? "1" : "0");
  };

  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    localStorage.setItem("cd_sidebar_collapsed", next ? "1" : "0");
  };

  const fetchStatus = () => {
    fetch(`${API}/restaurant-status?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => {
        setIsOpen(d.isOpen ?? true);
        setClosedUntil(d.closedUntil ? new Date(d.closedUntil) : null);
        setSchedulerOverride(d.schedulerOverride ?? false);
        setIsBusy(d.isBusy ?? false);
        setBusyUntilDate(d.busyUntil ? new Date(d.busyUntil) : null);
      })
      .catch(() => setIsOpen(true));
  };

  useEffect(() => { fetchStatus(); }, [restaurantId]);

  useEffect(() => {
    const onBrandChange = () => {
      setBrandName(localStorage.getItem("cd_app_name") || "ÇD-GO");
      setBrandLogo(localStorage.getItem("cd_logo_url") || "");
    };
    window.addEventListener("cd_brand_changed", onBrandChange);
    return () => window.removeEventListener("cd_brand_changed", onBrandChange);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isOpen && closedUntil) {
        const diff = Math.max(0, Math.ceil((closedUntil.getTime() - Date.now()) / 1000));
        setRemainingSec(diff);
        if (diff === 0) fetchStatus();
      } else {
        setRemainingSec(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, closedUntil]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (isBusy && busyUntil) {
        const diff = Math.max(0, Math.ceil((busyUntil.getTime() - Date.now()) / 1000));
        setBusyRemainingSec(diff);
        if (diff === 0) fetchStatus();
      } else {
        setBusyRemainingSec(null);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isBusy, busyUntil]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (closeMenuRef.current && !closeMenuRef.current.contains(e.target as Node)) {
        setShowCloseMenu(false);
        setShowOpenMenu(false);
      }
      if (busyMenuRef.current && !busyMenuRef.current.contains(e.target as Node)) {
        setShowBusyMenu(false);
      }
      if (restaurantPickerRef.current && !restaurantPickerRef.current.contains(e.target as Node)) {
        setShowRestaurantPicker(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const setBusy = async (minutes: number | null) => {
    setTogglingBusy(true);
    setShowBusyMenu(false);
    try {
      const res = await fetch(`${API}/restaurant-status/busy`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes, restaurantId }),
      });
      const data = await res.json();
      setIsBusy(data.isBusy ?? false);
      setBusyUntilDate(data.busyUntil ? new Date(data.busyUntil) : null);
    } catch {}
    setTogglingBusy(false);
  };

  const setStatus = async (open: boolean, until?: Date | null, override?: boolean) => {
    setTogglingStatus(true);
    setShowCloseMenu(false);
    setShowOpenMenu(false);
    try {
      const res = await fetch(`${API}/restaurant-status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isOpen: open,
          closedUntil: until ? until.toISOString() : null,
          schedulerOverride: override ?? false,
          restaurantId,
        }),
      });
      const data = await res.json();
      setIsOpen(data.isOpen);
      setClosedUntil(data.closedUntil ? new Date(data.closedUntil) : null);
      setSchedulerOverride(data.schedulerOverride ?? false);
    } catch {}
    setTogglingStatus(false);
  };

  const fmtRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}dk ${s < 10 ? "0" : ""}${s}s` : `${s}s`;
  };

  const CLOSE_OPTIONS = [
    { label: "10 dakika", minutes: 10 },
    { label: "20 dakika", minutes: 20 },
    { label: "30 dakika", minutes: 30 },
    { label: "1 saat", minutes: 60 },
    { label: "Kapalı (manuel)", minutes: null },
  ];

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const allNavLeafs = NAV_ENTRIES.flatMap(e => isGroup(e) ? e.children : [e]);
  const currentNavLabel = allNavLeafs.find((i) => i.href === location)?.label || "ÇD Döner GO";
  const initials = user.username.slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row w-full overflow-hidden selection:bg-primary/20">
      {/* ─── DESKTOP SIDEBAR ─── */}
      <aside
        className={`hidden md:flex bg-sidebar border-r border-sidebar-border flex-shrink-0 flex-col z-20 shadow-xl transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? "w-16" : "w-64"
        }`}
      >
        {/* Header */}
        <div className={`border-b border-sidebar-border/50 flex-shrink-0 ${sidebarCollapsed ? "p-2 flex flex-col items-center gap-2" : "p-5"}`}>
          {sidebarCollapsed ? (
            /* Collapsed: just logo + toggle */
            <>
              <img
                src={brandLogo || `${import.meta.env.BASE_URL}logo.png`}
                alt={brandName}
                className="w-9 h-9 object-contain"
                onError={e => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}logo.png`; }}
              />
              <button
                onClick={toggleSidebar}
                title="Menüyü Genişlet"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 transition-colors"
              >
                <PanelLeftOpen className="w-5 h-5" />
              </button>
            </>
          ) : (
            /* Expanded: full header */
            <>
              <div className="flex items-center gap-3 mb-3">
                <img
                  src={brandLogo || `${import.meta.env.BASE_URL}logo.png`}
                  alt={brandName}
                  className="w-9 h-9 object-contain flex-shrink-0"
                  onError={e => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}logo.png`; }}
                />
                <div className="flex-1 min-w-0">
                  <h1 className="text-lg font-bold text-sidebar-foreground tracking-tight leading-none">{brandName}</h1>
                  <p className="text-[11px] text-sidebar-foreground/60 mt-0.5 font-medium">Admin Paneli</p>
                </div>
                <button
                  onClick={toggleSidebar}
                  title="Menüyü Gizle"
                  className="w-8 h-8 flex items-center justify-center rounded-xl text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/50 transition-colors flex-shrink-0"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>
              {restaurants.length > 0 && (
                <div ref={restaurantPickerRef} className="relative">
                  {/* Süper admin (restaurantId=null): tüm restoranlar arasında geçiş yapabilir */}
                  {user.restaurantId == null ? (
                    <>
                      <button
                        onClick={() => setShowRestaurantPicker(v => !v)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-sidebar-accent/60 hover:bg-sidebar-accent text-sidebar-foreground transition-colors text-xs font-medium"
                      >
                        <Store className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                        <span className="flex-1 text-left truncate">{restaurant?.name ?? `Restoran #${restaurantId}`}</span>
                        <ChevronDown className={`w-3 h-3 text-sidebar-foreground/50 transition-transform ${showRestaurantPicker ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence>
                        {showRestaurantPicker && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.12 }}
                            className="absolute left-0 right-0 top-full mt-1 z-50 bg-card border border-border rounded-xl shadow-xl overflow-hidden"
                          >
                            {restaurants.map(r => (
                              <button
                                key={r.id}
                                onClick={() => { setRestaurantId(r.id); setShowRestaurantPicker(false); }}
                                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-left hover:bg-muted transition-colors ${r.id === restaurantId ? "bg-primary/10 text-primary font-semibold" : "text-foreground"}`}
                              >
                                <Store className={`w-3.5 h-3.5 flex-shrink-0 ${r.id === restaurantId ? "text-primary" : "text-muted-foreground"}`} />
                                <span className="truncate">{r.name}</span>
                                {r.id === restaurantId && <CheckCircle className="w-3.5 h-3.5 ml-auto flex-shrink-0 text-primary" />}
                              </button>
                            ))}
                            <Link href="/restaurants" onClick={() => setShowRestaurantPicker(false)}>
                              <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground hover:bg-muted border-t border-border/50 transition-colors">
                                <Plus className="w-3.5 h-3.5" />
                                Tüm Restoranları Yönet
                              </div>
                            </Link>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </>
                  ) : (
                    /* Restoran bazlı kullanıcı: sadece kendi restoranını görür, değiştiremez */
                    <div className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-sidebar-accent/60 text-sidebar-foreground text-xs font-medium">
                      <Store className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                      <span className="flex-1 truncate">{restaurant?.name ?? `Restoran #${restaurantId}`}</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <NavList location={location} pendingCount={pendingCount} collapsed={sidebarCollapsed} />

        {/* Footer */}
        <div className={`mt-auto border-t border-sidebar-border/50 flex-shrink-0 ${sidebarCollapsed ? "p-2 flex flex-col items-center gap-1" : "p-4 space-y-1.5"}`}>
          {sidebarCollapsed ? (
            <>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/siparis/`, title: "Müşteri Uygulaması", desc: "Müşteriler QR kodu okutarak sipariş verebilir", emoji: "🍔", showInstall: true })}
                title="Müşteri Uygulaması Linki"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-primary hover:bg-primary/10 transition-colors"
              >
                <Smartphone className="w-5 h-5" />
              </button>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/garson-panel/`, title: "Garson Paneli", desc: "Garsonlar bu link üzerinden masa siparişlerini yönetebilir", emoji: "🧑‍🍳" })}
                title="Garson Paneli Linki"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-amber-600 hover:bg-amber-500/10 transition-colors"
              >
                <UtensilsCrossed className="w-5 h-5" />
              </button>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/courier-panel/`, title: "Kurye Paneli", desc: "Kuryeler bu link üzerinden siparişleri takip edebilir", emoji: "🛵" })}
                title="Kurye Paneli Linki"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-blue-600 hover:bg-blue-500/10 transition-colors"
              >
                <Bike className="w-5 h-5" />
              </button>
              <button
                onClick={onLogout}
                title="Çıkış Yap"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-sidebar-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/siparis/`, title: "Müşteri Uygulaması", desc: "Müşteriler QR kodu okutarak sipariş verebilir", emoji: "🍔", showInstall: true })}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary transition-colors text-xs font-semibold"
              >
                <Smartphone className="w-4 h-4 flex-shrink-0" />
                Müşteri Uygulaması Linki
              </button>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/garson-panel/`, title: "Garson Paneli", desc: "Garsonlar bu link üzerinden masa siparişlerini yönetebilir", emoji: "🧑‍🍳" })}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 transition-colors text-xs font-semibold"
              >
                <UtensilsCrossed className="w-4 h-4 flex-shrink-0" />
                Garson Paneli Linki
              </button>
              <button
                onClick={() => setQrModal({ url: `${window.location.origin}/courier-panel/`, title: "Kurye Paneli", desc: "Kuryeler bu link üzerinden siparişleri takip edebilir", emoji: "🛵" })}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 transition-colors text-xs font-semibold"
              >
                <Bike className="w-4 h-4 flex-shrink-0" />
                Kurye Paneli Linki
              </button>
              <button
                onClick={onLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sidebar-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                Çıkış Yap
              </button>
            </>
          )}
        </div>
      </aside>

      {/* ─── MOBILE DRAWER OVERLAY ─── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              key="drawer"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-y-0 left-0 z-50 w-72 bg-sidebar border-r border-sidebar-border flex flex-col shadow-2xl md:hidden"
            >
              <div className="p-6 flex items-center justify-between border-b border-sidebar-border/50">
                <div className="flex items-center gap-3">
                  <img src={`${import.meta.env.BASE_URL}logo.png`} alt="ÇD Döner GO" className="w-10 h-10 object-contain flex-shrink-0" />
                  <div>
                    <h1 className="text-lg font-bold text-sidebar-foreground leading-none">ÇD-GO</h1>
                    <p className="text-xs text-sidebar-foreground/60 mt-0.5 font-medium">Admin Paneli</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-sidebar-accent/50 transition-colors"
                >
                  <X className="w-5 h-5 text-sidebar-foreground/60" />
                </button>
              </div>

              <NavList
                location={location}
                pendingCount={pendingCount}
                onNavigate={() => setMobileMenuOpen(false)}
              />

              <div className="p-4 border-t border-sidebar-border/50 space-y-1.5">
                <div className="px-4 py-3 bg-sidebar-accent/40 rounded-xl">
                  <p className="text-xs text-sidebar-foreground/60">Giriş yapıldı</p>
                  <p className="font-bold text-sm text-sidebar-foreground">{user.username}</p>
                </div>
                <button
                  onClick={() => { setMobileMenuOpen(false); setQrModal({ url: `${window.location.origin}/siparis/`, title: "Müşteri Uygulaması", desc: "Müşteriler QR kodu okutarak sipariş verebilir", emoji: "🍔", showInstall: true }); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary transition-colors text-xs font-semibold"
                >
                  <Smartphone className="w-4 h-4 flex-shrink-0" />
                  Müşteri Uygulaması Linki
                </button>
                <button
                  onClick={() => { setMobileMenuOpen(false); setQrModal({ url: `${window.location.origin}/garson-panel/`, title: "Garson Paneli", desc: "Garsonlar bu link üzerinden masa siparişlerini yönetebilir", emoji: "🧑‍🍳" }); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 transition-colors text-xs font-semibold"
                >
                  <UtensilsCrossed className="w-4 h-4 flex-shrink-0" />
                  Garson Paneli Linki
                </button>
                <button
                  onClick={() => { setMobileMenuOpen(false); setQrModal({ url: `${window.location.origin}/courier-panel/`, title: "Kurye Paneli", desc: "Kuryeler bu link üzerinden siparişleri takip edebilir", emoji: "🛵" }); }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 transition-colors text-xs font-semibold"
                >
                  <Bike className="w-4 h-4 flex-shrink-0" />
                  Kurye Paneli Linki
                </button>
                <button
                  onClick={() => { setMobileMenuOpen(false); onLogout(); }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-destructive hover:bg-destructive/10 transition-colors text-sm font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  Çıkış Yap
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ─── MAIN CONTENT ─── */}
      <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-background">
        {/* Topbar */}
        <header className="h-14 md:h-20 border-b border-border/50 bg-background/90 backdrop-blur-xl flex flex-shrink-0 items-center justify-between px-4 md:px-10 z-10 sticky top-0 gap-3">
          {/* Mobile: Hamburger + Page Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center hover:bg-secondary transition-colors flex-shrink-0"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="w-5 h-5 text-foreground" />
            </button>
            <h2 className="text-base md:text-xl font-bold text-foreground truncate">{currentNavLabel}</h2>
          </div>

          <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
            {/* Kampanya Başlat */}
            <button
              onClick={() => setCampaignModalOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full font-bold text-xs transition-all border-2 bg-violet-500/10 border-violet-500/30 text-violet-600 hover:bg-violet-500/20"
            >
              <Tag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kampanyalar</span>
            </button>

            {/* Yoğun Modu */}
            <div className="relative" ref={busyMenuRef}>
              {isBusy ? (
                <button
                  onClick={() => setBusy(null)}
                  disabled={togglingBusy}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full font-bold text-xs transition-all border-2 disabled:opacity-60 bg-orange-500/15 border-orange-500/40 text-orange-600 hover:bg-orange-500/25 animate-pulse"
                >
                  {togglingBusy ? (
                    <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {busyRemainingSec !== null ? fmtRemaining(busyRemainingSec) : "Yoğun"}
                  </span>
                </button>
              ) : (
                <button
                  onClick={() => setShowBusyMenu(v => !v)}
                  disabled={togglingBusy}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full font-bold text-xs transition-all border-2 disabled:opacity-60 bg-orange-50 border-orange-200 text-orange-500 hover:bg-orange-100 dark:bg-orange-950/20 dark:border-orange-800/40 dark:text-orange-400 dark:hover:bg-orange-900/30"
                >
                  {togglingBusy ? (
                    <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Zap className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Yoğuna Al</span>
                </button>
              )}

              <AnimatePresence>
                {showBusyMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-48 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
                  >
                    <div className="px-3 py-2 border-b border-border">
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Ne kadar yoğun?</p>
                    </div>
                    {[
                      { label: "15 dakika", minutes: 15 },
                      { label: "30 dakika", minutes: 30 },
                      { label: "45 dakika", minutes: 45 },
                      { label: "1 saat", minutes: 60 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => setBusy(opt.minutes)}
                        className="w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-secondary flex items-center gap-2 text-foreground"
                      >
                        <Clock className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                        {opt.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Restaurant Open/Close Toggle */}
            {isOpen !== null && (
              <div className="relative" ref={closeMenuRef}>
                {isOpen ? (
                  <button
                    onClick={() => { setShowCloseMenu(v => !v); setShowOpenMenu(false); }}
                    disabled={togglingStatus}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full font-bold text-xs transition-all border-2 disabled:opacity-60 ${
                      schedulerOverride
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-600 hover:bg-amber-500/20"
                        : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/20"
                    }`}
                  >
                    {togglingStatus ? (
                      <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Power className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {schedulerOverride ? "Manuel Açık" : "Açık"}
                    </span>
                  </button>
                ) : (
                  <button
                    onClick={() => { setShowOpenMenu(v => !v); setShowCloseMenu(false); }}
                    disabled={togglingStatus}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full font-bold text-xs transition-all border-2 disabled:opacity-60 bg-red-500/10 border-red-500/30 text-red-600 hover:bg-red-500/20"
                  >
                    {togglingStatus ? (
                      <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Power className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {remainingSec !== null ? fmtRemaining(remainingSec) : "Kapalı"}
                    </span>
                  </button>
                )}

                {/* Kapatma seçenekleri */}
                <AnimatePresence>
                  {showCloseMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-44 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
                    >
                      <div className="px-3 py-2 border-b border-border">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Ne kadar kapalı kalsın?</p>
                      </div>
                      {CLOSE_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          onClick={() => {
                            const until = opt.minutes
                              ? new Date(Date.now() + opt.minutes * 60 * 1000)
                              : null;
                            setStatus(false, until);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-secondary flex items-center gap-2 ${opt.minutes === null ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30" : "text-foreground"}`}
                        >
                          <Clock className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                          {opt.label}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Açma seçenekleri */}
                <AnimatePresence>
                  {showOpenMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute right-0 top-full mt-2 w-52 bg-card border border-border rounded-2xl shadow-xl z-50 overflow-hidden"
                    >
                      <div className="px-3 py-2 border-b border-border">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Nasıl açılsın?</p>
                      </div>
                      <button
                        onClick={() => setStatus(true, null, false)}
                        className="w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-secondary flex items-center gap-2 text-emerald-600"
                      >
                        <Power className="w-3.5 h-3.5 opacity-70 flex-shrink-0" />
                        <div>
                          <p>Normal Aç</p>
                          <p className="text-[11px] font-normal text-muted-foreground">Saatler dışında kapanır</p>
                        </div>
                      </button>
                      <button
                        onClick={() => setStatus(true, null, true)}
                        className="w-full text-left px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-amber-50 dark:hover:bg-amber-950/30 flex items-center gap-2 text-amber-600"
                      >
                        <Power className="w-3.5 h-3.5 opacity-70 flex-shrink-0" />
                        <div>
                          <p>Manuel Aç</p>
                          <p className="text-[11px] font-normal text-muted-foreground">Siz kapatana kadar açık kalır</p>
                        </div>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Bell */}
            <motion.button
              onClick={toggleSoundMuted}
              animate={bellFlash && !soundMuted ? { rotate: [0, -15, 15, -10, 10, 0] } : {}}
              transition={{ duration: 0.5 }}
              title={soundMuted ? "Sesi aç" : "Sesi kapat"}
              className={`relative p-2.5 rounded-full transition-colors ${
                soundMuted ? "text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30" :
                bellFlash ? "bg-primary/15 text-primary" : "hover:bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              <BellRing className={`w-5 h-5 ${bellFlash && !soundMuted ? "text-primary" : ""}`} />
              {soundMuted && (
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center shadow shadow-red-500/40">
                  <X className="w-2.5 h-2.5 text-white stroke-[3]" />
                </span>
              )}
              {!soundMuted && pendingCount > 0 && (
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

            {/* User avatar + dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu((p) => !p)}
                className="w-9 h-9 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center font-bold text-sm text-primary hover:bg-primary/20 transition-colors"
              >
                {initials}
              </button>
              {showUserMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                  <div className="absolute right-0 top-11 z-50 bg-card border border-border rounded-2xl shadow-xl w-52 overflow-hidden">
                    <div className="px-4 py-3 border-b border-border/50 bg-secondary/30">
                      <p className="text-xs text-muted-foreground">Giriş yapıldı</p>
                      <p className="font-bold text-sm text-foreground">{user.username}</p>
                    </div>
                    <Link href="/admin-users" onClick={() => setShowUserMenu(false)}>
                      <div className="flex items-center gap-2 px-4 py-3 text-sm text-foreground hover:bg-secondary/50 cursor-pointer transition-colors">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        Kullanıcıları Yönet
                      </div>
                    </Link>
                    <button
                      onClick={() => { setShowUserMenu(false); onLogout(); }}
                      className="w-full flex items-center gap-2 px-4 py-3 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      Çıkış Yap
                    </button>
                  </div>
                </>
              )}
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
              className="flex-shrink-0 bg-primary text-white px-4 md:px-10 py-3 flex items-center gap-3 shadow-lg shadow-primary/20"
            >
              <motion.div animate={{ rotate: [0, -15, 15, -10, 10, 0] }} transition={{ duration: 0.5, repeat: 2 }}>
                <BellRing className="w-5 h-5" />
              </motion.div>
              <span className="font-semibold text-sm flex-1">Yeni sipariş geldi!</span>
              <Link href="/orders" className="text-white/80 hover:text-white text-xs font-bold underline underline-offset-2">
                Görüntüle →
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-auto">
          <div className="p-4 md:p-10 max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>

      {/* Campaign Modal */}
      {campaignModalOpen && (
        <CampaignModal onClose={() => setCampaignModalOpen(false)} />
      )}

      {/* Uygulama Linki QR Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setQrModal(null)} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6 flex flex-col items-center gap-5">
            <button
              onClick={() => setQrModal(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <span className="text-2xl">{qrModal.emoji}</span>
              </div>
              <h2 className="text-lg font-bold text-foreground">{qrModal.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{qrModal.desc}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
              <QRCodeSVG value={qrModal.url} size={180} bgColor="#ffffff" fgColor="#1a1a1a" level="M" />
            </div>

            <div className="w-full bg-secondary/50 rounded-xl px-4 py-3 flex items-center gap-3 border border-border">
              <span className="flex-1 text-xs text-muted-foreground font-mono truncate">{qrModal.url}</span>
              <button
                onClick={() => navigator.clipboard.writeText(qrModal.url)}
                className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors"
                title="Kopyala"
              >
                <Copy className="w-4 h-4" />
              </button>
              <a
                href={qrModal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors"
                title="Aç"
              >
                <Share2 className="w-4 h-4" />
              </a>
            </div>

            {qrModal.showInstall && (
              <div className="w-full space-y-2">
                <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
                  <span className="text-lg leading-none mt-0.5">🤖</span>
                  <div className="text-xs text-blue-700 dark:text-blue-300">
                    <span className="font-bold block mb-0.5">Android — Ana Ekrana Ekle</span>
                    Chrome'da açın → Menü (⋮) → <strong>Ana ekrana ekle</strong>
                  </div>
                </div>
                <div className="flex items-start gap-3 bg-slate-50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3">
                  <span className="text-lg leading-none mt-0.5">🍎</span>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold block mb-0.5">iPhone — Ana Ekrana Ekle</span>
                    Safari'de açın → Paylaş (□↑) → <strong>Ana Ekrana Ekle</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
