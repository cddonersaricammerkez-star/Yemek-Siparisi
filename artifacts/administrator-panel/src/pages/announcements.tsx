import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import {
  Megaphone, Plus, Trash2, Pencil, X, Globe, Activity, Store,
  ShieldCheck, LogOut, LayoutDashboard, RefreshCw, BarChart3,
  Archive, Settings, PanelLeftClose, PanelLeftOpen, ExternalLink,
  ToggleLeft, ToggleRight, Clock
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";

const API = "/api";
const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const SIDEBAR_KEY = "administrator_sidebar_collapsed";

type Announcement = {
  id: number;
  restaurantId: number | null;
  message: string;
  isActive: boolean;
  createdAt: string;
  expiresAt: string | null;
};

type Restaurant = { id: number; name: string; isActive: boolean };

export default function AnnouncementsPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");

  const toggleSidebar = () => {
    setCollapsed(v => {
      const next = !v;
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  };

  const handleLogout = () => { logout(); navigate("/login"); };

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState({
    restaurantId: "" as string, // "" = all, "3" = specific
    message: "",
    isActive: true,
    expiresAt: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [annRes, restRes] = await Promise.all([
        fetch(`${API}/admin/announcements`),
        fetch(`${API}/restaurants`),
      ]);
      setAnnouncements(await annRes.json());
      const restData = await restRes.json();
      setRestaurants(Array.isArray(restData) ? restData : restData.restaurants ?? []);
    } catch {
      toast({ title: "Veriler yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ restaurantId: "", message: "", isActive: true, expiresAt: "" });
    setModalOpen(true);
  };

  const openEdit = (a: Announcement) => {
    setEditing(a);
    setForm({
      restaurantId: a.restaurantId !== null ? String(a.restaurantId) : "",
      message: a.message,
      isActive: a.isActive,
      expiresAt: a.expiresAt ? format(parseISO(a.expiresAt), "yyyy-MM-dd'T'HH:mm") : "",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.message.trim()) { toast({ title: "Mesaj gerekli", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = {
        restaurantId: form.restaurantId !== "" ? parseInt(form.restaurantId) : null,
        message: form.message.trim(),
        isActive: form.isActive,
        expiresAt: form.expiresAt || null,
      };
      const url = editing ? `${API}/admin/announcements/${editing.id}` : `${API}/admin/announcements`;
      const method = editing ? "PATCH" : "POST";
      await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      toast({ title: editing ? "Güncellendi" : "Duyuru oluşturuldu" });
      setModalOpen(false);
      fetchAll();
    } catch {
      toast({ title: "Kaydedilemedi", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (a: Announcement) => {
    await fetch(`${API}/admin/announcements/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !a.isActive }),
    });
    setAnnouncements(prev => prev.map(x => x.id === a.id ? { ...x, isActive: !x.isActive } : x));
  };

  const handleDelete = async (id: number) => {
    await fetch(`${API}/admin/announcements/${id}`, { method: "DELETE" });
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    setDeleteId(null);
    toast({ title: "Duyuru silindi" });
  };

  const getRestaurantName = (id: number | null) => {
    if (id === null) return null;
    return restaurants.find(r => r.id === id)?.name ?? `Restoran #${id}`;
  };

  const sidebarItem = (label: string, icon: React.ReactNode, action: () => void, active = false) => (
    <div
      onClick={action}
      title={label}
      className={`flex items-center rounded-xl text-sm cursor-pointer transition-all ${
        active
          ? "bg-sidebar-accent text-white font-medium"
          : "text-slate-400 hover:text-white hover:bg-sidebar-accent"
      } ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
    >
      <span className="flex-shrink-0">{icon}</span>
      {!collapsed && label}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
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
          <button onClick={toggleSidebar} className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0">
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        <nav className="flex-1 px-2 py-4 space-y-1">
          {sidebarItem("Restoranlar", <LayoutDashboard className="w-4 h-4" />, () => navigate("/"))}
          {sidebarItem("Canlı İzleme", <Activity className="w-4 h-4" />, () => navigate("/live"))}
          {sidebarItem("Duyurular", <Megaphone className="w-4 h-4" />, () => navigate("/announcements"), true)}
          {sidebarItem("Raporlar", <BarChart3 className="w-4 h-4" />, () => navigate("/reports"))}
          {sidebarItem("Yedek / Arşiv", <Archive className="w-4 h-4" />, () => navigate("/backup"))}
          {sidebarItem("Ayarlar", <Settings className="w-4 h-4" />, () => navigate("/settings"))}
          <a href={`https://${PROD}`} target="_blank" rel="noopener noreferrer" title="Canlı Site"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all no-underline ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Globe className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <><span>Canlı Site</span><ExternalLink className="w-3 h-3 ml-auto" /></>}
          </a>
        </nav>
        <div className="px-2 py-4 border-t border-sidebar-border">
          <button onClick={handleLogout} title="Çıkış Yap"
            className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Çıkış Yap"}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-8 transition-all duration-300`}>
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-md shadow-amber-500/20">
                <Megaphone className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">Duyurular</h1>
                <p className="text-muted-foreground text-sm mt-0.5">
                  Tüm restoranlar veya belirli restoranlar için kayan yazı duyuruları
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={fetchAll} disabled={loading}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button onClick={openAdd}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-semibold text-sm hover:from-primary/90 hover:to-primary/70 transition-all shadow-md shadow-primary/25"
              >
                <Plus className="w-4 h-4" /> Yeni Duyuru
              </button>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: "Toplam Duyuru", value: announcements.length, color: "from-blue-500 to-blue-600" },
              { label: "Aktif", value: announcements.filter(a => a.isActive).length, color: "from-emerald-500 to-emerald-600" },
              { label: "Tüm Restoranlar", value: announcements.filter(a => a.restaurantId === null).length, color: "from-amber-500 to-amber-600" },
            ].map(s => (
              <div key={s.label} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center shadow-sm`}>
                  <span className="text-white font-bold text-lg">{s.value}</span>
                </div>
                <p className="text-sm text-muted-foreground font-medium">{s.label}</p>
              </div>
            ))}
          </div>

          {/* List */}
          {loading ? (
            <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 bg-secondary/40 animate-pulse rounded-2xl" />)}</div>
          ) : announcements.length === 0 ? (
            <div className="py-20 text-center border-2 border-dashed border-border rounded-2xl">
              <Megaphone className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
              <p className="font-bold text-muted-foreground">Henüz duyuru yok</p>
              <p className="text-sm text-muted-foreground/60 mt-1">Yeni duyuru oluşturmak için "Yeni Duyuru" butonuna tıklayın.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {[...announcements].reverse().map(a => (
                <div key={a.id} className={`bg-card border rounded-2xl p-4 shadow-sm transition-all ${a.isActive ? "border-border" : "border-border/40 opacity-60"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        {a.restaurantId === null ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            <Globe className="w-3 h-3" /> Tüm Restoranlar
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                            <Store className="w-3 h-3" /> {getRestaurantName(a.restaurantId)}
                          </span>
                        )}
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                          a.isActive
                            ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                            : "bg-secondary text-muted-foreground"
                        }`}>
                          {a.isActive ? "● Aktif" : "○ Pasif"}
                        </span>
                        {a.expiresAt && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            {format(parseISO(a.expiresAt), "dd MMM yyyy HH:mm", { locale: tr })} sona erer
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">{a.message}</p>
                      <p className="text-xs text-muted-foreground mt-1.5">
                        {format(parseISO(a.createdAt), "dd MMMM yyyy, HH:mm", { locale: tr })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button onClick={() => handleToggle(a)} title={a.isActive ? "Pasife Al" : "Aktifleştir"}
                        className="p-1.5 rounded-lg transition-colors hover:bg-secondary"
                      >
                        {a.isActive
                          ? <ToggleRight className="w-5 h-5 text-emerald-500" />
                          : <ToggleLeft className="w-5 h-5 text-muted-foreground" />
                        }
                      </button>
                      <button onClick={() => openEdit(a)} title="Düzenle"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => setDeleteId(a.id)} title="Sil"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 bg-card border border-border rounded-3xl shadow-2xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
              <h2 className="text-xl font-bold">{editing ? "Duyuruyu Düzenle" : "Yeni Duyuru"}</h2>
              <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-secondary rounded-xl transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Target */}
              <div>
                <label className="text-sm font-semibold block mb-1.5">Hedef</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setForm(f => ({ ...f, restaurantId: "" }))}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                      form.restaurantId === ""
                        ? "bg-amber-50 dark:bg-amber-900/30 border-amber-300 text-amber-700 dark:text-amber-400"
                        : "border-border text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    <Globe className="w-4 h-4" /> Tüm Restoranlar
                  </button>
                  <button
                    onClick={() => setForm(f => ({ ...f, restaurantId: f.restaurantId === "" ? (restaurants[0]?.id?.toString() ?? "") : f.restaurantId }))}
                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                      form.restaurantId !== ""
                        ? "bg-blue-50 dark:bg-blue-900/30 border-blue-300 text-blue-700 dark:text-blue-400"
                        : "border-border text-muted-foreground hover:border-primary/40"
                    }`}
                  >
                    <Store className="w-4 h-4" /> Belirli Restoran
                  </button>
                </div>
              </div>

              {/* Restaurant picker */}
              {form.restaurantId !== "" && (
                <div>
                  <label className="text-sm font-semibold block mb-1">Restoran Seç</label>
                  <select
                    value={form.restaurantId}
                    onChange={e => setForm(f => ({ ...f, restaurantId: e.target.value }))}
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  >
                    {restaurants.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Message */}
              <div>
                <label className="text-sm font-semibold block mb-1">Duyuru Mesajı *</label>
                <textarea
                  value={form.message}
                  onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                  placeholder="Örn: Sistem bakım çalışması 20:00-22:00 arasında yapılacaktır."
                  rows={3}
                  maxLength={500}
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm resize-none"
                />
                <p className="text-xs text-muted-foreground text-right mt-0.5">{form.message.length}/500</p>
              </div>

              {/* Expires at */}
              <div>
                <label className="text-sm font-semibold block mb-1 text-muted-foreground">Bitiş Tarihi (opsiyonel)</label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))}
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                />
                <p className="text-xs text-muted-foreground mt-0.5">Boş bırakılırsa duyuru siz silinceye kadar yayınlanır.</p>
              </div>

              {/* Active toggle */}
              <div className="flex items-center justify-between p-3 bg-secondary/40 rounded-xl">
                <span className="text-sm font-semibold">Hemen Yayınla</span>
                <button
                  onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}
                  className={`w-11 h-6 rounded-full transition-colors relative ${form.isActive ? "bg-emerald-500" : "bg-muted"}`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all ${form.isActive ? "left-5" : "left-0.5"}`} />
                </button>
              </div>
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-border text-sm font-semibold hover:bg-secondary transition-colors"
              >İptal</button>
              <button onClick={handleSave} disabled={saving}
                className="flex-1 py-3 bg-gradient-to-r from-primary to-primary/80 text-white rounded-xl font-bold shadow-md shadow-primary/20 hover:from-primary/90 hover:to-primary/70 transition-all disabled:opacity-50 text-sm"
              >{saving ? "Kaydediliyor..." : "Kaydet"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setDeleteId(null)} />
          <div className="relative z-10 bg-card border border-border rounded-3xl shadow-2xl p-6 max-w-sm w-full">
            <h3 className="font-bold text-lg mb-2">Duyuruyu Sil</h3>
            <p className="text-muted-foreground text-sm mb-5">Bu duyuruyu silmek istediğinizden emin misiniz?</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-secondary">İptal</button>
              <button onClick={() => handleDelete(deleteId)} className="flex-1 py-2.5 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold hover:bg-destructive/90">Sil</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
