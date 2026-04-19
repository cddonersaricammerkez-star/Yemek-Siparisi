import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  ShieldCheck, LogOut, Settings, Globe, ExternalLink,
  PanelLeftClose, PanelLeftOpen, LayoutDashboard,
  BarChart3, Download, Trash2, Upload, RefreshCw,
  Loader2, AlertTriangle, CheckCircle2, Archive,
  Store, ChevronDown, Activity, FileSearch, Database
} from "lucide-react";

const API = "/api";
const SUPER_HEADER = { "x-super-admin": "true" };
const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";

type Restaurant = { id: number; name: string; authorizedName?: string | null };

type BackupMeta = {
  version: number;
  exportedAt: string;
  restaurantId: number;
  restaurantName: string;
  dateFrom?: string | null;
  dateTo?: string | null;
  counts: Record<string, number>;
};

const COUNT_LABELS: Record<string, string> = {
  restaurant: "Restoran",
  menuItems: "Menü Öğesi",
  menuCategories: "Kategori",
  menuOptions: "Seçenek",
  couriers: "Kurye",
  personnel: "Personel",
  workingHours: "Çalışma Saati",
  socialLinks: "Sosyal Link",
  campaigns: "Kampanya",
  kasaEntries: "Kasa Kaydı",
  addressBook: "Adres Defteri",
  cashCollections: "Tahsilat",
  appConfigs: "Uygulama Ayarı",
  commissionRates: "Komisyon",
  orders: "Sipariş",
  orderMessages: "Mesaj",
  ratings: "Değerlendirme",
  courierRatings: "Kurye Değ.",
  courierTransfers: "Transfer",
  courierNotifications: "Bildirim",
  courierNotificationReads: "Bildm. Okunma",
};

