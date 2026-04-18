import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import {
  ShieldCheck, LogOut, LayoutDashboard, Globe,
  ExternalLink, Settings, Download, Copy, Check, QrCode,
  Smartphone, PanelLeftClose, PanelLeftOpen, BarChart3, Archive,
  Palette, KeyRound, Image, Lock, Eye, EyeOff, RefreshCw,
  Bike, Save, ChevronRight,
} from "lucide-react";

const SIDEBAR_KEY = "administrator_sidebar_collapsed";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const PANEL_URL = `https://${PROD}/administrator-panel/`;
const API = "/api";

const ADM_HEADERS = {
  "Content-Type": "application/json",
  "x-administrator-role": "true",
};

type Restaurant = { id: number; name: string };
type AdminUser = { id: number; username: string; restaurantId: number | null; restaurantName: string | null };

const SCOPE_LABELS: Record<string, string> = {
  mobile: "Müşteri Uygulaması",
  "courier-panel": "Kurye Paneli",
  "admin-panel": "Admin Paneli",
};

const SCOPE_ICONS: Record<string, React.ReactNode> = {
  mobile: <Smartphone className="w-4 h-4" />,
  "courier-panel": <Bike className="w-4 h-4" />,
  "admin-panel": <ShieldCheck className="w-4 h-4" />,
};

const DEFAULT_CONFIG: Record<string, Record<string, string>> = {
  mobile: {
    brandColor: "#FF5722",
    logoUrl: "",
    splashUrl: "",
    bannerUrl: "",
  },
  "courier-panel": {
    brandColor: "#1E293B",
    logoUrl: "",
    bannerUrl: "",
  },
  "admin-panel": {
    brandColor: "#FF5722",
    logoUrl: "",
    bannerUrl: "",
  },
};

function SidebarNav({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const [, navigate] = useLocation();
  const handleLogout = () => { logout(); navigate("/login"); };
  const item = (label: string, icon: React.ReactNode, onClick: () => void, active = false) => (
    <div
      onClick={onClick}
      title={label}
      className={`flex items-center rounded-xl text-sm cursor-pointer transition-all ${
        active ? "bg-sidebar-accent text-white font-medium" : "text-slate-400 hover:text-white hover:bg-sidebar-accent"
      } ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
    >
      <span className="flex-shrink-0">{icon}</span>
      {!collapsed && label}
    </div>
  );
  return (
    <aside className={`${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}>
      <div className={`flex items-center border-b border-sidebar-border ${collapsed ? "justify-center px-0 py-5" : "gap-3 px-4 py-5"}`}>
        <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-white font-bold text-sm leading-tight">Administrator</p>
            <p className="text-slate-400 text-xs">muratsen</p>
          </div>
        )}
        <button
          onClick={onToggle}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0"
          title={collapsed ? "Menüyü Aç" : "Menüyü Kapat"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>
      <nav className="flex-1 px-2 py-4 space-y-1">
        {item("Restoranlar", <LayoutDashboard className="w-4 h-4" />, () => navigate("/"))}
        {item("Raporlar", <BarChart3 className="w-4 h-4" />, () => navigate("/reports"))}
        {item("Yedek / Arşiv", <Archive className="w-4 h-4" />, () => navigate("/backup"))}
        {item("Ayarlar", <Settings className="w-4 h-4" />, () => {}, true)}
        <a
          href={`https://${PROD}`}
          target="_blank"
          rel="noopener noreferrer"
          title="Canlı Site"
          className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all no-underline ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
        >
          <Globe className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <><span>Canlı Site</span><ExternalLink className="w-3 h-3 ml-auto" /></>}
        </a>
      </nav>
      <div className="px-2 py-4 border-t border-sidebar-border">
        <button
          onClick={handleLogout}
          title="Çıkış Yap"
          className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && "Çıkış Yap"}
        </button>
      </div>
    </aside>
  );
}

