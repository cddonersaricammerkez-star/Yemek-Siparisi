import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck, LogOut, Settings, Globe, ExternalLink,
  PanelLeftClose, PanelLeftOpen, LayoutDashboard,
  BarChart3, Archive, Activity, Database, FileSearch,
  ChevronDown, Loader2, Search, Trash2, AlertTriangle,
  RefreshCw, Store, CheckCircle2, X
} from "lucide-react";

const API = "/api";
const SUPER_HEADER = { "x-super-admin": "true" };
const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";

type Restaurant = { id: number; name: string; authorizedName?: string | null };

type FullBackup = {
  version: number;
  exportedAt: string;
  restaurantId: number;
  restaurantName: string;
  counts: Record<string, number>;
  data: {
    restaurant?: any;
    menuCategories?: any[];
    menuItems?: any[];
    menuOptions?: any[];
    couriers?: any[];
    personnel?: any[];
    workingHours?: any[];
    socialLinks?: any[];
    campaigns?: any[];
    kasaEntries?: any[];
    addressBook?: any[];
    cashCollections?: any[];
    appConfigs?: any[];
    commissionRates?: any[];
    orders?: any[];
    orderMessages?: any[];
    ratings?: any[];
    courierRatings?: any[];
    courierTransfers?: any[];
    courierNotifications?: any[];
    courierNotificationReads?: any[];
  };
};

const STATUS_TR: Record<string, string> = {
  pending: "Bekliyor",
  preparing: "Hazırlanıyor",
  "on-the-way": "Yolda",
  delivered: "Teslim",
  rejected: "Reddedildi",
  salon_open: "Masa Açık",
};

const STATUS_COLOR: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  preparing: "bg-blue-100 text-blue-800",
  "on-the-way": "bg-purple-100 text-purple-800",
  delivered: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  salon_open: "bg-orange-100 text-orange-800",
};

type Tab = "ozet" | "siparisler" | "menu" | "personel" | "kasa";
const TABS: { id: Tab; label: string }[] = [
  { id: "ozet", label: "Özet" },
  { id: "siparisler", label: "Siparişler" },
  { id: "menu", label: "Menü" },
  { id: "personel", label: "Personel & Kuryeler" },
  { id: "kasa", label: "Kasa & Diğer" },
];

const COUNT_LABELS: Record<string, string> = {
  menuCategories: "Kategori", menuItems: "Menü Öğesi", menuOptions: "Seçenek",
  couriers: "Kurye", personnel: "Personel", workingHours: "Çalışma Saati",
  socialLinks: "Sosyal Link", campaigns: "Kampanya", kasaEntries: "Kasa Kaydı",
  addressBook: "Adres", cashCollections: "Tahsilat", appConfigs: "Uygulama Ayarı",
  commissionRates: "Komisyon", orders: "Sipariş", orderMessages: "Mesaj",
  ratings: "Değerlendirme", courierRatings: "Kurye Değ.", courierTransfers: "Transfer",
  courierNotifications: "Bildirim", courierNotificationReads: "Bildm. Okunma",
};