export default function BackupPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");

  // date filters only for delete
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const [previewMeta, setPreviewMeta] = useState<BackupMeta | null>(null);
  const [restoreFile, setRestoreFile] = useState<File | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => { fetchRestaurants(); }, []);

  const selectedRestaurant = restaurants.find(r => String(r.id) === selectedId);
  const restaurantLabel = selectedRestaurant ? selectedRestaurant.name : "—";

  // ── Tam Yedek Al (version 2) ─────────────────────────────────────────────
  async function handleExport() {
    if (!selectedId) return;
    setExporting(true);
    try {
      const res = await fetch(`${API}/backup/full/${selectedId}`, { headers: SUPER_HEADER });
      if (!res.ok) throw new Error(await res.text());

      const blob = await res.blob();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      const cd = res.headers.get("content-disposition") ?? "";
      const match = cd.match(/filename="([^"]+)"/);
      link.download = match ? match[1] : `cd-yedek-${selectedId}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      toast({ title: "Yedek alındı", description: `${restaurantLabel} — tüm veriler indirildi.` });
    } catch (err) {
      toast({ title: "Dışa aktarma hatası", description: String(err), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  }

  // ── Verileri Sil ─────────────────────────────────────────────────────────
  async function handleDelete() {
    if (!selectedId) return;
    setDeleting(true);
    setConfirmDelete(false);
    setConfirmText("");
    try {
      let url = `${API}/backup/restaurant-orders/${selectedId}`;
      const params = new URLSearchParams();
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (params.toString()) url += "?" + params.toString();

      const res = await fetch(url, { method: "DELETE", headers: SUPER_HEADER });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Hata");
      const d = data.deleted;
      toast({
        title: "Silme tamamlandı",
        description: `${d.orders} sipariş, ${d.orderMessages} mesaj, ${d.ratings} değerlendirme, ${d.courierTransfers} transfer silindi.`,
      });
    } catch (err) {
      toast({ title: "Silme hatası", description: String(err), variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  }

  // ── Dosya Seç (Geri Yükleme Önizlemesi) ─────────────────────────────────
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setRestoreFile(f);
    setPreviewMeta(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if ((parsed.version === 1 || parsed.version === 2) && parsed.counts) {
          setPreviewMeta(parsed as BackupMeta);
        } else {
          toast({ title: "Geçersiz dosya", description: "Bu bir yedek dosyası değil.", variant: "destructive" });
        }
      } catch {
        toast({ title: "Dosya okunamadı", variant: "destructive" });
      }
    };
    reader.readAsText(f);
  }

  // ── Geri Yükle ───────────────────────────────────────────────────────────
  async function handleRestore() {
    if (!restoreFile || !previewMeta) return;
    setRestoring(true);
    try {
      const text = await restoreFile.text();
      const payload = JSON.parse(text);

      // version 2 → full restore, version 1 → orders-only restore
      const endpoint = payload.version === 2
        ? `${API}/backup/full/restore`
        : `${API}/backup/restore`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { ...SUPER_HEADER, "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Hata");

      const totals = Object.values(data.restored ?? {}).reduce(
        (sum: number, v) => sum + (typeof v === "number" ? v : 0), 0
      );
      toast({
        title: "Geri yükleme tamamlandı",
        description: `${totals} kayıt başarıyla geri yüklendi.`,
      });
      setRestoreFile(null);
      setPreviewMeta(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      toast({ title: "Geri yükleme hatası", description: String(err), variant: "destructive" });
    } finally {
      setRestoring(false);
    }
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
      <aside className={`${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}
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
            const active = location.pathname.replace(/^\/administrator-panel/, "") === path || (path === "/" && (location.pathname === "/" || location.pathname === "/administrator-panel"));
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
      <main className={`flex-1 ${collapsed ? "ml-14" : "ml-60"} transition-all duration-300`}>
        <div className="p-6 max-w-3xl mx-auto space-y-6">
          <div className="flex items-center gap-3">
            <Archive size={24} className="text-orange-500" />
            <h1 className="text-2xl font-bold">Yedek / Arşiv</h1>
          </div>

          {/* ── Restoran Seçimi ───────────────────────────── */}
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Store size={16} className="text-orange-500" />
              Restoran Seçimi
            </h2>
            <div className="relative max-w-xs">
              <select value={selectedId} onChange={e => setSelectedId(e.target.value)}
                className="w-full appearance-none border rounded-lg px-3 py-2 text-sm bg-background pr-8">
                <option value="">— Restoran Seçin —</option>
                {restaurants.map(r => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
            {selectedRestaurant?.authorizedName && (
              <p className="text-xs text-muted-foreground">
                Yetkili: <span className="font-medium text-orange-500">{selectedRestaurant.authorizedName}</span>
              </p>
            )}
          </div>

          {/* ── Tam Yedek Al ─────────────────────────────── */}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Database size={16} className="text-blue-500" />
              Tam Yedek Al
            </h2>
            <p className="text-sm text-muted-foreground">
              Seçili restorana ait <strong>tüm verileri</strong> tek bir JSON dosyasında indirir: menü, kategoriler, seçenekler, personel, kuryeler, siparişler, mesajlar, değerlendirmeler, kasa kayıtları, kampanyalar, uygulama ayarları ve daha fazlası.
            </p>
            <button
              onClick={handleExport}
              disabled={!selectedId || exporting}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {exporting ? "Hazırlanıyor…" : "Tam Yedek İndir (JSON)"}
            </button>
          </div>

          {/* ── Geri Yükle ───────────────────────────────── */}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Upload size={16} className="text-green-600" />
              Yedekten Geri Yükle
            </h2>
            <p className="text-sm text-muted-foreground">
              Daha önce alınan JSON yedek dosyasını seçin. Mevcut kayıtlara dokunulmaz; yalnızca eksik veriler eklenir (ON CONFLICT DO NOTHING).
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelect}
              className="block w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-orange-100 file:text-orange-700 hover:file:bg-orange-200 cursor-pointer"
            />

            {previewMeta && (
              <div className="rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 p-4 space-y-3">
                <div className="flex items-center gap-2 text-green-700 dark:text-green-400 text-sm font-medium">
                  <CheckCircle2 size={15} />
                  Dosya doğrulandı
                </div>
                <div className="text-sm space-y-1">
                  <div><span className="text-muted-foreground">Restoran:</span> <strong>{previewMeta.restaurantName}</strong></div>
                  <div><span className="text-muted-foreground">Dışa aktarılma:</span> {new Date(previewMeta.exportedAt).toLocaleString("tr-TR")}</div>
                  <div><span className="text-muted-foreground">Format:</span> <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">v{previewMeta.version}</span>{previewMeta.version === 1 && <span className="ml-2 text-amber-600 text-xs">Eski format — yalnızca siparişler</span>}</div>
                  {previewMeta.dateFrom && <div><span className="text-muted-foreground">Dönem:</span> {previewMeta.dateFrom} – {previewMeta.dateTo}</div>}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(previewMeta.counts)
                    .filter(([, v]) => (v as number) > 0)
                    .map(([key, val]) => (
                      <div key={key} className="bg-white dark:bg-background rounded-lg p-2 text-center border">
                        <div className="text-lg font-bold text-orange-500">{val as number}</div>
                        <div className="text-xs text-muted-foreground">{COUNT_LABELS[key] ?? key}</div>
                      </div>
                    ))}
                </div>
                <button
                  onClick={handleRestore}
                  disabled={restoring}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                  {restoring ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  {restoring ? "Geri yükleniyor…" : "Geri Yükle"}
                </button>
              </div>
            )}
          </div>

          {/* ── Sipariş Verilerini Sil ────────────────────── */}
          <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900 p-5 space-y-3">
            <h2 className="font-semibold text-base flex items-center gap-2 text-red-600 dark:text-red-400">
              <Trash2 size={16} />
              Sipariş Verilerini Sil
            </h2>
            <p className="text-sm text-muted-foreground">
              Seçili restorana ait sipariş verilerini <strong>kalıcı olarak siler</strong>. Önce tam yedek almanız tavsiye edilir. Menü, personel ve ayarlar etkilenmez.
            </p>

            {/* Tarih filtresi sadece bu bölümde */}
            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <div>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-background" />
                <p className="text-xs text-muted-foreground mt-1 ml-1">Başlangıç (boş = tümü)</p>
              </div>
              <div>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm bg-background" />
                <p className="text-xs text-muted-foreground mt-1 ml-1">Bitiş (dahil)</p>
              </div>
            </div>

            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                disabled={!selectedId}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                <Trash2 size={15} />
                Verileri Sil…
              </button>
            ) : (
              <div className="space-y-3 bg-white dark:bg-background rounded-lg p-4 border border-red-300">
                <div className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400">
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <span>
                    <strong>{restaurantLabel}</strong> restoranına ait
                    {dateFrom || dateTo ? ` ${dateFrom || "başlangıç"}–${dateTo || "bitiş"}` : " tüm"}
                    {" "}sipariş verileri silinecek. Bu işlem geri alınamaz!
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Onaylamak için aşağıya <strong>SİL</strong> yazın:
                </p>
                <input
                  value={confirmText}
                  onChange={e => setConfirmText(e.target.value)}
                  placeholder="SİL"
                  className="border rounded-lg px-3 py-2 text-sm w-40 font-mono"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleDelete}
                    disabled={confirmText !== "SİL" || deleting}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                    {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    {deleting ? "Siliniyor…" : "Kalıcı Olarak Sil"}
                  </button>
                  <button onClick={() => { setConfirmDelete(false); setConfirmText(""); }}
                    className="px-4 py-2 border rounded-lg text-sm hover:bg-accent transition-colors">
                    İptal
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