/* ─── Renk & Görsel Özelleştirme Kartı ─── */
function AppCustomizeCard({
  restaurants,
  scope,
}: {
  restaurants: Restaurant[];
  scope: string;
}) {
  const { toast } = useToast();
  const [restaurantId, setRestaurantId] = useState<number>(restaurants[0]?.id ?? 0);
  const [configs, setConfigs] = useState<Record<string, string>>(DEFAULT_CONFIG[scope] ?? {});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchConfigs = useCallback(async (rid: number) => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/app-config?restaurantId=${rid}&scope=${scope}`);
      const data = await res.json();
      const merged: Record<string, string> = { ...(DEFAULT_CONFIG[scope] ?? {}) };
      for (const row of data.configs ?? []) {
        if (row.configValue !== null) merged[row.configKey] = row.configValue;
      }
      setConfigs(merged);
    } catch {
      toast({ title: "Config yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [scope, toast]);

  useEffect(() => {
    if (restaurantId) fetchConfigs(restaurantId);
  }, [restaurantId, fetchConfigs]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/app-config/bulk`, {
        method: "PUT",
        headers: ADM_HEADERS,
        body: JSON.stringify({ restaurantId, scope, configs }),
      });
      if (!res.ok) throw new Error();
      toast({ title: `${SCOPE_LABELS[scope]} ayarları kaydedildi ✓` });
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const field = (key: string, label: string, type: "color" | "url" = "url") => (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</label>
      {type === "color" ? (
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={configs[key] || "#FF5722"}
            onChange={e => setConfigs(p => ({ ...p, [key]: e.target.value }))}
            className="w-10 h-10 rounded-lg border border-border cursor-pointer p-0.5"
          />
          <input
            type="text"
            value={configs[key] || ""}
            onChange={e => setConfigs(p => ({ ...p, [key]: e.target.value }))}
            placeholder="#FF5722"
            className="flex-1 px-3 py-2 text-sm border border-border rounded-lg bg-background font-mono"
          />
          <div
            className="w-10 h-10 rounded-lg border border-border flex-shrink-0"
            style={{ backgroundColor: configs[key] || "#FF5722" }}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <input
            type="url"
            value={configs[key] || ""}
            onChange={e => setConfigs(p => ({ ...p, [key]: e.target.value }))}
            placeholder="https://..."
            className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
          />
          {configs[key] && (
            <div className="rounded-lg overflow-hidden border border-border bg-muted/30 flex items-center justify-center h-20">
              <img
                src={configs[key]}
                alt={label}
                className="max-h-20 max-w-full object-contain"
                onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );

  const fields: Record<string, Array<{ key: string; label: string; type?: "color" | "url" }>> = {
    mobile: [
      { key: "brandColor", label: "Ana Renk", type: "color" },
      { key: "logoUrl", label: "Logo URL" },
      { key: "splashUrl", label: "Açılış Görseli URL" },
      { key: "bannerUrl", label: "Üst Banner / Restoran Görseli URL" },
    ],
    "courier-panel": [
      { key: "brandColor", label: "Ana Renk", type: "color" },
      { key: "logoUrl", label: "Logo URL" },
      { key: "bannerUrl", label: "Panel Banner URL" },
    ],
    "admin-panel": [
      { key: "brandColor", label: "Ana Renk", type: "color" },
      { key: "logoUrl", label: "Logo URL" },
      { key: "bannerUrl", label: "Panel Banner URL" },
    ],
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center text-violet-600 dark:text-violet-400">
          {SCOPE_ICONS[scope]}
        </div>
        <div>
          <h2 className="font-bold text-base">{SCOPE_LABELS[scope]}</h2>
          <p className="text-xs text-muted-foreground">Renk, logo ve görsel özelleştirme</p>
        </div>
      </div>

      <div className="mb-5">
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Restoran</label>
        <select
          value={restaurantId}
          onChange={e => setRestaurantId(Number(e.target.value))}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
        >
          {restaurants.map(r => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground text-sm gap-2">
          <RefreshCw className="w-4 h-4 animate-spin" />
          Yükleniyor...
        </div>
      ) : (
        <div className="space-y-4">
          {(fields[scope] ?? []).map(f => (
            <div key={f.key}>
              {field(f.key, f.label, f.type)}
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={saving || loading}
        className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {saving ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </div>
  );
}

/* ─── Giriş Bilgileri Değiştirme Kartı ─── */
function CredentialsCard({ restaurants }: { restaurants: Restaurant[] }) {
  const { toast } = useToast();
  const [restaurantId, setRestaurantId] = useState<number>(restaurants[0]?.id ?? 0);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/restaurant-users`, { headers: ADM_HEADERS });
      const data = await res.json();
      setUsers(data);
    } catch {}
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const currentUser = users.find(u => u.restaurantId === restaurantId);

  const handleSave = async () => {
    if (newPassword !== confirmPass) {
      toast({ title: "Şifreler eşleşmiyor", variant: "destructive" });
      return;
    }
    if (newPassword.length < 6) {
      toast({ title: "Şifre en az 6 karakter olmalı", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const body: Record<string, string | number> = { restaurantId, newPassword };
      if (newUsername.trim()) body.newUsername = newUsername.trim();

      const res = await fetch(`${API}/admin/change-password`, {
        method: "PUT",
        headers: ADM_HEADERS,
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error);
      }
      toast({ title: "Giriş bilgileri güncellendi ✓" });
      setNewPassword("");
      setConfirmPass("");
      setNewUsername("");
      fetchUsers();
    } catch (e: any) {
      toast({ title: e.message || "Güncelleme başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
          <KeyRound className="w-5 h-5" />
        </div>
        <div>
          <h2 className="font-bold text-base">Giriş Bilgileri</h2>
          <p className="text-xs text-muted-foreground">Restoran admin panel kullanıcı adı & şifre</p>
        </div>
      </div>

      <div className="mb-5">
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Restoran</label>
        <select
          value={restaurantId}
          onChange={e => setRestaurantId(Number(e.target.value))}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
        >
          {restaurants.map(r => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>

      {currentUser && (
        <div className="rounded-xl bg-muted/40 px-4 py-3 mb-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Mevcut kullanıcı adı</p>
            <p className="font-mono font-semibold text-sm">{currentUser.username}</p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
            Yeni Kullanıcı Adı <span className="font-normal normal-case">(opsiyonel)</span>
          </label>
          <input
            type="text"
            value={newUsername}
            onChange={e => setNewUsername(e.target.value)}
            placeholder={currentUser?.username || "Değiştirmek için girin"}
            className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Yeni Şifre</label>
          <div className="relative">
            <input
              type={showPass ? "text" : "password"}
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className="w-full px-3 py-2 pr-10 text-sm border border-border rounded-lg bg-background"
            />
            <button
              type="button"
              onClick={() => setShowPass(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Şifre Tekrar</label>
          <input
            type={showPass ? "text" : "password"}
            value={confirmPass}
            onChange={e => setConfirmPass(e.target.value)}
            placeholder="Şifreyi tekrar girin"
            className={`w-full px-3 py-2 text-sm border rounded-lg bg-background ${
              confirmPass && newPassword !== confirmPass ? "border-red-400" : "border-border"
            }`}
          />
          {confirmPass && newPassword !== confirmPass && (
            <p className="text-xs text-red-500 mt-1">Şifreler eşleşmiyor</p>
          )}
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving || !newPassword || newPassword !== confirmPass}
        className="mt-6 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
        {saving ? "Kaydediliyor..." : "Şifreyi Güncelle"}
      </button>
    </div>
  );
}

/* ─── Ana Sayfa ─── */
export default function SettingsPage() {
  const [, navigate] = useLocation();
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [activeTab, setActiveTab] = useState<"panel" | "customize" | "credentials">("panel");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    fetch(`${API}/restaurants`)
      .then(r => r.json())
      .then((data: Restaurant[]) => setRestaurants(data.filter((r: any) => r.isActive !== false)))
      .catch(() => {});
  }, []);

  const toggleSidebar = () => {
    setCollapsed(prev => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(PANEL_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Kopyalanamadı", variant: "destructive" });
    }
  };

  const downloadQR = () => {
    const canvas = document.getElementById("qr-canvas") as HTMLCanvasElement;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "administrator-panel-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast({ title: "QR kod indirildi ✓" });
  };

  const TABS = [
    { key: "panel", label: "Panel Bilgileri", icon: <QrCode className="w-4 h-4" /> },
    { key: "customize", label: "Uygulama Özelleştirme", icon: <Palette className="w-4 h-4" /> },
    { key: "credentials", label: "Giriş Bilgileri", icon: <KeyRound className="w-4 h-4" /> },
  ] as const;

  return (
    <div className="flex min-h-screen bg-background">
      <SidebarNav collapsed={collapsed} onToggle={toggleSidebar} />

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-8 transition-all duration-300`}>
        <div className="max-w-5xl mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">Ayarlar</h1>
            <p className="text-muted-foreground text-sm mt-1">Panel yapılandırması, özelleştirme ve erişim yönetimi</p>
          </div>

          {/* Tab Bar */}
          <div className="flex gap-1 bg-muted/50 rounded-xl p-1 mb-8 w-fit">
            {TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === t.key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {/* ─── Panel Bilgileri ─── */}
          {activeTab === "panel" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <QrCode className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base">Hızlı Erişim QR Kodu</h2>
                    <p className="text-xs text-muted-foreground">Telefon ile okutarak panele girin</p>
                  </div>
                </div>
                <div className="flex justify-center mb-5">
                  <div className="p-4 bg-white rounded-2xl shadow-inner border border-border">
                    <QRCodeSVG value={PANEL_URL} size={200} level="H" includeMargin={false} />
                  </div>
                </div>
                <div className="hidden">
                  <QRCodeCanvas id="qr-canvas" value={PANEL_URL} size={512} level="H" includeMargin={true} />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={downloadQR}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    PNG İndir
                  </button>
                  <button
                    onClick={copyUrl}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Kopyalandı!" : "URL"}
                  </button>
                </div>
              </div>

              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base">Panel Erişim Bilgileri</h2>
                    <p className="text-xs text-muted-foreground">Giriş yapma talimatları</p>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Panel Adresi</p>
                    <p className="font-mono text-xs break-all text-foreground">{PANEL_URL}</p>
                  </div>
                  <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Giriş Bilgileri</p>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground text-xs">Kullanıcı</span>
                      <span className="font-semibold text-sm font-mono">muratsen</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground text-xs">Şifre</span>
                      <span className="font-semibold text-sm font-mono">••••••••••</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary/80 space-y-1">
                    <p className="font-semibold">Nasıl kullanılır?</p>
                    <ol className="list-decimal list-inside space-y-1 text-xs">
                      <li>QR kodu telefon kameranızla okutun</li>
                      <li>Açılan sayfada kullanıcı adı ve şifrenizi girin</li>
                      <li>Tüm restoranları yönetebilirsiniz</li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── Uygulama Özelleştirme ─── */}
          {activeTab === "customize" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                <Palette className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Burada yapılan değişiklikler API'ye kaydedilir. Mobil uygulama ve kurye paneli bu ayarları otomatik yükler.
                  Resim URL'lerini nesne depolama veya dışarıdan erişilebilen bir URL olarak girin.
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {restaurants.length > 0 && (
                  <>
                    <AppCustomizeCard restaurants={restaurants} scope="mobile" />
                    <AppCustomizeCard restaurants={restaurants} scope="courier-panel" />
                    <AppCustomizeCard restaurants={restaurants} scope="admin-panel" />
                  </>
                )}
                {restaurants.length === 0 && (
                  <div className="col-span-2 text-center py-12 text-muted-foreground text-sm">
                    Restoran bulunamadı
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── Giriş Bilgileri ─── */}
          {activeTab === "credentials" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-700 dark:text-blue-400 flex items-start gap-2">
                <KeyRound className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Restoran admin paneli giriş bilgilerini buradan değiştirebilirsiniz.
                  Kullanıcı adını boş bırakırsanız mevcut kullanıcı adı korunur.
                </span>
              </div>
              {restaurants.length > 0 && <CredentialsCard restaurants={restaurants} />}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
