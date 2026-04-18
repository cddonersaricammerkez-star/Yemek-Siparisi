import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import {
  ShieldCheck, LogOut, LayoutDashboard, Globe,
  ExternalLink, Settings, Download, Copy, Check, QrCode,
  Smartphone, PanelLeftClose, PanelLeftOpen, BarChart3, Archive,
  Palette, KeyRound, Image, Lock, Eye, EyeOff, RefreshCw,
  Bike, Save, ChevronDown, ChevronUp, Store, Vault, Unlock, Phone, Mail,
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

const SCOPE_COLORS: Record<string, string> = {
  mobile: "emerald",
  "courier-panel": "sky",
  "admin-panel": "violet",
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
  configKey, label, hint, type = "url",
  value, onChange,
}: {
  configKey: string; label: string; hint?: string; type?: "color" | "url" | "text";
  value: string; onChange: (val: string) => void;
}) {
  if (type === "color") {
    return (
      <div>
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{label}</label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={value || "#FF5722"}
            onChange={e => onChange(e.target.value)}
            className="w-10 h-10 rounded-lg border border-border cursor-pointer p-0.5"
          />
          <input
            type="text"
            value={value || ""}
            onChange={e => onChange(e.target.value)}
            placeholder="#FF5722"
            className="flex-1 px-3 py-2 text-sm border border-border rounded-lg bg-background font-mono"
          />
          <div
            className="w-10 h-10 rounded-lg border border-border flex-shrink-0"
            style={{ backgroundColor: value || "#FF5722" }}
          />
        </div>
      </div>
    );
  }
  if (type === "text") {
    return (
      <div>
        <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{label}</label>
        {hint && <p className="text-xs text-muted-foreground mb-2">{hint}</p>}
        <input
          type="text"
          value={value || ""}
          onChange={e => onChange(e.target.value)}
          placeholder={label}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
        />
      </div>
    );
  }
  return (
    <div>
      <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{label}</label>
      {hint && <p className="text-xs text-muted-foreground mb-2">{hint}</p>}
      <input
        type="url"
        value={value || ""}
        onChange={e => onChange(e.target.value)}
        placeholder="https://..."
        className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
      />
      {value && (
        <div className="mt-2 rounded-lg overflow-hidden border border-border bg-muted/30 flex items-center justify-center h-20">
          <img
            src={value}
            alt={label}
            className="max-h-20 max-w-full object-contain"
            onError={e => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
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

  const colorMap: Record<string, string> = {
    emerald: "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400",
    sky: "bg-sky-100 dark:bg-sky-900/30 text-sky-600 dark:text-sky-400",
    violet: "bg-violet-100 dark:bg-violet-900/30 text-violet-600 dark:text-violet-400",
  };
  const color = colorMap[SCOPE_COLORS[scope]] ?? colorMap.violet;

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

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(p => !p)}
        className="w-full flex items-center justify-between px-5 py-4 bg-card hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${color}`}>
            {SCOPE_ICON_EL[scope]}
          </div>
          <div className="text-left">
            <p className="font-semibold text-sm">{SCOPE_LABELS[scope]}</p>
            <p className="text-xs text-muted-foreground">Renk, logo ve görsel özelleştirme</p>
          </div>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && (
        <div className="border-t border-border px-5 py-5 bg-card space-y-5">
          {loading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground text-sm gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              Yükleniyor...
            </div>
          ) : (
            <>
              {(SCOPE_FIELDS[scope] ?? []).map(f => (
                <ConfigField
                  key={f.key}
                  configKey={f.key}
                  label={f.label}
                  hint={f.hint}
                  type={f.type}
                  value={configs[f.key] ?? ""}
                  onChange={val => setConfigs(p => ({ ...p, [f.key]: val }))}
                />
              ))}
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? "Kaydediliyor..." : `${SCOPE_LABELS[scope]} Ayarlarını Kaydet`}
              </button>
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
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(p => !p)}
        className="w-full flex items-center justify-between px-5 py-4 bg-card hover:bg-muted/40 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
            <KeyRound className="w-5 h-5" />
          </div>
          <div className="text-left">
            <p className="font-semibold text-sm">Giriş Bilgileri</p>
            <p className="text-xs text-muted-foreground">{headerSubtitle}</p>
          </div>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>

      {open && (
        <div className="border-t border-border px-5 py-5 bg-card space-y-4">

          {/* ─── Kayıtlı Bilgiler Kartı ─── */}
          {savedCreds ? (
            <div className="rounded-xl border border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/30 p-4 space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
                <p className="text-xs font-semibold text-green-700 dark:text-green-400 uppercase tracking-wide">Kayıtlı Giriş Bilgileri</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-white dark:bg-muted/30 border border-border px-3 py-2.5">
                  <p className="text-xs text-muted-foreground mb-1">Kullanıcı Adı</p>
                  <p className="font-mono font-semibold text-sm">{savedCreds.username}</p>
                </div>
                <div className="rounded-lg bg-white dark:bg-muted/30 border border-border px-3 py-2.5">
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
            <div className="rounded-xl bg-muted/40 px-4 py-3 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Mevcut kullanıcı adı</p>
                <p className="font-mono font-semibold text-sm">{currentUser.username}</p>
                <p className="text-xs text-muted-foreground mt-0.5">Şifreyi görmek için aşağıdan güncelleyin</p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
              Bu restorana ait admin kullanıcısı bulunamadı.
            </div>
          )}

          {/* ─── Düzenleme Formu ─── */}
          <div className="pt-2 border-t border-border space-y-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              {currentUser ? "Bilgileri Güncelle" : "Yeni Kullanıcı Oluştur"}
            </p>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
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
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              {currentUser ? "Yeni Şifre" : "Şifre"} <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <input
                type={showPass ? "text" : "password"}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="En az 4 karakter"
                className="w-full px-3 py-2 pr-10 text-sm border border-border rounded-lg bg-background"
              />
              <button type="button" onClick={() => setShowPass(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Şifre Tekrar <span className="text-red-500">*</span></label>
            <input
              type={showPass ? "text" : "password"}
              value={confirmPass}
              onChange={e => setConfirmPass(e.target.value)}
              placeholder="Şifreyi tekrar girin"
              className={`w-full px-3 py-2 text-sm border rounded-lg bg-background ${confirmPass && newPassword !== confirmPass ? "border-red-400" : "border-border"}`}
            />
            {confirmPass && newPassword !== confirmPass && (
              <p className="text-xs text-red-500 mt-1">Şifreler eşleşmiyor</p>
            )}
          </div>
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !newPassword || newPassword !== confirmPass || (!currentUser && !newUsername.trim())}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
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
        <div className="bg-card border border-border rounded-2xl p-8 shadow-sm text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Vault className="w-8 h-8 text-primary" />
          </div>
          <h2 className="font-bold text-lg mb-1">
            {isSet ? "Kasa PIN'i Oluştur" : isChange ? "PIN'i Değiştir" : "Kimlik Kasası"}
          </h2>
          <p className="text-xs text-muted-foreground mb-6">
            {isSet
              ? "Kasayı korumak için bir PIN belirleyin"
              : isChange
              ? "Yeni PIN'inizi girin"
              : "Tüm giriş bilgilerine erişmek için PIN'inizi girin"}
          </p>

          <div className="space-y-3 text-left">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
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
                className="w-full px-4 py-3 text-center text-lg tracking-widest border border-border rounded-xl bg-background font-mono"
              />
            </div>
            {(isSet || isChange) && (
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">PIN Tekrar</label>
                <input
                  type="password"
                  value={confirmPin}
                  onChange={e => { setConfirmPin(e.target.value); setError(""); }}
                  onKeyDown={e => { if (e.key === "Enter") handleSetPin(); }}
                  placeholder="••••"
                  className="w-full px-4 py-3 text-center text-lg tracking-widest border border-border rounded-xl bg-background font-mono"
                />
              </div>
            )}
            {error && <p className="text-xs text-red-500 text-center">{error}</p>}
            <button
              onClick={isSet || isChange ? handleSetPin : handleUnlock}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              <Unlock className="w-4 h-4" />
              {isSet ? "PIN Oluştur & Aç" : isChange ? "PIN'i Güncelle" : "Kasayı Aç"}
            </button>
            {storedPin && !isChange && (
              <button
                onClick={() => { setMode("change"); setPin(""); setConfirmPin(""); setError(""); }}
                className="w-full text-xs text-muted-foreground hover:text-foreground transition-colors py-2"
              >
                PIN'i Değiştir
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" onClick={resetLockTimer}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Vault className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-bold text-base">Kimlik Kasası</h2>
            <p className="text-xs text-muted-foreground">Tüm restoran admin giriş bilgileri — 5 dk sonra otomatik kilitlenir</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setMode("change"); setUnlocked(false); setPin(""); setConfirmPin(""); setError(""); }}
            className="px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5" />
            PIN Değiştir
          </button>
          <button
            onClick={handleLock}
            className="px-3 py-1.5 text-xs border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            Kilitle
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="grid grid-cols-[1fr_1.2fr_1.4fr_40px] gap-0 border-b border-border bg-muted/50 px-5 py-3">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Restoran</span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Kullanıcı Adı</span>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Şifre</span>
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
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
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

      <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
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
    { key: "panel", label: "Panel Bilgileri", icon: <QrCode className="w-4 h-4" /> },
    { key: "restaurant", label: "Restoran Ayarları", icon: <Store className="w-4 h-4" /> },
    { key: "vault", label: "Kimlik Kasası", icon: <Vault className="w-4 h-4" /> },
  ] as const;

  const selectedRestaurant = restaurants.find(r => r.id === selectedRestaurantId);

  return (
    <div className="flex min-h-screen bg-background">
      <SidebarNav collapsed={collapsed} onToggle={toggleSidebar} />

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-8 transition-all duration-300`}>
        <div className="max-w-3xl mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">Ayarlar</h1>
            <p className="text-muted-foreground text-sm mt-1">Panel yapılandırması ve restoran uygulama yönetimi</p>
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
            <div className="space-y-6">
              {/* Sistem Destek Hattı + Mail */}
              <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
                {/* Telefon */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                      <Phone className="w-5 h-5 text-red-600 dark:text-red-400" />
                    </div>
                    <div>
                      <h2 className="font-bold text-base">Sistem Destek Hattı</h2>
                      <p className="text-xs text-muted-foreground">Sidebar altta görünecek destek telefon numarası</p>
                    </div>
                  </div>
                  <div className="flex-1 flex gap-2">
                    <input
                      type="tel"
                      value={supportPhoneInput}
                      onChange={e => setSupportPhoneInput(e.target.value)}
                      placeholder="0532 000 00 00"
                      className="flex-1 px-3 py-2 text-sm border border-border rounded-xl bg-secondary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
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
                          if (r.ok) toast({ title: "Destek hattı kaydedildi" });
                          else toast({ title: "Kaydedilemedi", variant: "destructive" });
                        } catch {
                          toast({ title: "Bağlantı hatası", variant: "destructive" });
                        }
                      }}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      Kaydet
                    </button>
                  </div>
                </div>

                {/* Ayırıcı */}
                <div className="border-t border-border" />

                {/* E-posta */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Mail className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <h2 className="font-bold text-base">Destek E-posta Adresi</h2>
                      <p className="text-xs text-muted-foreground">Destek hattı altında görünecek mail adresi</p>
                    </div>
                  </div>
                  <div className="flex-1 flex gap-2">
                    <input
                      type="email"
                      value={supportEmailInput}
                      onChange={e => setSupportEmailInput(e.target.value)}
                      placeholder="destek@example.com"
                      className="flex-1 px-3 py-2 text-sm border border-border rounded-xl bg-secondary focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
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
                          if (r.ok) toast({ title: "E-posta adresi kaydedildi" });
                          else toast({ title: "Kaydedilemedi", variant: "destructive" });
                        } catch {
                          toast({ title: "Bağlantı hatası", variant: "destructive" });
                        }
                      }}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      Kaydet
                    </button>
                  </div>
                </div>
              </div>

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
            </div>
          )}

          {/* ─── Restoran Ayarları ─── */}
          {activeTab === "restaurant" && (
            <div className="space-y-6">

              {/* Restoran Seçici */}
              <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Store className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base">Restoran Seçin</h2>
                    <p className="text-xs text-muted-foreground">
                      Seçili restoran için tüm uygulama ve panel ayarlarını aşağıdan yönetin
                    </p>
                  </div>
                </div>
                <select
                  value={selectedRestaurantId}
                  onChange={e => setSelectedRestaurantId(Number(e.target.value))}
                  className="w-full px-4 py-3 text-sm border border-border rounded-xl bg-background font-medium"
                >
                  {restaurants.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
                {selectedRestaurant && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span>
                      <span className="font-semibold text-foreground">{selectedRestaurant.name}</span> seçili —
                      aşağıdaki bölümleri açarak istediğiniz ayarı düzenleyin
                    </span>
                  </div>
                )}
              </div>

              {/* Bilgi kutusu */}
              <div className="rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                <Palette className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>
                  Her bölümü ayrı ayrı açarak düzenleyebilirsiniz. Değişiklikler kaydedildiğinde
                  ilgili uygulama veya panel bir sonraki açılışta yeni ayarları yükler.
                </span>
              </div>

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