export default function DataViewerPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<FullBackup | null>(null);

  const [activeTab, setActiveTab] = useState<Tab>("ozet");
  const [search, setSearch] = useState<Record<Tab, string>>({
    ozet: "", siparisler: "", menu: "", personel: "", kasa: "",
  });

  // Delete orders
  const [deleting, setDeleting] = useState(false);
  const [deleteFrom, setDeleteFrom] = useState("");
  const [deleteTo, setDeleteTo] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);

  const toggleSidebar = () =>
    setCollapsed(prev => { localStorage.setItem(SIDEBAR_KEY, prev ? "0" : "1"); return !prev; });

  const fetchRestaurants = useCallback(async () => {
    try {
      const res = await fetch(`${API}/orders/super-report?period=today`, { headers: SUPER_HEADER });
      if (res.ok) {
        const d = await res.json();
        setRestaurants(d.restaurants ?? []);
        if (d.restaurants?.length > 0 && !selectedId) setSelectedId(String(d.restaurants[0].id));
      }
    } catch (_) {}
  }, [selectedId]);

  // load restaurants on mount
  useState(() => { fetchRestaurants(); });

  const selectedRestaurant = restaurants.find(r => String(r.id) === selectedId);

  async function fetchData() {
    if (!selectedId) return;
    setLoading(true);
    setData(null);
    setActiveTab("ozet");
    try {
      const res = await fetch(`${API}/backup/full/${selectedId}`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error(await res.text());
      const json: FullBackup = await res.json();
      setData(json);
      toast({ title: "Veri yüklendi", description: `${json.restaurantName} — ${Object.values(json.counts).reduce((a, b) => a + b, 0)} kayıt` });
    } catch (err) {
      toast({ title: "Veri yüklenemedi", description: String(err), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteOrders() {
    if (!selectedId) return;
    setDeleting(true);
    setShowConfirm(false);
    setConfirmText("");
    try {
      let url = `${API}/backup/restaurant-orders/${selectedId}`;
      const params = new URLSearchParams();
      if (deleteFrom) params.set("dateFrom", deleteFrom);
      if (deleteTo) params.set("dateTo", deleteTo);
      if (params.toString()) url += "?" + params.toString();
      const res = await fetch(url, { method: "DELETE", headers: SUPER_HEADER });
      const resp = await res.json();
      if (!res.ok) throw new Error(resp.error ?? "Hata");
      toast({ title: "Siparişler silindi", description: `${resp.deleted.orders} sipariş kalıcı olarak silindi.` });
      fetchData(); // reload
    } catch (err) {
      toast({ title: "Silme hatası", description: String(err), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  function setTabSearch(tab: Tab, v: string) {
    setSearch(prev => ({ ...prev, [tab]: v }));
  }

  const navItems = [
    { path: "/", icon: LayoutDashboard, label: "Restoranlar" },
    { path: "/live", icon: Activity, label: "Canlı İzleme" },
    { path: "/reports", icon: BarChart3, label: "Raporlar" },
    { path: "/data-viewer", icon: FileSearch, label: "Veri İnceleme" },
    { path: "/backup", icon: Archive, label: "Yedek / Arşiv" },
    { path: "/settings", icon: Settings, label: "Ayarlar" },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      {/* ── Sidebar ──────────────────────────────────────── */}
      <aside className={`${collapsed ? "w-14" : "w-60"} flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}
        style={{ background: "#1a1a2e" }}>
        <div className="flex items-center justify-between px-3 py-4 border-b border-white/10">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-orange-400" />
              <span className="font-bold text-white text-sm">Süper Admin</span>
            </div>
          )}
          <button onClick={toggleSidebar} className="text-white/60 hover:text-white transition-colors ml-auto">
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
        <nav className="flex-1 py-4 space-y-1 px-2">
          {navItems.map(({ path, icon: Icon, label }) => {
            const active = location.pathname.replace(/^\/administrator-panel/, "") === path;
            return (
              <button key={path} onClick={() => navigate(path)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${active ? "bg-orange-500 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
                <Icon size={18} />
                {!collapsed && <span>{label}</span>}
              </button>
            );
          })}
        </nav>
        <div className="p-2 border-t border-white/10 space-y-1">
          <a href={`${window.location.origin}/siparis/`} target="_blank" rel="noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors">
            <Globe size={18} />{!collapsed && <span>Sipariş Sitesi</span>}
          </a>
          <a href={`https://${PROD}/admin-panel`} target="_blank" rel="noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors">
            <ExternalLink size={18} />{!collapsed && <span>Admin Panel</span>}
          </a>
          <button onClick={() => { logout(); navigate("/login"); }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-colors">
            <LogOut size={18} />{!collapsed && <span>Çıkış</span>}
          </button>
        </div>
      </aside>

      {/* ── Main ─────────────────────────────────────────── */}
      <main className={`flex-1 ${collapsed ? "ml-14" : "ml-60"} transition-all duration-300 min-h-screen`}>
        <div className="p-6 space-y-5 max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-3">
            <FileSearch size={24} className="text-orange-500" />
            <h1 className="text-2xl font-bold">Veri İnceleme</h1>
          </div>

          {/* Restoran seçimi + Getir */}
          <div className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                  <Store size={12} /> Restoran
                </label>
                <div className="relative">
                  <select value={selectedId} onChange={e => { setSelectedId(e.target.value); setData(null); }}
                    className="appearance-none border rounded-lg px-3 py-2 text-sm bg-background pr-8 min-w-[200px]">
                    <option value="">— Restoran Seçin —</option>
                    {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                </div>
              </div>
              <button onClick={fetchData} disabled={!selectedId || loading}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors h-[38px]">
                {loading ? <Loader2 size={15} className="animate-spin" /> : <Database size={15} />}
                {loading ? "Yükleniyor…" : "Veriyi Getir"}
              </button>
              {data && (
                <button onClick={fetchData} disabled={loading} title="Yenile"
                  className="flex items-center gap-2 px-3 py-2 border rounded-lg text-sm hover:bg-accent transition-colors h-[38px]">
                  <RefreshCw size={14} />
                </button>
              )}
              {data && (
                <div className="ml-auto text-xs text-muted-foreground">
                  Son güncelleme: {new Date(data.exportedAt).toLocaleString("tr-TR")}
                </div>
              )}
            </div>
          </div>

          {/* ── Veri yokken boş durum ── */}
          {!data && !loading && (
            <div className="rounded-xl border bg-card p-12 text-center text-muted-foreground">
              <FileSearch size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">Restoran seçip <strong>Veriyi Getir</strong> butonuna tıklayın.</p>
            </div>
          )}

          {/* ── Veri yüklendi ── */}
          {data && (
            <>
              {/* Tab bar */}
              <div className="flex gap-1 border-b">
                {TABS.map(t => (
                  <button key={t.id} onClick={() => setActiveTab(t.id)}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
                      activeTab === t.id
                        ? "bg-orange-500 text-white"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    }`}>
                    {t.label}
                    {t.id !== "ozet" && (
                      <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${activeTab === t.id ? "bg-white/20" : "bg-muted"}`}>
                        {t.id === "siparisler" ? (data.data.orders?.length ?? 0)
                          : t.id === "menu" ? (data.data.menuItems?.length ?? 0)
                          : t.id === "personel" ? ((data.data.personnel?.length ?? 0) + (data.data.couriers?.length ?? 0))
                          : (data.data.kasaEntries?.length ?? 0)}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* ── ÖZET tab ── */}
              {activeTab === "ozet" && (
                <div className="space-y-4">
                  <div className="rounded-xl border bg-card p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={15} className="text-green-500" />
                      <span className="font-semibold text-sm">{data.restaurantName}</span>
                      <span className="text-xs text-muted-foreground">Restoran ID: {data.restaurantId}</span>
                    </div>
                    {data.data.restaurant && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-muted-foreground">
                        {data.data.restaurant.phone && <span>📞 {data.data.restaurant.phone}</span>}
                        {data.data.restaurant.address && <span>📍 {data.data.restaurant.address}</span>}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {Object.entries(data.counts)
                      .filter(([, v]) => v > 0)
                      .sort(([, a], [, b]) => b - a)
                      .map(([key, val]) => (
                        <div key={key} className="rounded-xl border bg-card p-3 text-center">
                          <div className="text-2xl font-bold text-orange-500">{val}</div>
                          <div className="text-xs text-muted-foreground mt-0.5">{COUNT_LABELS[key] ?? key}</div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* ── SİPARİŞLER tab ── */}
              {activeTab === "siparisler" && (
                <div className="space-y-4">
                  <SearchInput value={search.siparisler} onChange={v => setTabSearch("siparisler", v)} placeholder="Telefon, durum, sipariş türü ara…" />
                  <div className="rounded-xl border bg-card overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-xs text-muted-foreground">
                          <tr>
                            <Th>ID</Th><Th>Günlük No</Th><Th>Tarih</Th>
                            <Th>Telefon</Th><Th>Tür</Th><Th>Tutar</Th><Th>Durum</Th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {filterRows(data.data.orders ?? [], search.siparisler, ["phone_number","status","order_type"])
                            .slice(0, 500)
                            .map((o: any) => (
                              <tr key={o.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{o.id}</span></Td>
                                <Td>{o.daily_number ?? "—"}</Td>
                                <Td><span className="text-xs">{fmtDate(o.created_at)}</span></Td>
                                <Td>{o.phone_number}</Td>
                                <Td>{o.order_type === "delivery" ? "Teslimat" : o.order_type === "pickup" ? "Gel Al" : "Salon"}</Td>
                                <Td><span className="font-semibold">₺{Number(o.total_price).toFixed(2)}</span></Td>
                                <Td>
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[o.status] ?? "bg-gray-100 text-gray-700"}`}>
                                    {STATUS_TR[o.status] ?? o.status}
                                  </span>
                                </Td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-2 text-xs text-muted-foreground border-t">
                      {filterRows(data.data.orders ?? [], search.siparisler, ["phone_number","status","order_type"]).length} kayıt
                      {(data.data.orders?.length ?? 0) > 500 && " (ilk 500 gösteriliyor)"}
                    </div>
                  </div>

                  {/* Sipariş Sil */}
                  <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-4 space-y-3">
                    <h3 className="font-semibold text-sm flex items-center gap-2 text-red-600 dark:text-red-400">
                      <Trash2 size={14} /> Sipariş Verilerini Sil
                    </h3>
                    <div className="grid grid-cols-2 gap-3 max-w-sm">
                      <div>
                        <input type="date" value={deleteFrom} onChange={e => setDeleteFrom(e.target.value)}
                          className="w-full border rounded-lg px-3 py-1.5 text-sm bg-background" />
                        <p className="text-xs text-muted-foreground mt-1">Başlangıç (boş = tümü)</p>
                      </div>
                      <div>
                        <input type="date" value={deleteTo} onChange={e => setDeleteTo(e.target.value)}
                          className="w-full border rounded-lg px-3 py-1.5 text-sm bg-background" />
                        <p className="text-xs text-muted-foreground mt-1">Bitiş (dahil)</p>
                      </div>
                    </div>
                    {!showConfirm ? (
                      <button onClick={() => setShowConfirm(true)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors">
                        <Trash2 size={13} /> Seçili Dönemi Sil…
                      </button>
                    ) : (
                      <div className="space-y-2 bg-white dark:bg-background rounded-lg p-3 border border-red-300">
                        <div className="flex items-start gap-2 text-sm text-red-600">
                          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                          <span><strong>{data.restaurantName}</strong> — {deleteFrom || deleteTo ? `${deleteFrom || "başlangıç"} – ${deleteTo || "bitiş"}` : "tüm"} siparişler silinecek!</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Onaylamak için <strong>SİL</strong> yazın:</p>
                        <div className="flex items-center gap-2">
                          <input value={confirmText} onChange={e => setConfirmText(e.target.value)}
                            placeholder="SİL" className="border rounded-lg px-2 py-1 text-sm w-24 font-mono" />
                          <button onClick={handleDeleteOrders} disabled={confirmText !== "SİL" || deleting}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                            {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                            {deleting ? "Siliniyor…" : "Onayla"}
                          </button>
                          <button onClick={() => { setShowConfirm(false); setConfirmText(""); }}
                            className="p-1.5 border rounded-lg hover:bg-accent transition-colors">
                            <X size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── MENÜ tab ── */}
              {activeTab === "menu" && (
                <div className="space-y-4">
                  <SearchInput value={search.menu} onChange={v => setTabSearch("menu", v)} placeholder="Kategori veya ürün adı ara…" />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Kategoriler */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">KATEGORİLER ({data.data.menuCategories?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>İsim</Th><Th>Sıra</Th><Th>Aktif</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.menuCategories ?? [], search.menu, ["name"]).map((c: any) => (
                              <tr key={c.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{c.id}</span></Td>
                                <Td><span className="font-medium">{c.name}</span></Td>
                                <Td>{c.display_order ?? c.sort_order ?? "—"}</Td>
                                <Td><ActiveBadge v={c.is_active ?? c.active} /></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Ürünler */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">ÜRÜNLER ({data.data.menuItems?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>İsim</Th><Th>Fiyat</Th><Th>Aktif</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.menuItems ?? [], search.menu, ["name","description"]).slice(0, 200).map((item: any) => (
                              <tr key={item.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{item.id}</span></Td>
                                <Td><span className="font-medium">{item.name}</span></Td>
                                <Td>₺{Number(item.price).toFixed(2)}</Td>
                                <Td><ActiveBadge v={item.is_active ?? item.active} /></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── PERSONEL & KURYELER tab ── */}
              {activeTab === "personel" && (
                <div className="space-y-4">
                  <SearchInput value={search.personel} onChange={v => setTabSearch("personel", v)} placeholder="İsim veya kullanıcı adı ara…" />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Personel */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">PERSONEL ({data.data.personnel?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>Ad Soyad</Th><Th>Kullanıcı Adı</Th><Th>Rol</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.personnel ?? [], search.personel, ["full_name","username","role"]).map((p: any) => (
                              <tr key={p.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{p.id}</span></Td>
                                <Td>{p.full_name ?? p.name ?? "—"}</Td>
                                <Td><span className="font-mono text-xs">{p.username}</span></Td>
                                <Td><span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{p.role}</span></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Kuryeler */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">KURYELER ({data.data.couriers?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>Ad</Th><Th>Telefon</Th><Th>Aktif</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.couriers ?? [], search.personel, ["name","phone"]).map((c: any) => (
                              <tr key={c.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{c.id}</span></Td>
                                <Td>{c.name}</Td>
                                <Td>{c.phone ?? "—"}</Td>
                                <Td><ActiveBadge v={c.is_active ?? c.active} /></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ── KASA & DİĞER tab ── */}
              {activeTab === "kasa" && (
                <div className="space-y-4">
                  <SearchInput value={search.kasa} onChange={v => setTabSearch("kasa", v)} placeholder="Tür, açıklama ara…" />
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Kasa */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">KASA KAYITLARI ({data.data.kasaEntries?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>Tarih</Th><Th>Tutar</Th><Th>Tür</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.kasaEntries ?? [], search.kasa, ["type","description","note"]).slice(0, 200).map((k: any) => (
                              <tr key={k.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{k.id}</span></Td>
                                <Td><span className="text-xs">{fmtDate(k.created_at ?? k.date)}</span></Td>
                                <Td className={Number(k.amount) < 0 ? "text-red-600" : "text-green-600"}>
                                  ₺{Number(k.amount).toFixed(2)}
                                </Td>
                                <Td><span className="text-xs">{k.type ?? k.entry_type ?? "—"}</span></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Kampanyalar */}
                    <div className="rounded-xl border bg-card overflow-hidden">
                      <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">KAMPANYALAR ({data.data.campaigns?.length ?? 0})</div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="text-xs text-muted-foreground bg-muted/30">
                            <tr><Th>ID</Th><Th>Başlık</Th><Th>Tür</Th><Th>Aktif</Th></tr>
                          </thead>
                          <tbody className="divide-y">
                            {filterRows(data.data.campaigns ?? [], search.kasa, ["title","type"]).map((c: any) => (
                              <tr key={c.id} className="hover:bg-muted/30">
                                <Td><span className="font-mono text-xs">{c.id}</span></Td>
                                <Td>{c.title ?? c.name ?? "—"}</Td>
                                <Td><span className="text-xs">{c.type ?? "—"}</span></Td>
                                <Td><ActiveBadge v={c.is_active ?? c.active} /></Td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                  {/* Adres Defteri */}
                  <div className="rounded-xl border bg-card overflow-hidden">
                    <div className="px-4 py-2.5 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">MÜŞTERİ ADRES DEFTERİ ({data.data.addressBook?.length ?? 0})</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="text-xs text-muted-foreground bg-muted/30">
                          <tr><Th>ID</Th><Th>Telefon</Th><Th>Adres</Th><Th>Etiket</Th></tr>
                        </thead>
                        <tbody className="divide-y">
                          {filterRows(data.data.addressBook ?? [], search.kasa, ["phone_number","address","label"]).slice(0, 100).map((a: any) => (
                            <tr key={a.id} className="hover:bg-muted/30">
                              <Td><span className="font-mono text-xs">{a.id}</span></Td>
                              <Td>{a.phone_number}</Td>
                              <Td><span className="text-xs max-w-xs truncate block">{a.address}</span></Td>
                              <Td>{a.label ?? "—"}</Td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

// ── Küçük yardımcı bileşenler ─────────────────────────────────────────────────

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left px-3 py-2 font-medium whitespace-nowrap">{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2 whitespace-nowrap ${className}`}>{children}</td>;
}
function ActiveBadge({ v }: { v: any }) {
  const yes = v === true || v === 1 || v === "true";
  return <span className={`text-xs px-1.5 py-0.5 rounded-full ${yes ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>{yes ? "Aktif" : "Pasif"}</span>;
}
function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative max-w-sm">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full border rounded-lg pl-9 pr-3 py-2 text-sm bg-background"
      />
      {value && (
        <button onClick={() => onChange("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
          <X size={13} />
        </button>
      )}
    </div>
  );
}

function filterRows(rows: any[], search: string, fields: string[]): any[] {
  if (!search.trim()) return rows;
  const q = search.toLowerCase();
  return rows.filter(r => fields.some(f => String(r[f] ?? "").toLowerCase().includes(q)));
}

function fmtDate(iso: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch { return iso; }
}

