import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import {
  ShieldCheck, LogOut, LayoutDashboard, Globe, Activity,
  ExternalLink, Settings, Download, Copy, Check, QrCode,
  Smartphone, PanelLeftClose, PanelLeftOpen, BarChart3, Archive,
  Palette, KeyRound, Image, Lock, Eye, EyeOff, RefreshCw,
  Bike, Save, ChevronDown, ChevronUp, Store, Vault, Unlock, Phone, Mail,
  Sparkles, Building2, Shield, Layers,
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

const SCOPE_GRADIENT: Record<string, string> = {
  mobile: "from-emerald-500 to-teal-600",
  "courier-panel": "from-sky-500 to-blue-600",
  "admin-panel": "from-violet-500 to-purple-600",
};

const SCOPE_BG: Record<string, string> = {
  mobile: "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800",
  "courier-panel": "bg-sky-50 dark:bg-sky-950/20 border-sky-200 dark:border-sky-800",
  "admin-panel": "bg-violet-50 dark:bg-violet-950/20 border-violet-200 dark:border-violet-800",
};

const SCOPE_TEXT: Record<string, string> = {
  mobile: "text-emerald-700 dark:text-emerald-400",
  "courier-panel": "text-sky-700 dark:text-sky-400",
  "admin-panel": "text-violet-700 dark:text-violet-400",
};

const SCOPE_ICON_EL: Record<string, React.ReactNode> = {
  mobile: <Smartphone className="w-5 h-5" />,
  "courier-panel": <Bike className="w-5 h-5" />,
  "admin-panel": <ShieldCheck className="w-5 h-5" />,
};

const DEFAULT_CONFIG: Record<string, Record<string, string>> = {
  mobile: {
    brandColor: "#FF5722",
    iconUrl: "",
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
    appName: "",
    brandColor: "#FF5722",
    logoUrl: "",
    bannerUrl: "",
  },
};

const SCOPE_FIELDS: Record<string, Array<{ key: string; label: string; hint?: string; type?: "color" | "url" | "text" }>> = {
  mobile: [
    { key: "brandColor", label: "Ana Renk", type: "color" },
    { key: "iconUrl", label: "Uygulama İkonu", hint: "Kare, en az 512×512 px önerilir" },
    { key: "logoUrl", label: "Logo Görseli", hint: "Şeffaf arka planlı PNG" },
    { key: "splashUrl", label: "Açılış Ekranı Görseli", hint: "Uygulama açılırken görünen görsel" },
    { key: "bannerUrl", label: "Ana Sayfa Banner'ı", hint: "Restoran listesi üst görseli" },
  ],
  "courier-panel": [
    { key: "brandColor", label: "Ana Renk", type: "color" },
    { key: "logoUrl", label: "Logo Görseli", hint: "Kurye paneli logosu" },
    { key: "bannerUrl", label: "Panel Banner'ı", hint: "Üst alan görseli" },
  ],
  "admin-panel": [
    { key: "appName", label: "Uygulama Adı", hint: "Giriş ekranında logorun altında görünen yazı (örn: ÇD Döner GO)", type: "text" },
    { key: "logoUrl", label: "Logo Görseli", hint: "Giriş ekranındaki logo (URL). Şeffaf arka planlı PNG önerilir." },
    { key: "brandColor", label: "Ana Renk", type: "color" },
    { key: "bannerUrl", label: "Panel Banner'ı", hint: "Üst alan görseli" },
  ],
};

/* ─── Sidebar ─── */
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
        {item("Canlı İzleme", <Activity className="w-4 h-4" />, () => navigate("/live"))}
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

/* ─── Config field renderer ─── */
function ConfigField({
  label, hint, type = "url",
  value, onChange,
}: {
  label: string; hint?: string; type?: "color" | "url" | "text";
  value: string; onChange: (val: string) => void;
}) {
  if (type === "color") {
    return (
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</label>
        <div className="flex items-center gap-3">
          <div className="relative">
            <input
              type="color"
              value={value || "#FF5722"}
              onChange={e => onChange(e.target.value)}
              className="w-12 h-12 rounded-xl border-2 border-border cursor-pointer p-1 bg-background"
            />
          </div>
          <input
            type="text"
            value={value || ""}
            onChange={e => onChange(e.target.value)}
            placeholder="#FF5722"
            className="flex-1 px-3 py-2.5 text-sm border border-border rounded-xl bg-background font-mono focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
          <div
            className="w-12 h-12 rounded-xl border-2 border-border flex-shrink-0 shadow-inner"
            style={{ backgroundColor: value || "#FF5722" }}
          />
        </div>
      </div>
    );
  }
  if (type === "text") {
    return (
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        <input
          type="text"
          value={value || ""}
          onChange={e => onChange(e.target.value)}
          placeholder={label}
          className="w-full px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="flex gap-2">
        <input
          type="url"
          value={value || ""}
          onChange={e => onChange(e.target.value)}
          placeholder="https://..."
          className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
        />
      </div>
      {value ? (
        <div className="mt-2 rounded-2xl overflow-hidden border border-border bg-gradient-to-br from-muted/50 to-muted/30 flex items-center justify-center h-28 relative group">
          <img
            src={value}
            alt={label}
            className="max-h-28 max-w-full object-contain drop-shadow-sm"
            onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/5 rounded-2xl">
            <span className="text-xs text-muted-foreground bg-background/80 px-2 py-1 rounded-lg">Önizleme</span>
          </div>
        </div>
      ) : (
        <div className="mt-2 rounded-2xl border-2 border-dashed border-border bg-muted/20 flex flex-col items-center justify-center h-20 gap-1">
          <Image className="w-5 h-5 text-muted-foreground/50" />
          <span className="text-xs text-muted-foreground/50">Görsel URL girin</span>
        </div>
      )}
    </div>
  );
}

/* ─── Accordion section for one scope ─── */
function ScopeAccordion({
  scope, restaurantId,
}: {
  scope: string; restaurantId: number;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [configs, setConfigs] = useState<Record<string, string>>(DEFAULT_CONFIG[scope] ?? {});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedFor = useRef<string>("");

  const fetchConfigs = useCallback(async () => {
    const key = `${restaurantId}-${scope}`;
    if (loadedFor.current === key) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/app-config?restaurantId=${restaurantId}&scope=${scope}`);
      const data = await res.json();
      const merged: Record<string, string> = { ...(DEFAULT_CONFIG[scope] ?? {}) };
      for (const row of data.configs ?? []) {
        if (row.configValue !== null) merged[row.configKey] = row.configValue;
      }
      setConfigs(merged);
      loadedFor.current = key;
    } catch {
      toast({ title: "Config yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [restaurantId, scope, toast]);

  useEffect(() => {
    loadedFor.current = "";
    setConfigs(DEFAULT_CONFIG[scope] ?? {});
  }, [restaurantId, scope]);

  useEffect(() => {
    if (open) fetchConfigs();
  }, [open, fetchConfigs]);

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

  const gradient = SCOPE_GRADIENT[scope] ?? "from-slate-500 to-slate-600";
  const bgCls = SCOPE_BG[scope] ?? "";
  const textCls = SCOPE_TEXT[scope] ?? "";

  return (
    <div className={`rounded-2xl border overflow-hidden transition-all duration-200 ${open ? "shadow-md" : "shadow-sm hover:shadow-md"}`}>
      <button
        onClick={() => setOpen(p => !p)}
        className="w-full flex items-center justify-between px-5 py-4 bg-card hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-4">
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center flex-shrink-0 text-white shadow-sm`}>
            {SCOPE_ICON_EL[scope]}
          </div>
          <div className="text-left">
            <p className="font-semibold text-sm">{SCOPE_LABELS[scope]}</p>
            <p className="text-xs text-muted-foreground">Renk, logo ve görsel özelleştirme</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${bgCls} ${textCls}`}>
              Düzenleniyor
            </span>
          )}
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${open ? "bg-muted" : "hover:bg-muted"}`}>
            {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </div>
        </div>
      </button>

      {open && (
        <div className="border-t border-border px-5 py-6 bg-gradient-to-b from-muted/10 to-transparent space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground text-sm gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Yükleniyor...
            </div>
          ) : (
            <>
              <div className="space-y-5">
                {(SCOPE_FIELDS[scope] ?? []).map(f => (
                  <ConfigField
                    key={f.key}
                    label={f.label}
                    hint={f.hint}
                    type={f.type}
                    value={configs[f.key] ?? ""}
                    onChange={val => setConfigs(p => ({ ...p, [f.key]: val }))}
                  />
                ))}
              </div>
              <div className="pt-2 border-t border-border">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r ${gradient} text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm`}
                >
                  {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? "Kaydediliyor..." : `${SCOPE_LABELS[scope]} Ayarlarını Kaydet`}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── LocalStorage helpers for saved credentials ─── */
const CREDS_KEY = (rid: number) => `adm_creds_${rid}`;

function loadSavedCreds(rid: number): { username: string; password: string } | null {
  try {
    const raw = localStorage.getItem(CREDS_KEY(rid));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveCreds(rid: number, username: string, password: string) {
  localStorage.setItem(CREDS_KEY(rid), JSON.stringify({ username, password }));
}

/* ─── Credentials accordion ─── */
function CredentialsAccordion({ restaurants, restaurantId }: { restaurants: Restaurant[]; restaurantId: number }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showSavedPass, setShowSavedPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedCreds, setSavedCreds] = useState<{ username: string; password: string } | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API}/admin/restaurant-users`, { headers: ADM_HEADERS });
      const data = await res.json();
      setUsers(data);
    } catch {}
  }, []);

  useEffect(() => {
    if (open) fetchUsers();
  }, [open, fetchUsers]);

  useEffect(() => {
    setNewUsername("");
    setNewPassword("");
    setConfirmPass("");
    setShowSavedPass(false);
    setSavedCreds(loadSavedCreds(restaurantId));
  }, [restaurantId]);

  const currentUser = users.find(u => u.restaurantId === restaurantId);

  const handleSave = async () => {
    if (newPassword !== confirmPass) { toast({ title: "Şifreler eşleşmiyor", variant: "destructive" }); return; }
    if (newPassword.length < 6) { toast({ title: "Şifre en az 6 karakter olmalı", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const body: Record<string, string | number> = { restaurantId, newPassword };
      if (newUsername.trim()) body.newUsername = newUsername.trim();
      const res = await fetch(`${API}/admin/change-password`, { method: "PUT", headers: ADM_HEADERS, body: JSON.stringify(body) });
      if (!res.ok) { const err = await res.json(); throw new Error(err.error); }
      const savedUsername = newUsername.trim() || currentUser?.username || "";
      saveCreds(restaurantId, savedUsername, newPassword);
      setSavedCreds({ username: savedUsername, password: newPassword });
      toast({ title: "Giriş bilgileri güncellendi ve kaydedildi ✓" });
      setNewPassword(""); setConfirmPass(""); setNewUsername("");
      fetchUsers();
    } catch (e: any) {
      toast({ title: e.message || "Güncelleme başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const headerSubtitle = savedCreds
    ? `Kullanıcı: ${savedCreds.username}`
    : currentUser
    ? `Kullanıcı: ${currentUser.username}`
    : "Admin panel kullanıcı adı & şifre";

  return (
    <div className="rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition-all duration-200">
      <button
        onClick={() => setOpen(p => !p)}
        className="w-full flex items-center justify-between px-5 py-4 bg-card hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0 text-white shadow-sm">
            <KeyRound className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-sm">Giriş Bilgileri</p>
            <p className="text-xs text-muted-foreground">{headerSubtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {open && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full border bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400">
              Düzenleniyor
            </span>
          )}
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${open ? "bg-muted" : "hover:bg-muted"}`}>
            {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </div>
        </div>
      </button>

      {open && (
        <div className="border-t border-border px-5 py-6 bg-gradient-to-b from-muted/10 to-transparent space-y-4">

          {savedCreds ? (
            <div className="rounded-2xl border border-green-200 dark:border-green-900 bg-gradient-to-br from-green-50 to-emerald-50/50 dark:from-green-950/30 dark:to-emerald-950/20 p-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
                <p className="text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wider">Kayıtlı Giriş Bilgileri</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white dark:bg-muted/30 border border-border px-3 py-2.5">
                  <p className="text-xs text-muted-foreground mb-1">Kullanıcı Adı</p>
                  <p className="font-mono font-semibold text-sm">{savedCreds.username}</p>
                </div>
                <div className="rounded-xl bg-white dark:bg-muted/30 border border-border px-3 py-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs text-muted-foreground">Şifre</p>
                    <button
                      type="button"
                      onClick={() => setShowSavedPass(p => !p)}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showSavedPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <p className="font-mono font-semibold text-sm tracking-widest">
                    {showSavedPass ? savedCreds.password : "•".repeat(Math.min(savedCreds.password.length, 10))}
                  </p>
                </div>
              </div>
            </div>
          ) : currentUser ? (
            <div className="rounded-2xl bg-muted/40 px-4 py-3 flex items-center gap-3 border border-border">
              <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Mevcut kullanıcı adı</p>
                <p className="font-mono font-semibold text-sm">{currentUser.username}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Şifreyi görmek için aşağıdan güncelleyin</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
              Bu restorana ait admin kullanıcısı bulunamadı.
            </div>
          )}

          <div className="pt-2 border-t border-border space-y-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              {currentUser ? "Bilgileri Güncelle" : "Yeni Kullanıcı Oluştur"}
            </p>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Kullanıcı Adı{" "}
                {currentUser
                  ? <span className="font-normal normal-case">(opsiyonel — değiştirmek için girin)</span>
                  : <span className="text-red-500">*</span>
                }
              </label>
              <input
                type="text"
                value={newUsername}
                onChange={e => setNewUsername(e.target.value)}
                placeholder={currentUser ? (savedCreds?.username || currentUser?.username || "Değiştirmek için girin") : "Kullanıcı adı girin"}
                className="w-full px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                {currentUser ? "Yeni Şifre" : "Şifre"} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  placeholder="En az 4 karakter"
                  className="w-full px-4 py-2.5 pr-10 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                <button type="button" onClick={() => setShowPass(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Şifre Tekrar <span className="text-red-500">*</span></label>
              <input
                type={showPass ? "text" : "password"}
                value={confirmPass}
                onChange={e => setConfirmPass(e.target.value)}
                placeholder="Şifreyi tekrar girin"
                className={`w-full px-4 py-2.5 text-sm border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all ${confirmPass && newPassword !== confirmPass ? "border-red-400 focus:border-red-400" : "border-border focus:border-primary"}`}
              />
              {confirmPass && newPassword !== confirmPass && (
                <p className="text-xs text-red-500 mt-1">Şifreler eşleşmiyor</p>
              )}
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !newPassword || newPassword !== confirmPass || (!currentUser && !newUsername.trim())}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            {saving ? "Kaydediliyor..." : currentUser ? "Bilgileri Güncelle" : "Kullanıcı Oluştur"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Credential Vault ─── */
const VAULT_PIN_KEY = "adm_vault_pin";
const VAULT_LOCK_TIMEOUT = 5 * 60 * 1000;

function CredentialVault({ restaurants }: { restaurants: Restaurant[] }) {
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [storedPin, setStoredPin] = useState<string | null>(() => localStorage.getItem(VAULT_PIN_KEY));
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"unlock" | "set" | "change">("unlock");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [visiblePasswords, setVisiblePasswords] = useState<Record<number, boolean>>({});
  const lockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetLockTimer = useCallback(() => {
    if (lockTimer.current) clearTimeout(lockTimer.current);
    lockTimer.current = setTimeout(() => {
      setUnlocked(false);
      setPin("");
    }, VAULT_LOCK_TIMEOUT);
  }, []);

  useEffect(() => {
    if (unlocked) {
      fetch(`${API}/admin/restaurant-users`, { headers: ADM_HEADERS })
        .then(r => r.json())
        .then(data => setUsers(data))
        .catch(() => {});
      resetLockTimer();
      return () => { if (lockTimer.current) clearTimeout(lockTimer.current); };
    }
  }, [unlocked, resetLockTimer]);

  useEffect(() => {
    if (!storedPin) setMode("set");
    else setMode("unlock");
  }, [storedPin]);

  const handleUnlock = () => {
    if (pin === storedPin) {
      setUnlocked(true);
      setError("");
      setPin("");
    } else {
      setError("Hatalı PIN");
      setPin("");
    }
  };

  const handleSetPin = () => {
    if (pin.length < 4) { setError("PIN en az 4 karakter olmalı"); return; }
    if (pin !== confirmPin) { setError("PIN'ler eşleşmiyor"); return; }
    localStorage.setItem(VAULT_PIN_KEY, pin);
    setStoredPin(pin);
    setUnlocked(true);
    setError("");
    setPin("");
    setConfirmPin("");
    setMode("unlock");
  };

  const handleLock = () => {
    setUnlocked(false);
    setPin("");
    setError("");
    setVisiblePasswords({});
    if (lockTimer.current) clearTimeout(lockTimer.current);
  };

  const handleChangePin = () => {
    if (pin.length < 4) { setError("Yeni PIN en az 4 karakter olmalı"); return; }
    if (pin !== confirmPin) { setError("PIN'ler eşleşmiyor"); return; }
    localStorage.setItem(VAULT_PIN_KEY, pin);
    setStoredPin(pin);
    setError("");
    setPin("");
    setConfirmPin("");
    setMode("unlock");
  };

  const togglePassVisible = (id: number) => {
    setVisiblePasswords(p => ({ ...p, [id]: !p[id] }));
    resetLockTimer();
  };

  if (!unlocked) {
    const isSet = mode === "set";
    const isChange = mode === "change";
    return (
      <div className="max-w-sm mx-auto mt-4">
        <div className="relative bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-950 dark:to-slate-900 border border-slate-700 rounded-3xl p-8 shadow-2xl text-center overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-violet-500/10 pointer-events-none" />
          <div className="relative">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center mx-auto mb-5 shadow-lg shadow-primary/30">
              <Vault className="w-10 h-10 text-white" />
            </div>
            <h2 className="font-bold text-xl text-white mb-1">
              {isSet ? "Kasa PIN'i Oluştur" : isChange ? "PIN'i Değiştir" : "Kimlik Kasası"}
            </h2>
            <p className="text-sm text-slate-400 mb-6">
              {isSet
                ? "Kasayı korumak için bir PIN belirleyin"
                : isChange
                ? "Yeni PIN'inizi girin"
                : "Tüm giriş bilgilerine erişmek için PIN'inizi girin"}
            </p>

            <div className="space-y-3 text-left">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  {isSet || isChange ? "Yeni PIN" : "PIN"}
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={e => { setPin(e.target.value); setError(""); }}
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      if (isSet || isChange) { if (confirmPin) handleSetPin(); }
                      else handleUnlock();
                    }
                  }}
                  placeholder="••••"
                  autoFocus
                  className="w-full px-4 py-3.5 text-center text-xl tracking-widest border border-slate-600 rounded-2xl bg-slate-800/80 text-white font-mono focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-600"
                />
              </div>
              {(isSet || isChange) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">PIN Tekrar</label>
                  <input
                    type="password"
                    value={confirmPin}
                    onChange={e => { setConfirmPin(e.target.value); setError(""); }}
                    onKeyDown={e => { if (e.key === "Enter") handleSetPin(); }}
                    placeholder="••••"
                    className="w-full px-4 py-3.5 text-center text-xl tracking-widest border border-slate-600 rounded-2xl bg-slate-800/80 text-white font-mono focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder-slate-600"
                  />
                </div>
              )}
              {error && (
                <div className="flex items-center justify-center gap-1.5 py-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  <p className="text-sm text-red-400">{error}</p>
                </div>
              )}
              <button
                onClick={isSet || isChange ? handleSetPin : handleUnlock}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-primary to-violet-500 text-white text-sm font-semibold hover:opacity-90 transition-opacity shadow-lg shadow-primary/20"
              >
                <Unlock className="w-4 h-4" />
                {isSet ? "PIN Oluştur & Aç" : isChange ? "PIN'i Güncelle" : "Kasayı Aç"}
              </button>
              {storedPin && !isChange && (
                <button
                  onClick={() => { setMode("change"); setPin(""); setConfirmPin(""); setError(""); }}
                  className="w-full text-xs text-slate-500 hover:text-slate-300 transition-colors py-2"
                >
                  PIN'i Değiştir
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" onClick={resetLockTimer}>
      <div className="flex items-center justify-between bg-card border border-border rounded-2xl px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center shadow-sm">
            <Vault className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-base">Kimlik Kasası</h2>
            <p className="text-xs text-muted-foreground">5 dk hareketsizlik sonrası otomatik kilitlenir</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setMode("change"); setUnlocked(false); setPin(""); setConfirmPin(""); setError(""); }}
            className="px-3 py-1.5 text-xs border border-border rounded-xl hover:bg-muted transition-colors flex items-center gap-1.5 font-medium"
          >
            <KeyRound className="w-3.5 h-3.5" />
            PIN Değiştir
          </button>
          <button
            onClick={handleLock}
            className="px-3 py-1.5 text-xs border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors flex items-center gap-1.5 font-medium"
          >
            <Lock className="w-3.5 h-3.5" />
            Kilitle
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-[1fr_1.2fr_1.4fr_40px] gap-0 border-b border-border bg-muted/50 px-5 py-3">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Restoran</span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Kullanıcı Adı</span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Şifre</span>
          <span />
        </div>
        {restaurants.map((r, i) => {
          const dbUser = users.find(u => u.restaurantId === r.id);
          const saved = loadSavedCreds(r.id);
          const username = dbUser?.username ?? saved?.username ?? "—";
          const password = saved?.password;
          const visible = visiblePasswords[r.id];
          return (
            <div
              key={r.id}
              className={`grid grid-cols-[1fr_1.2fr_1.4fr_40px] gap-0 items-center px-5 py-4 ${
                i < restaurants.length - 1 ? "border-b border-border" : ""
              } hover:bg-muted/20 transition-colors`}
            >
              <div>
                <p className="text-sm font-semibold">{r.name}</p>
                <p className="text-xs text-muted-foreground">ID #{r.id}</p>
              </div>
              <div>
                <p className="font-mono text-sm">{username}</p>
              </div>
              <div className="flex items-center gap-2">
                {password ? (
                  <p className="font-mono text-sm tracking-wider">
                    {visible ? password : "•".repeat(Math.min(password.length, 12))}
                  </p>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground border border-border">
                    Kaydedilmemiş
                  </span>
                )}
              </div>
              <div className="flex justify-center">
                {password && (
                  <button
                    onClick={() => togglePassVisible(r.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {restaurants.length === 0 && (
          <div className="text-center py-12 text-muted-foreground text-sm">
            Restoran bulunamadı
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
        <Lock className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <span>
          Şifreler yalnızca bu tarayıcıda kayıtlıdır. "Restoran Ayarları" bölümünden şifre güncellendiğinde
          buraya otomatik yansır. 5 dakika hareketsizlik sonrası kasa otomatik kilitlenir.
        </span>
      </div>
    </div>
  );
}

/* ─── Ana Sayfa ─── */
export default function SettingsPage() {
  const [, navigate] = useLocation();
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [activeTab, setActiveTab] = useState<"panel" | "restaurant" | "vault">("panel");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number>(0);
  const [supportPhoneInput, setSupportPhoneInput] = useState("");
  const [supportEmailInput, setSupportEmailInput] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    fetch(`${API}/restaurants`)
      .then(r => r.json())
      .then((data: Restaurant[]) => {
        const active = data.filter((r: any) => r.isActive !== false);
        setRestaurants(active);
        if (active.length > 0) setSelectedRestaurantId(active[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`${API}/system/support-phone`)
      .then(r => r.json())
      .then(d => {
        if (d.supportPhone) {
          setSupportPhoneInput(d.supportPhone);
        } else {
          const fromStorage = localStorage.getItem("adm_support_phone");
          if (fromStorage) {
            setSupportPhoneInput(fromStorage);
            fetch(`${API}/system/support-phone`, {
              method: "PUT",
              headers: { ...ADM_HEADERS, "Content-Type": "application/json" },
              body: JSON.stringify({ supportPhone: fromStorage }),
            }).catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`${API}/system/support-email`)
      .then(r => r.json())
      .then(d => { if (d.supportEmail) setSupportEmailInput(d.supportEmail); })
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
    { key: "panel", label: "Panel Bilgileri", icon: <QrCode className="w-4 h-4" />, desc: "Destek hattı ve QR kod" },
    { key: "restaurant", label: "Restoran Ayarları", icon: <Store className="w-4 h-4" />, desc: "Logo, renk ve görseller" },
    { key: "vault", label: "Kimlik Kasası", icon: <Vault className="w-4 h-4" />, desc: "Giriş bilgileri yönetimi" },
  ] as const;

  const selectedRestaurant = restaurants.find(r => r.id === selectedRestaurantId);

  return (
    <div className="flex min-h-screen bg-background">
      <SidebarNav collapsed={collapsed} onToggle={toggleSidebar} />

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 transition-all duration-300`}>

        {/* ─── Hero Header ─── */}
        <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/20 via-transparent to-violet-500/20 pointer-events-none" />
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          <div className="relative px-8 py-8">
            <div className="flex items-start gap-5 max-w-3xl">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-violet-500 flex items-center justify-center flex-shrink-0 shadow-lg shadow-primary/30">
                <Settings className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-bold text-white">Ayarlar</h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/20 border border-primary/30 text-primary text-xs font-semibold">
                    <Sparkles className="w-3 h-3" />
                    Tam Yetki
                  </span>
                </div>
                <p className="text-slate-400 text-sm">Panel yapılandırması ve restoran uygulama yönetimi</p>
                <div className="flex items-center gap-4 mt-3">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{restaurants.length} Restoran</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Layers className="w-3.5 h-3.5" />
                    <span>3 Uygulama Kapsamı</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Sistem Aktif</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tab Bar inside header */}
          <div className="px-8 pb-0 flex gap-1">
            {TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`relative flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all rounded-t-xl border-b-2 ${
                  activeTab === t.key
                    ? "text-white bg-background/10 border-primary"
                    : "text-slate-400 hover:text-slate-200 border-transparent hover:bg-white/5"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ─── Content ─── */}
        <div className="px-8 py-8 max-w-3xl">

          {/* ─── Panel Bilgileri ─── */}
          {activeTab === "panel" && (
            <div className="space-y-6">

              {/* Destek Hattı Kartı */}
              <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-border bg-gradient-to-r from-muted/30 to-transparent flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center">
                    <Phone className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-sm">İletişim Bilgileri</h2>
                    <p className="text-xs text-muted-foreground">Tüm panellerin sidebar altında görünen destek bilgileri</p>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  {/* Telefon */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" />
                      Destek Telefonu
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="tel"
                        value={supportPhoneInput}
                        onChange={e => setSupportPhoneInput(e.target.value)}
                        placeholder="0532 000 00 00"
                        className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                      />
                      <button
                        onClick={async () => {
                          const v = supportPhoneInput.trim();
                          try {
                            const r = await fetch(`${API}/system/support-phone`, {
                              method: "PUT",
                              headers: { ...ADM_HEADERS, "Content-Type": "application/json" },
                              body: JSON.stringify({ supportPhone: v }),
                            });
                            if (r.ok) toast({ title: "Destek hattı kaydedildi ✓" });
                            else toast({ title: "Kaydedilemedi", variant: "destructive" });
                          } catch {
                            toast({ title: "Bağlantı hatası", variant: "destructive" });
                          }
                        }}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                      >
                        <Save className="w-4 h-4" />
                        Kaydet
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-border" />

                  {/* E-posta */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      Destek E-postası
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        value={supportEmailInput}
                        onChange={e => setSupportEmailInput(e.target.value)}
                        placeholder="destek@example.com"
                        className="flex-1 px-4 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                      />
                      <button
                        onClick={async () => {
                          const v = supportEmailInput.trim();
                          try {
                            const r = await fetch(`${API}/system/support-email`, {
                              method: "PUT",
                              headers: { ...ADM_HEADERS, "Content-Type": "application/json" },
                              body: JSON.stringify({ supportEmail: v }),
                            });
                            if (r.ok) toast({ title: "E-posta adresi kaydedildi ✓" });
                            else toast({ title: "Kaydedilemedi", variant: "destructive" });
                          } catch {
                            toast({ title: "Bağlantı hatası", variant: "destructive" });
                          }
                        }}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                      >
                        <Save className="w-4 h-4" />
                        Kaydet
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR ve Erişim bilgileri */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-400 to-blue-500 flex items-center justify-center">
                      <QrCode className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="font-bold text-base">QR Kod</h2>
                      <p className="text-xs text-muted-foreground">Telefon ile okutarak panele girin</p>
                    </div>
                  </div>
                  <div className="flex justify-center mb-5">
                    <div className="p-4 bg-white rounded-2xl shadow-inner border border-border">
                      <QRCodeSVG value={PANEL_URL} size={180} level="H" includeMargin={false} />
                    </div>
                  </div>
                  <div className="hidden">
                    <QRCodeCanvas id="qr-canvas" value={PANEL_URL} size={512} level="H" includeMargin={true} />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={downloadQR}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-indigo-400 to-blue-500 text-white text-sm font-semibold hover:opacity-90 transition-opacity"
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
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-400 to-purple-500 flex items-center justify-center">
                      <Shield className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="font-bold text-base">Erişim Bilgileri</h2>
                      <p className="text-xs text-muted-foreground">Giriş yapma talimatları</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="rounded-xl bg-muted/50 p-4 space-y-1">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Panel Adresi</p>
                      <p className="font-mono text-xs break-all text-foreground">{PANEL_URL}</p>
                    </div>
                    <div className="rounded-xl bg-muted/50 p-4 space-y-3">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Giriş Bilgileri</p>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">Kullanıcı</span>
                        <span className="font-semibold text-sm font-mono">muratsen</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground text-xs">Şifre</span>
                        <span className="font-semibold text-sm font-mono">••••••••••</span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary/80 space-y-2">
                      <p className="font-semibold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Nasıl kullanılır?
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-xs">
                        <li>QR kodu telefon kameranızla okutun</li>
                        <li>Açılan sayfada kullanıcı adı ve şifrenizi girin</li>
                        <li>Tüm restoranları yönetebilirsiniz</li>
                      </ol>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── Restoran Ayarları ─── */}
          {activeTab === "restaurant" && (
            <div className="space-y-6">

              {/* Restoran Seçici */}
              <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-border bg-gradient-to-r from-muted/30 to-transparent flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-primary flex items-center justify-center">
                    <Building2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-sm">Restoran Seçin</h2>
                    <p className="text-xs text-muted-foreground">Seçili restoran için tüm uygulama ve panel ayarlarını yönetin</p>
                  </div>
                </div>
                <div className="p-5">
                  {restaurants.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {restaurants.map(r => (
                        <button
                          key={r.id}
                          onClick={() => setSelectedRestaurantId(r.id)}
                          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                            selectedRestaurantId === r.id
                              ? "bg-primary text-white border-primary shadow-sm shadow-primary/20"
                              : "border-border hover:border-primary/50 hover:bg-muted/50 text-foreground"
                          }`}
                        >
                          <Store className="w-4 h-4 flex-shrink-0" />
                          {r.name}
                          {selectedRestaurantId === r.id && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">Restoran bulunamadı</p>
                  )}
                </div>
              </div>

              {/* Bilgi Kutusu */}
              {selectedRestaurant && (
                <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 to-violet-500/5 px-5 py-3.5 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Palette className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      <span className="text-primary">{selectedRestaurant.name}</span> seçili
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Her bölümü ayrı ayrı açarak düzenleyebilirsiniz. Değişiklikler kaydedildiğinde ilgili uygulama bir sonraki açılışta yeni ayarları yükler.
                    </p>
                  </div>
                </div>
              )}

              {/* Accordion bölümleri */}
              {selectedRestaurantId > 0 && (
                <div className="space-y-3">
                  <ScopeAccordion key={`mobile-${selectedRestaurantId}`} scope="mobile" restaurantId={selectedRestaurantId} />
                  <ScopeAccordion key={`courier-${selectedRestaurantId}`} scope="courier-panel" restaurantId={selectedRestaurantId} />
                  <ScopeAccordion key={`admin-${selectedRestaurantId}`} scope="admin-panel" restaurantId={selectedRestaurantId} />
                  <CredentialsAccordion
                    key={`creds-${selectedRestaurantId}`}
                    restaurants={restaurants}
                    restaurantId={selectedRestaurantId}
                  />
                </div>
              )}

              {restaurants.length === 0 && (
                <div className="text-center py-16 text-muted-foreground text-sm">
                  Restoran bulunamadı
                </div>
              )}
            </div>
          )}

          {/* ─── Kimlik Kasası ─── */}
          {activeTab === "vault" && (
            <CredentialVault restaurants={restaurants} />
          )}
        </div>
      </main>
    </div>
  );
}
