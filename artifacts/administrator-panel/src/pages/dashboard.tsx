import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  Store, Plus, Pencil, Trash2, AlertTriangle, Phone, MapPin, User,
  ExternalLink, LogOut, ShieldCheck, X,
  LayoutDashboard, RefreshCw, Globe, PowerOff, Power, Loader2, Settings,
  PanelLeftClose, PanelLeftOpen, BarChart3, Archive, Hash, Building2, TrendingUp, CheckCircle2, DoorOpen, Megaphone, Activity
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
  city: string | null;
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
  const { toast } = useToast();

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
            onClick={() => navigate("/live")}
            title="Canlı İzleme"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Activity className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Canlı İzleme"}
          </div>
          <div
            onClick={() => navigate("/announcements")}
            title="Duyurular"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Megaphone className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Duyurular"}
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
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
                <Store className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Restoran Yönetimi</h1>
                <p className="text-muted-foreground text-sm mt-0.5">
                  Sistemdeki tüm restoranları tam yetki ile yönetin
                </p>
              </div>
            </div>
            <button
              onClick={() => { setEditTarget(null); setShowModal(true); }}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-semibold text-sm hover:from-primary/90 hover:to-primary/70 transition-all shadow-md shadow-primary/25 hover:shadow-lg hover:shadow-primary/20"
            >
              <Plus className="w-4 h-4" />
              Restoran Ekle
            </button>
          </div>

          <div className="grid grid-cols-4 gap-4 mb-8">
            {[
              {
                label: "Toplam Restoran", value: restaurants.length,
                icon: Building2,
                grad: "from-blue-500 to-blue-600",
                bg: "bg-gradient-to-br from-blue-50 to-blue-100/60 dark:from-blue-950/40 dark:to-blue-900/20",
                border: "border-blue-200/60 dark:border-blue-800/40",
                text: "text-blue-700 dark:text-blue-300",
                sub: "text-blue-500/70 dark:text-blue-400/60",
              },
              {
                label: "Aktif", value: activeCount,
                icon: CheckCircle2,
                grad: "from-emerald-500 to-emerald-600",
                bg: "bg-gradient-to-br from-emerald-50 to-emerald-100/60 dark:from-emerald-950/40 dark:to-emerald-900/20",
                border: "border-emerald-200/60 dark:border-emerald-800/40",
                text: "text-emerald-700 dark:text-emerald-300",
                sub: "text-emerald-500/70 dark:text-emerald-400/60",
              },
              {
                label: "Pasif", value: inactiveCount,
                icon: PowerOff,
                grad: "from-rose-500 to-rose-600",
                bg: "bg-gradient-to-br from-rose-50 to-rose-100/60 dark:from-rose-950/40 dark:to-rose-900/20",
                border: "border-rose-200/60 dark:border-rose-800/40",
                text: "text-rose-700 dark:text-rose-300",
                sub: "text-rose-500/70 dark:text-rose-400/60",
              },
              {
                label: "Şu An Açık", value: restaurants.filter(r => r.isOpen && r.isActive).length,
                icon: DoorOpen,
                grad: "from-amber-500 to-orange-500",
                bg: "bg-gradient-to-br from-amber-50 to-orange-100/60 dark:from-amber-950/40 dark:to-orange-900/20",
                border: "border-amber-200/60 dark:border-orange-800/40",
                text: "text-amber-700 dark:text-amber-300",
                sub: "text-amber-500/70 dark:text-amber-400/60",
              },
            ].map(s => {
              const Icon = s.icon;
              return (
                <div key={s.label} className={`rounded-2xl border p-5 ${s.bg} ${s.border} flex items-center gap-4`}>
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${s.grad} flex items-center justify-center shadow-sm flex-shrink-0`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className={`text-xs font-semibold uppercase tracking-wide ${s.sub}`}>{s.label}</p>
                    <p className={`text-3xl font-bold leading-none mt-1 ${s.text}`}>{s.value}</p>
                  </div>
                </div>
              );
            })}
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
                  className={`bg-card border rounded-2xl shadow-sm hover:shadow-lg transition-all duration-200 overflow-hidden ${
                    !r.isActive
                      ? "border-rose-200/60 dark:border-rose-900/40 opacity-80"
                      : "border-border hover:border-primary/20"
                  }`}
                >
                  {/* Accent top bar */}
                  <div className={`h-1 w-full ${r.isActive ? (r.isOpen ? "bg-gradient-to-r from-emerald-400 to-emerald-600" : "bg-gradient-to-r from-slate-300 to-slate-400") : "bg-gradient-to-r from-rose-400 to-rose-500"}`} />

                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      {/* Icon avatar */}
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                        r.isActive
                          ? "bg-gradient-to-br from-primary/80 to-primary shadow-primary/20"
                          : "bg-gradient-to-br from-rose-400 to-rose-500 shadow-rose-200/40"
                      }`}>
                        <Store className="w-6 h-6 text-white" />
                      </div>

                      <div className="flex-1 min-w-0">
                        {/* Name + badges row */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base tracking-tight">{r.name}</h3>
                          <span className="text-[11px] bg-muted/80 px-2 py-0.5 rounded-full text-muted-foreground font-mono font-medium">#{r.id}</span>
                          <span className="text-[11px] bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400 px-2 py-0.5 rounded-full font-semibold">{r.category}</span>
                          {r.city && (
                            <span className="text-[11px] bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" />{r.city}
                            </span>
                          )}
                          {r.uniqueCode && (
                            <button
                              onClick={() => navigator.clipboard.writeText(r.uniqueCode!)}
                              title="Kodu kopyala"
                              className="flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 hover:bg-emerald-200 dark:hover:bg-emerald-900/50 transition-colors select-none"
                            >
                              <Hash className="w-2.5 h-2.5" />
                              {r.uniqueCode}
                            </button>
                          )}
                          {r.isActive ? (
                            <span className="text-[11px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                              <Power className="w-2.5 h-2.5" /> Aktif
                            </span>
                          ) : (
                            <span className="text-[11px] bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                              <PowerOff className="w-2.5 h-2.5" /> Pasif
                            </span>
                          )}
                          {r.isActive && (
                            <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${r.isOpen ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-slate-100 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400"}`}>
                              {r.isOpen ? "🟢 Açık" : "⚫ Kapalı"}
                            </span>
                          )}
                        </div>

                        {/* Info row */}
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                          {r.address && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="w-3 h-3 flex-shrink-0" />
                              <span className="truncate max-w-[220px]">{r.address}</span>
                            </span>
                          )}
                          {(r.phone1 || r.phone2) && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Phone className="w-3 h-3 flex-shrink-0" /> {[r.phone1, r.phone2].filter(Boolean).join(" · ")}
                            </span>
                          )}
                          {r.authorizedName && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <User className="w-3 h-3 flex-shrink-0" /> {r.authorizedName}
                            </span>
                          )}
                        </div>

                        {/* Panel links */}
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {panelLinks(r).map(({ label, icon, url }) => (
                            <a
                              key={label}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border/80 text-xs text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-all no-underline"
                            >
                              <span>{icon}</span>
                              {label}
                              <ExternalLink className="w-2.5 h-2.5 opacity-50" />
                            </a>
                          ))}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                        <button
                          onClick={() => setToggleTarget(r)}
                          title={r.isActive ? "Pasife Al" : "Aktifleştir"}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                            r.isActive
                              ? "hover:bg-rose-50 dark:hover:bg-rose-900/20"
                              : "hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
                          }`}
                        >
                          {r.isActive
                            ? <PowerOff className="w-4 h-4 text-rose-400" />
                            : <Power className="w-4 h-4 text-emerald-500" />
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
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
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
