import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  Store, Plus, Pencil, Trash2, AlertTriangle, Phone, MapPin, User,
  ExternalLink, LogOut, ShieldCheck, X,
  LayoutDashboard, RefreshCw, Globe, PowerOff, Power, Loader2, Settings,
  PanelLeftClose, PanelLeftOpen, BarChart3, Archive, Hash
} from "lucide-react";

const SIDEBAR_KEY = "administrator_sidebar_collapsed";

const API = "/api";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";

type Restaurant = {
  id: number;
  uniqueCode?: string | null;
  name: string;
  description: string | null;
  category: string;
  isOpen: boolean;
  isActive: boolean;
  phone1: string | null;
  phone2: string | null;
  address: string | null;
  authorizedName: string | null;
  tcNumber: string | null;
  ownerPhone: string | null;
  taxNumber: string | null;
  createdAt: string;
};

type FormData = {
  name: string;
  category: string;
  description: string;
  address: string;
  phone1: string;
  phone2: string;
  authorizedName: string;
  tcNumber: string;
  ownerPhone: string;
  taxNumber: string;
};

const EMPTY: FormData = { name: "", category: "Döner", description: "", address: "", phone1: "", phone2: "", authorizedName: "", tcNumber: "", ownerPhone: "", taxNumber: "" };

function RestaurantModal({
  mode,
  initial,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  initial?: Restaurant;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<FormData>(
    initial
      ? { name: initial.name, category: initial.category, description: initial.description ?? "", address: initial.address ?? "", phone1: initial.phone1 ?? "", phone2: initial.phone2 ?? "", authorizedName: initial.authorizedName ?? "", tcNumber: initial.tcNumber ?? "", ownerPhone: initial.ownerPhone ?? "", taxNumber: initial.taxNumber ?? "" }
      : { ...EMPTY }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const field = (key: keyof FormData, tag: "input" | "textarea" = "input") => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [key]: e.target.value })),
  });

  const save = async () => {
    if (!form.name.trim()) { setError("Restoran adı zorunludur"); return; }
    setSaving(true); setError("");
    try {
      const url = mode === "create" ? `${API}/restaurants` : `${API}/restaurants/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PUT";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) { const e = await res.json(); setError(e.error ?? "Hata"); return; }
      toast({ title: mode === "create" ? "Restoran eklendi ✓" : "Restoran güncellendi ✓" });
      onSaved();
      onClose();
    } catch { setError("Bağlantı hatası"); }
    finally { setSaving(false); }
  };

  const inputCls = "w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition";

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold">{mode === "create" ? "Yeni Restoran Ekle" : "Restoran Düzenle"}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"><X className="w-4 h-4" /></button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Restoran Adı *</label>
            <input {...field("name")} placeholder="ÇD Döner" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Kategori *</label>
            <input {...field("category")} placeholder="Döner" className={inputCls} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Açıklama</label>
            <textarea {...field("description")} placeholder="Kısa tanım..." rows={2} className={inputCls + " resize-none"} />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Adres</label>
            <input {...field("address")} placeholder="Adana Merkez..." className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Telefon 1</label>
              <input {...field("phone1")} placeholder="0322 111 22 33" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Telefon 2</label>
              <input {...field("phone2")} placeholder="0537 111 22 33" className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Yetkili Kişi Adı</label>
            <input {...field("authorizedName")} placeholder="Ad Soyad" className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">TC Kimlik No</label>
              <input {...field("tcNumber")} placeholder="12345678901" maxLength={11} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Vergi No</label>
              <input {...field("taxNumber")} placeholder="1234567890" className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">İşletme Sahibi Tlf No</label>
              <input {...field("ownerPhone")} placeholder="0532 111 22 33" className={inputCls} />
            </div>
          </div>
        </div>

        {error && <p className="mt-3 text-red-500 text-sm">{error}</p>}

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors">İptal</button>
          <button
            onClick={save}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            {saving ? "Kaydediliyor..." : mode === "create" ? "Oluştur" : "Kaydet"}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteDialog({ restaurant, onClose, onDeleted }: { restaurant: Restaurant; onClose: () => void; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`${API}/restaurants/${restaurant.id}`, { method: "DELETE" });
      if (!res.ok) { const e = await res.json(); toast({ title: e.error ?? "Silinemedi", variant: "destructive" }); return; }
      toast({ title: `"${restaurant.name}" silindi` });
      onDeleted();
      onClose();
    } catch { toast({ title: "Bağlantı hatası", variant: "destructive" }); }
    finally { setDeleting(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => !deleting && onClose()}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <div className="flex flex-col items-center text-center gap-3 mb-6">
          <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="text-lg font-bold">Restoranı Sil</h2>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">"{restaurant.name}"</span> restoranını ve tüm verilerini kalıcı olarak silmek istediğinize emin misiniz?
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={deleting} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors disabled:opacity-50">Vazgeç</button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {deleting ? "Siliniyor..." : "Evet, Sil"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleActiveDialog({ restaurant, onClose, onToggled }: { restaurant: Restaurant; onClose: () => void; onToggled: () => void }) {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const willDeactivate = restaurant.isActive;

  const handleToggle = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/restaurants/${restaurant.id}/toggle-active`, { method: "PATCH" });
      if (!res.ok) { const e = await res.json(); toast({ title: e.error ?? "İşlem başarısız", variant: "destructive" }); return; }
      toast({ title: willDeactivate ? `"${restaurant.name}" pasife alındı` : `"${restaurant.name}" aktif edildi` });
      onToggled();
      onClose();
    } catch { toast({ title: "Bağlantı hatası", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => !loading && onClose()}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6" onClick={e => e.stopPropagation()}>
        <div className="flex flex-col items-center text-center gap-3 mb-6">
          <div className={`w-14 h-14 rounded-full flex items-center justify-center ${willDeactivate ? "bg-orange-100" : "bg-green-100"}`}>
            {willDeactivate
              ? <PowerOff className="w-7 h-7 text-orange-500" />
              : <Power className="w-7 h-7 text-green-500" />
            }
          </div>
          <h2 className="text-lg font-bold">
            {willDeactivate ? "Restoranı Pasife Al" : "Restoranı Aktifleştir"}
          </h2>
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">"{restaurant.name}"</span>
            {willDeactivate
              ? " restoranı pasife alınacak. Müşteriler bu restoranı göremeyecek ve sipariş veremeyecek."
              : " restoranı tekrar aktif edilecek. Müşteriler sipariş verebilecek."
            }
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={loading} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors disabled:opacity-50">Vazgeç</button>
          <button
            onClick={handleToggle}
            disabled={loading}
            className={`flex-1 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 ${willDeactivate ? "bg-orange-500 hover:bg-orange-600" : "bg-green-500 hover:bg-green-600"}`}
          >
            {loading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : willDeactivate ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />
            }
            {loading ? "İşleniyor..." : willDeactivate ? "Pasife Al" : "Aktifleştir"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [, navigate] = useLocation();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Restaurant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Restaurant | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Restaurant | null>(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const [supportPhone, setSupportPhone] = useState(() => localStorage.getItem("adm_support_phone") ?? "");
  const { toast } = useToast();
  useEffect(() => {
    const onSt = (e: StorageEvent) => { if (e.key === "adm_support_phone") setSupportPhone(e.newValue ?? ""); };
    window.addEventListener("storage", onSt);
    return () => window.removeEventListener("storage", onSt);
  }, []);

  const toggleSidebar = () => {
    setCollapsed(prev => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  };

  const fetchRestaurants = useCallback(async () => {
    try {
      const r = await fetch(`${API}/restaurants`);
      const data = await r.json();
      setRestaurants(Array.isArray(data) ? data : []);
    } catch {
      toast({ title: "Restoranlar yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchRestaurants(); }, [fetchRestaurants]);

  const handleLogout = () => { logout(); navigate("/login"); };

  const panelLinks = (r: Restaurant) => [
    { label: "Admin", icon: "🛠️", url: `https://${PROD}/admin-panel/?restaurant=${r.id}` },
    { label: "Garson", icon: "🍽️", url: `https://${PROD}/garson-panel/?restaurant=${r.id}` },
    { label: "Kurye", icon: "🛵", url: `https://${PROD}/courier-panel/` },
    { label: "Müşteri", icon: "📱", url: `https://${PROD}/mobile/restaurant/${r.id}` },
  ];

  const activeCount = restaurants.filter(r => r.isActive).length;
  const inactiveCount = restaurants.filter(r => !r.isActive).length;

  return (
    <div className="flex min-h-screen bg-background">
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
            onClick={toggleSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0"
            title={collapsed ? "Menüyü Aç" : "Menüyü Kapat"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 px-2 py-4 space-y-1">
          <div
            title="Restoranlar"
            className={`flex items-center rounded-xl bg-sidebar-accent text-white text-sm font-medium cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <>Restoranlar <span className="ml-auto text-xs bg-primary/30 text-primary px-2 py-0.5 rounded-full font-semibold">{restaurants.length}</span></>}
          </div>
          <div
            onClick={fetchRestaurants}
            title="Yenile"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <RefreshCw className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Yenile"}
          </div>
          <div
            onClick={() => navigate("/reports")}
            title="Raporlar"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <BarChart3 className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Raporlar"}
          </div>
          <div
            onClick={() => navigate("/backup")}
            title="Yedek / Arşiv"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Archive className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Yedek / Arşiv"}
          </div>
          <div
            onClick={() => navigate("/settings")}
            title="Ayarlar"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Ayarlar"}
          </div>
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

        {supportPhone && (
          <div className="px-2 pb-2">
            <div
              title={collapsed ? `Destek: ${supportPhone}` : undefined}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-xl bg-red-900/25 border border-red-700/30 ${collapsed ? "justify-center" : ""}`}
            >
              <Phone className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="text-[9px] font-bold text-red-400/70 uppercase tracking-wider leading-none mb-0.5">Destek Hattı</p>
                  <p className="text-xs font-semibold text-red-300 truncate">{supportPhone}</p>
                </div>
              )}
            </div>
          </div>
        )}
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

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-8 transition-all duration-300`}>
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Restoran Yönetimi</h1>
              <p className="text-muted-foreground text-sm mt-1">
                Sistemdeki tüm restoranları tam yetki ile yönetin
              </p>
            </div>
            <button
              onClick={() => { setEditTarget(null); setShowModal(true); }}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Restoran Ekle
            </button>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-8">
            {[
              { label: "Toplam Restoran", value: restaurants.length, color: "bg-blue-50 border-blue-100 text-blue-700" },
              { label: "Aktif", value: activeCount, color: "bg-green-50 border-green-100 text-green-700" },
              { label: "Pasif", value: inactiveCount, color: "bg-orange-50 border-orange-100 text-orange-700" },
              { label: "Açık", value: restaurants.filter(r => r.isOpen && r.isActive).length, color: "bg-emerald-50 border-emerald-100 text-emerald-700" },
            ].map(s => (
              <div key={s.label} className={`rounded-2xl border p-5 ${s.color}`}>
                <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{s.label}</p>
                <p className="text-3xl font-bold mt-1">{s.value}</p>
              </div>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" />
              Yükleniyor...
            </div>
          ) : restaurants.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center border-2 border-dashed border-border rounded-2xl">
              <Store className="w-12 h-12 text-muted-foreground/30 mb-4" />
              <p className="font-semibold text-muted-foreground">Henüz restoran yok</p>
              <p className="text-sm text-muted-foreground/60 mt-1">Yukarıdaki butona tıklayın</p>
            </div>
          ) : (
            <div className="space-y-4">
              {restaurants.map(r => (
                <div
                  key={r.id}
                  className={`bg-card border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow ${!r.isActive ? "border-orange-200 bg-orange-50/30 dark:bg-orange-950/10 dark:border-orange-900/40 opacity-80" : "border-border"}`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${r.isActive ? "bg-primary/10" : "bg-orange-100 dark:bg-orange-900/20"}`}>
                      <Store className={`w-5 h-5 ${r.isActive ? "text-primary" : "text-orange-500"}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base">{r.name}</h3>
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground font-medium">#{r.id}</span>
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full text-muted-foreground font-medium">{r.category}</span>
                        {r.uniqueCode && (
                          <button
                            onClick={() => navigator.clipboard.writeText(r.uniqueCode!)}
                            title="Kodu kopyala"
                            className="flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors select-none"
                          >
                            <Hash className="w-2.5 h-2.5" />
                            {r.uniqueCode}
                          </button>
                        )}
                        {r.isActive ? (
                          <span className="text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                            <Power className="w-2.5 h-2.5" /> Aktif
                          </span>
                        ) : (
                          <span className="text-xs bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                            <PowerOff className="w-2.5 h-2.5" /> Pasif
                          </span>
                        )}
                        {r.isActive && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${r.isOpen ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                            {r.isOpen ? "Açık" : "Kapalı"}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                        {r.address && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="w-3 h-3" /> {r.address}
                          </span>
                        )}
                        {(r.phone1 || r.phone2) && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="w-3 h-3" /> {[r.phone1, r.phone2].filter(Boolean).join(" · ")}
                          </span>
                        )}
                        {r.authorizedName && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <User className="w-3 h-3" /> {r.authorizedName}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {panelLinks(r).map(({ label, icon, url }) => (
                          <a
                            key={label}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors no-underline"
                          >
                            <span>{icon}</span>
                            {label}
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </a>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => setToggleTarget(r)}
                        title={r.isActive ? "Pasife Al" : "Aktifleştir"}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${r.isActive ? "hover:bg-orange-50 dark:hover:bg-orange-900/20" : "hover:bg-green-50 dark:hover:bg-green-900/20"}`}
                      >
                        {r.isActive
                          ? <PowerOff className="w-4 h-4 text-orange-400" />
                          : <Power className="w-4 h-4 text-green-500" />
                        }
                      </button>
                      <button
                        onClick={() => { setEditTarget(r); setShowModal(true); }}
                        title="Düzenle"
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
                      >
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(r)}
                        title="Sil"
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {showModal && (
        <RestaurantModal
          mode={editTarget ? "edit" : "create"}
          initial={editTarget ?? undefined}
          onClose={() => { setShowModal(false); setEditTarget(null); }}
          onSaved={fetchRestaurants}
        />
      )}

      {deleteTarget && (
        <DeleteDialog
          restaurant={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={fetchRestaurants}
        />
      )}

      {toggleTarget && (
        <ToggleActiveDialog
          restaurant={toggleTarget}
          onClose={() => setToggleTarget(null)}
          onToggled={fetchRestaurants}
        />
      )}
    </div>
  );
}
