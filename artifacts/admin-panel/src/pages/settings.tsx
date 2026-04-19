import { useEffect, useState, useCallback } from "react";
import {
  Star, Users, Store, TrendingUp, RefreshCw,
  Megaphone, Save, CheckCircle, Smartphone,
  Plus, Minus, Trash2, User, X, ShieldCheck, Lock, KeyRound, Unlock, Bike, Zap, MessageCircle, Printer, Wallet, Vault,
  Moon, Sun, LayoutGrid, FolderOpen, Settings2, Loader2,
  ImageIcon, Pencil, Upload, CheckCircle2, RotateCcw,
  Copy, Share2, UtensilsCrossed, Link2, Layers, Phone,
  HardDrive, Download, AlertTriangle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/hooks/use-theme";
import { useRestaurant } from "@/context/RestaurantContext";
import { loadItemOptions, saveItemOptions, DEFAULT_ITEM_OPTIONS } from "./salon";

const API = "/api";

type Tab = "puanlama" | "kayan-yazi" | "kullanicilar" | "otomasyon" | "yazici" | "marka" | "uygulama" | "platformlar" | "yedekleme";

export const PRINTER_SETTINGS_KEY = "cdDoner_printerSettings";
export type PrinterSettings = {
  title: string;
  subtitle: string;
  address1: string;
  address2: string;
  phone: string;
  footer: string;
  paperWidth: "58mm" | "80mm";
  fontSize: "small" | "medium" | "large";
  printerEnabled: boolean;
  showDetailsDelivery: boolean;
  showDetailsAdminMasa: boolean;
  showDetailsOrdersMgmt: boolean;
};
export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = {
  title: "ÇD DÖNER",
  subtitle: "SARIÇAM MERKEZ",
  address1: "Gültepe Mah. Elifsu Uludağ Cad. No:128",
  address2: "Sarıçam / ADANA",
  phone: "0322 351 90 00 · 0537 458 90 00",
  footer: "Afiyet olsun!",
  paperWidth: "80mm",
  fontSize: "medium",
  printerEnabled: true,
  showDetailsDelivery: true,
  showDetailsAdminMasa: true,
  showDetailsOrdersMgmt: true,
};
export function loadPrinterSettings(): PrinterSettings {
  try {
    const raw = localStorage.getItem(PRINTER_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_PRINTER_SETTINGS };
    return { ...DEFAULT_PRINTER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PRINTER_SETTINGS };
  }
}

// ─── Types ───────────────────────────────────────────────────────────────────
type RatingStats = {
  average: number;
  count: number;
  distribution: Record<number, number>;
};

type CourierStat = {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  average: number;
  count: number;
  distribution: Record<number, number>;
};

type AdminUser = { id: number; username: string; restaurantId: number | null; createdAt: string };

// ─── Shared helpers ───────────────────────────────────────────────────────────
function StarDisplay({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}
        />
      ))}
    </div>
  );
}

function DistributionBar({ distribution, count }: { distribution: Record<number, number>; count: number }) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {[5, 4, 3, 2, 1].map((star) => {
        const n = distribution[star] ?? 0;
        const pct = count > 0 ? (n / count) * 100 : 0;
        return (
          <div key={star} className="flex items-center gap-2 text-xs">
            <span className="w-3 text-right text-muted-foreground font-medium">{star}</span>
            <Star size={11} className="fill-amber-400 text-amber-400 flex-shrink-0" />
            <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
              <div className="h-full bg-amber-400 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className="w-8 text-right text-muted-foreground">{n}</span>
          </div>
        );
      })}
    </div>
  );
}

function RatingCard({ title, icon: Icon, stats, color }: {
  title: string;
  icon: React.ElementType;
  stats: RatingStats | null;
  color: string;
}) {
  const avg = stats?.average ?? 0;
  const count = stats?.count ?? 0;
  return (
    <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-base text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground">{count} değerlendirme</p>
        </div>
      </div>
      {count === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Henüz değerlendirme yok</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <span className="text-5xl font-black text-foreground">{avg.toFixed(1)}</span>
            <div className="flex flex-col gap-1">
              <StarDisplay value={avg} size={18} />
              <span className="text-xs text-muted-foreground">{count} kişi puanladı</span>
            </div>
          </div>
          <DistributionBar distribution={stats!.distribution} count={count} />
        </>
      )}
    </div>
  );
}

// ─── Tab: Puanlama ────────────────────────────────────────────────────────────
type RatingComment = { id: number; rating: number; comment: string | null; displayName: string; courierInitials: string | null; createdAt: string };

function PuanlamaTab() {
  const [restaurantStats, setRestaurantStats] = useState<RatingStats | null>(null);
  const [courierStats, setCourierStats] = useState<CourierStat[]>([]);
  const [comments, setComments] = useState<RatingComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const { toast } = useToast();

  const fetchAll = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const [rsRes, couriersRes, commentsRes] = await Promise.all([
        fetch(`${API}/ratings/stats`),
        fetch(`${API}/couriers`),
        fetch(`${API}/ratings/comments`),
      ]);
      if (rsRes.ok) setRestaurantStats(await rsRes.json());
      if (commentsRes.ok) setComments(await commentsRes.json());
      if (couriersRes.ok) {
        const couriers: { id: number; firstName: string; lastName: string; phone: string }[] = await couriersRes.json();
        const list = await Promise.all(couriers.map(async (c) => {
          const res = await fetch(`${API}/courier-ratings/stats?courierId=${c.id}`);
          const stats: RatingStats = res.ok ? await res.json() : { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
          return { ...c, ...stats };
        }));
        setCourierStats(list);
      }
    } catch {}
    setLoading(false);
    setRefreshing(false);
  };

  const deleteComment = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`${API}/ratings/${id}`, { method: "DELETE" });
      if (res.ok) {
        setComments(prev => prev.filter(c => c.id !== id));
        toast({ title: "Yorum silindi", description: "Değerlendirme başarıyla kaldırıldı." });
      } else {
        toast({ title: "Hata", description: "Yorum silinemedi.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Bağlantı hatası", variant: "destructive" });
    }
    setDeletingId(null);
  };

  useEffect(() => { fetchAll(); }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <button
          onClick={() => fetchAll(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Yenile
        </button>
      </div>

      <div>
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">Restoran Puanı</h2>
        <RatingCard title="Restoran Genel Puanı" icon={Store} stats={restaurantStats} color="bg-amber-500/10 text-amber-600" />
      </div>

      <div>
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">Kurye Puanları</h2>
        {courierStats.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center text-muted-foreground text-sm">
            Henüz kurye kaydı bulunmuyor
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {courierStats.map((c) => (
              <RatingCard
                key={c.id}
                title={`${c.firstName} ${c.lastName}`}
                icon={Bike}
                stats={{ average: c.average, count: c.count, distribution: c.distribution }}
                color="bg-blue-500/10 text-blue-600"
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Müşteri Yorumları ── */}
      <div>
        <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">Müşteri Yorumları</h2>
        {comments.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center text-muted-foreground text-sm">
            Henüz yorum bulunmuyor
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {comments.map(c => (
              <div key={c.id} className="bg-card border border-border rounded-2xl p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-amber-500 text-sm font-bold">{"★".repeat(c.rating)}{"☆".repeat(5 - c.rating)}</span>
                    <span className="text-[11px] text-muted-foreground font-medium">{c.displayName}</span>
                    {c.courierInitials && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-1.5 py-0.5 rounded-md font-semibold">
                        🛵 {c.courierInitials}
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground ml-auto">
                      {new Date(c.createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>
                  {c.comment && (
                    <p className="text-sm text-foreground leading-relaxed">{c.comment}</p>
                  )}
                </div>
                <button
                  onClick={() => deleteComment(c.id)}
                  disabled={deletingId === c.id}
                  className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-40"
                  title="Yorumu sil"
                >
                  {deletingId === c.id
                    ? <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                    : <Trash2 className="w-4 h-4" />
                  }
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {(restaurantStats?.count ?? 0) > 0 && (
        <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-primary">Genel Özet</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-black text-foreground">{restaurantStats?.average.toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">Restoran Puanı</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-black text-foreground">{restaurantStats?.count}</p>
              <p className="text-xs text-muted-foreground">Toplam Değerlendirme</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-black text-foreground">
                {courierStats.length > 0
                  ? (courierStats.filter(c => c.count > 0).reduce((a, c) => a + c.average, 0) /
                      Math.max(1, courierStats.filter(c => c.count > 0).length)).toFixed(1)
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground">Ortalama Kurye Puanı</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Tab: Kayan Yazı ──────────────────────────────────────────────────────────
const SUGGESTIONS = [
  "📱 WhatsApp üzerinden bize sipariş verin!",
  "🍖 Türkiye'nin en lezzetli döneri burada!",
  "🔥 Bugün özel indirimler var — kaçırmayın!",
  "⚡ Hızlı teslimat, sıcak lezzet!",
  "🎉 Yeni ürünlerimizi denediniz mi?",
  "✅ Taze malzeme, günlük hazırlık!",
];

function KayanYaziTab() {
  const { restaurantId } = useRestaurant();
  const [marqueeText, setMarqueeText] = useState("");
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetch(`${API}/marquee-text?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => { setMarqueeText(d.marqueeText ?? ""); setInput(d.marqueeText ?? ""); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [restaurantId]);

  const save = async () => {
    if (!input.trim() || input.trim() === marqueeText) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/marquee-text`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marqueeText: input.trim(), restaurantId }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMarqueeText(data.marqueeText);
      setInput(data.marqueeText);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast({ title: "Kayan yazı güncellendi" });
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const isDirty = input.trim() !== marqueeText;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-muted-foreground">Müşteri Uygulaması Önizlemesi</span>
        </div>
        <div className="p-5">
          <div className="rounded-xl bg-[#25D366] px-5 py-3 overflow-hidden">
            <p className="text-white font-bold text-base truncate">{input.trim() || marqueeText || "—"}</p>
          </div>
          <p className="text-xs text-muted-foreground mt-2 ml-1">Gerçek uygulamada bu yazı soldan sağa doğru sürekli kayar.</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Yazıyı Düzenle</h2>
        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Kayan Yazı Metni</label>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            rows={3}
            placeholder="Kayan yazı metnini buraya girin…"
            className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary resize-none leading-relaxed"
          />
        </div>
        <div className="flex gap-2 justify-end">
          {isDirty && (
            <button
              onClick={() => setInput(marqueeText)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-secondary hover:bg-secondary/80 border border-border text-sm font-semibold rounded-xl transition-all text-muted-foreground"
            >
              <RefreshCw className="w-4 h-4" />
              Geri Al
            </button>
          )}
          <button
            onClick={save}
            disabled={saving || !isDirty || !input.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-all"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : saved ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saved ? "Kaydedildi!" : "Kaydet"}
          </button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Hızlı Öneriler</h2>
        <div className="space-y-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => setInput(s)}
              className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-950/20 ${
                input === s
                  ? "border-green-500 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400"
                  : "border-border bg-secondary/30 text-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Kullanıcılar ────────────────────────────────────────────────────────
function KullanicilarTab({ currentUserId, currentUser }: { currentUserId: number; currentUser: { id: number; username: string; restaurantId: number | null } }) {
  const { restaurantId, restaurants } = useRestaurant();
  const isSuperAdmin = currentUser.restaurantId == null;
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [newUserRestaurantId, setNewUserRestaurantId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinLoading, setPinLoading] = useState(true);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState("");

  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const all: AdminUser[] = await res.json();
        // Restoran bazlı admin yalnızca aynı restorana ait kullanıcıları görür
        setUsers(isSuperAdmin ? all : all.filter(u => u.restaurantId === currentUser.restaurantId));
      }
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, currentUser.restaurantId]);

  const fetchPinStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/cost-pin");
      if (res.ok) { const data = await res.json(); setPinEnabled(data.enabled); }
    } finally {
      setPinLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); fetchPinStatus(); }, [fetchUsers, fetchPinStatus]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (username.trim().length < 3) { setFormError("Kullanıcı adı en az 3 karakter olmalıdır."); return; }
    if (password.length < 4) { setFormError("Şifre en az 4 karakter olmalıdır."); return; }
    if (isSuperAdmin && newUserRestaurantId == null) { setFormError("Lütfen bir restoran seçin."); return; }
    setSaving(true);
    // Süper admin: seçilen restorana ekle; restoran bazlı admin: kendi restoranına ekle
    const assignedRestaurantId = isSuperAdmin ? newUserRestaurantId : currentUser.restaurantId;
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password, restaurantId: assignedRestaurantId }),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || "Bir hata oluştu."); return; }
      toast({ title: "Kullanıcı eklendi" });
      setIsModalOpen(false);
      setUsername(""); setPassword(""); setNewUserRestaurantId(null);
      fetchUsers();
    } catch {
      setFormError("Bir hata oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    if (user.id === currentUserId) { toast({ title: "Hata", description: "Kendi hesabınızı silemezsiniz.", variant: "destructive" }); return; }
    if (!confirm(`"${user.username}" kullanıcısını silmek istediğinize emin misiniz?`)) return;
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      if (!res.ok) { const d = await res.json(); toast({ title: "Hata", description: d.error, variant: "destructive" }); return; }
      toast({ title: "Kullanıcı silindi" });
      fetchUsers();
    } catch {
      toast({ title: "Hata", description: "Bir hata oluştu.", variant: "destructive" });
    }
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError("");
    if (!/^\d{5}$/.test(pinInput)) { setPinError("PIN tam olarak 5 rakamdan oluşmalıdır."); return; }
    setPinSaving(true);
    try {
      const res = await fetch("/api/admin/cost-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      if (!res.ok) { const d = await res.json(); setPinError(d.error || "Hata oluştu."); return; }
      toast({ title: "PIN kaydedildi", description: "Maliyet tablosu PIN'i güncellendi." });
      setPinEnabled(true);
      setPinModalOpen(false);
      setPinInput("");
      sessionStorage.removeItem("cost_table_unlocked");
    } catch {
      setPinError("Bir hata oluştu.");
    } finally {
      setPinSaving(false);
    }
  };

  const handleRemovePin = async () => {
    if (!confirm("Maliyet tablosu PIN korumasını kaldırmak istediğinize emin misiniz?")) return;
    try {
      await fetch("/api/admin/cost-pin", { method: "DELETE" });
      toast({ title: "PIN kaldırıldı", description: "Maliyet tablosuna şifresiz erişilebilir." });
      setPinEnabled(false);
      sessionStorage.removeItem("cost_table_unlocked");
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const formatDate = (s: string) => new Date(s).toLocaleDateString("tr-TR", { day: "2-digit", month: "long", year: "numeric" });

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <p className="text-sm text-muted-foreground">{loading ? "Yükleniyor…" : `${users.length} kullanıcı`}</p>
        <button
          onClick={() => { setFormError(""); setUsername(""); setPassword(""); setIsModalOpen(true); }}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95 text-sm"
        >
          <Plus className="w-4 h-4" />
          Yeni Kullanıcı Ekle
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-16 bg-secondary/50 animate-pulse rounded-2xl" />)}</div>
      ) : (
        <div className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-subtle">
          <table className="w-full">
            <thead>
              <tr className="bg-secondary/30">
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Kullanıcı Adı</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden md:table-cell">Eklenme Tarihi</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {users.map(user => (
                <tr key={user.id} className="group hover:bg-secondary/20 transition-colors">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                        <User className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-foreground">{user.username}</span>
                          {user.id === currentUserId && (
                            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold">Siz</span>
                          )}
                          {user.restaurantId == null && (
                            <span className="text-xs bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400 px-2 py-0.5 rounded-full font-semibold">Süper Admin</span>
                          )}
                        </div>
                        {user.restaurantId != null && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {restaurants.find(r => r.id === user.restaurantId)?.name ?? `Restoran #${user.restaurantId}`}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 hidden md:table-cell">
                    <span className="text-sm text-muted-foreground">{formatDate(user.createdAt)}</span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button
                      onClick={() => handleDelete(user)}
                      disabled={user.id === currentUserId}
                      className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title={user.id === currentUserId ? "Kendi hesabınızı silemezsiniz" : "Sil"}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-secondary/40 rounded-2xl border border-border/50 p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-foreground">Güvenlik Notu</p>
          <p className="text-xs text-muted-foreground mt-0.5">Şifreler güvenli şekilde şifrelenerek saklanır. Mevcut şifreler görüntülenemez.</p>
        </div>
      </div>

      <div className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-subtle">
        <div className="px-5 py-4 border-b border-border bg-secondary/30 flex items-center gap-2">
          <Lock className="w-4 h-4 text-orange-500" />
          <h2 className="font-bold text-foreground">Maliyet Tablosu PIN Koruması</h2>
        </div>
        <div className="p-5">
          {pinLoading ? (
            <div className="h-10 bg-secondary/50 animate-pulse rounded-xl" />
          ) : (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${pinEnabled ? "bg-green-100 dark:bg-green-900/30" : "bg-secondary"}`}>
                  {pinEnabled ? <Lock className="w-4 h-4 text-green-600 dark:text-green-400" /> : <Unlock className="w-4 h-4 text-muted-foreground" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{pinEnabled ? "PIN Koruması Aktif" : "PIN Koruması Kapalı"}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {pinEnabled ? "Maliyet tablosuna erişmek için 5 haneli PIN gereklidir." : "Maliyet tablosuna şifresiz erişilebilir."}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={() => { setPinInput(""); setPinError(""); setPinModalOpen(true); }}
                  className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-bold transition-all active:scale-95"
                >
                  <KeyRound className="w-4 h-4" />
                  {pinEnabled ? "PIN'i Değiştir" : "PIN Oluştur"}
                </button>
                {pinEnabled && (
                  <button
                    onClick={handleRemovePin}
                    className="flex items-center gap-2 px-4 py-2 border border-border hover:bg-destructive/10 hover:border-destructive/40 hover:text-destructive text-muted-foreground rounded-xl text-sm font-bold transition-all"
                  >
                    <Unlock className="w-4 h-4" />
                    Kaldır
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="bg-card w-full max-w-md rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <h2 className="text-xl font-bold">Yeni Kullanıcı Ekle</h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Kullanıcı Adı <span className="text-destructive">*</span></label>
                <input type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="örn: operator1" autoFocus
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Şifre <span className="text-destructive">*</span></label>
                <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="En az 4 karakter"
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all" />
              </div>
              {isSuperAdmin && (
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Restoran <span className="text-destructive">*</span></label>
                  <select
                    value={newUserRestaurantId ?? ""}
                    onChange={e => setNewUserRestaurantId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                  >
                    <option value="">— Restoran seçin —</option>
                    {restaurants.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
              )}
              {!isSuperAdmin && currentUser.restaurantId != null && (
                <div className="bg-secondary/40 rounded-xl px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
                  <Store className="w-4 h-4 flex-shrink-0 text-primary" />
                  <span>Bu kullanıcı kendi restoranınıza eklenecektir.</span>
                </div>
              )}
              {formError && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">{formError}</div>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">İptal</button>
                <button type="submit" disabled={saving} className="px-7 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-70">
                  {saving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setPinModalOpen(false)} />
          <div className="bg-card w-full max-w-sm rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-orange-500" />
                <h2 className="text-lg font-bold">{pinEnabled ? "PIN'i Değiştir" : "PIN Oluştur"}</h2>
              </div>
              <button onClick={() => setPinModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSetPin} className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">Maliyet tablosuna girerken sorulacak 5 haneli PIN'i belirleyin.</p>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">5 Haneli PIN <span className="text-destructive">*</span></label>
                <input type="text" inputMode="numeric" maxLength={5} value={pinInput}
                  onChange={e => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  placeholder="00000" autoFocus
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-2xl font-bold tracking-[0.5em] text-center transition-all" />
              </div>
              {pinError && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">{pinError}</div>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setPinModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">İptal</button>
                <button type="submit" disabled={pinSaving || pinInput.length !== 5}
                  className="px-7 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold shadow-md transition-all disabled:opacity-70">
                  {pinSaving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Masa Bölgesi Yapılandırması ──────────────────────────────────────────────
export const ZONE_CONFIG_KEY = "cd_masa_zone_config";
export type ZoneId = "salon" | "ustKat" | "bahce";
export const ZONE_LABELS: Record<ZoneId, string> = { salon: "Salon", ustKat: "Üst Kat", bahce: "Bahçe" };
export interface ZoneConfig { enabled: boolean; count: number; }
export interface MasaZoneConfig { salon: ZoneConfig; ustKat: ZoneConfig; bahce: ZoneConfig; }
const DEFAULT_ZONE_CONFIG: MasaZoneConfig = {
  salon:  { enabled: true,  count: 20 },
  ustKat: { enabled: false, count: 10 },
  bahce:  { enabled: false, count: 8  },
};
export function loadZoneConfig(): MasaZoneConfig {
  try {
    const raw = localStorage.getItem(ZONE_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_ZONE_CONFIG };
    const p = JSON.parse(raw);
    return {
      salon:  { ...DEFAULT_ZONE_CONFIG.salon,  ...p.salon  },
      ustKat: { ...DEFAULT_ZONE_CONFIG.ustKat, ...p.ustKat },
      bahce:  { ...DEFAULT_ZONE_CONFIG.bahce,  ...p.bahce  },
    };
  } catch { return { ...DEFAULT_ZONE_CONFIG }; }
}
export function saveZoneConfig(cfg: MasaZoneConfig) {
  localStorage.setItem(ZONE_CONFIG_KEY, JSON.stringify(cfg));
}

// ─── Tab: Otomasyon ───────────────────────────────────────────────────────────
function ToggleSwitch({ checked, onChange, disabled }: { checked: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onChange}
      disabled={disabled}
      className={`relative inline-flex h-8 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:opacity-60 ${checked ? "bg-green-500" : "bg-secondary"}`}
      role="switch"
      aria-checked={checked}
    >
      <span className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${checked ? "translate-x-6" : "translate-x-0"}`} />
    </button>
  );
}

const ORDER_DELETE_KEY = "cd_order_delete_enabled";
export const MASA_DUZEN_KEY = "cd_masa_duzen_enabled";

function OtomasyonTab() {
  const { restaurantId } = useRestaurant();
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();
  const [autoApprove, setAutoApprove] = useState(false);
  const [messagingEnabled, setMessagingEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [savingAuto, setSavingAuto] = useState(false);
  const [savingMsg, setSavingMsg] = useState(false);

  const [deleteEnabled, setDeleteEnabled] = useState(() => localStorage.getItem(ORDER_DELETE_KEY) === "1");
  const [showDeletePwModal, setShowDeletePwModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deletePwError, setDeletePwError] = useState("");
  const [deletePwSaving, setDeletePwSaving] = useState(false);

  const [masaDuzenEnabled, setMasaDuzenEnabled] = useState(() => localStorage.getItem(MASA_DUZEN_KEY) === "1");
  const [showMasaDuzenPwModal, setShowMasaDuzenPwModal] = useState(false);
  const [masaDuzenPassword, setMasaDuzenPassword] = useState("");
  const [masaDuzenPwError, setMasaDuzenPwError] = useState("");
  const [masaDuzenPwSaving, setMasaDuzenPwSaving] = useState(false);

  const [zoneConfig, setZoneConfig] = useState<MasaZoneConfig>(loadZoneConfig);
  const updateZone = (zoneId: ZoneId, patch: Partial<ZoneConfig>) => {
    const next = { ...zoneConfig, [zoneId]: { ...zoneConfig[zoneId], ...patch } };
    setZoneConfig(next);
    saveZoneConfig(next);
  };

  const [collectionPinEnabled, setCollectionPinEnabled] = useState(false);
  const [collectionPinLoading, setCollectionPinLoading] = useState(true);
  const [collectionPinModalOpen, setCollectionPinModalOpen] = useState(false);
  const [collectionPinInput, setCollectionPinInput] = useState("");
  const [collectionPinSaving, setCollectionPinSaving] = useState(false);
  const [collectionPinError, setCollectionPinError] = useState("");

  const [kasaPinEnabled, setKasaPinEnabled] = useState(false);
  const [kasaPinLoading, setKasaPinLoading] = useState(true);
  const [kasaPinModalOpen, setKasaPinModalOpen] = useState(false);
  const [kasaPinInput, setKasaPinInput] = useState("");
  const [kasaPinSaving, setKasaPinSaving] = useState(false);
  const [kasaPinError, setKasaPinError] = useState("");

  const [showBrandPwPanel, setShowBrandPwPanel] = useState(false);
  const [brandPassword, setBrandPassword] = useState("");
  const [brandPwError, setBrandPwError] = useState("");
  const [brandPwSaving, setBrandPwSaving] = useState(false);
  const [brandUnlocked, setBrandUnlocked] = useState(false);
  const [brandNameInput, setBrandNameInput] = useState(() => localStorage.getItem("cd_app_name") || "");
  const [brandLogoPreview, setBrandLogoPreview] = useState<string | null>(() => localStorage.getItem("cd_logo_url") || null);
  const [brandSaving, setBrandSaving] = useState(false);

  useEffect(() => {
    fetch(`${API}/restaurant-status?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => {
        setAutoApprove(d.autoApprove ?? false);
        setMessagingEnabled(d.messagingEnabled ?? true);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    fetch(`${API}/admin/collection-pin`)
      .then(r => r.json())
      .then(d => { setCollectionPinEnabled(d.enabled ?? false); })
      .catch(() => {})
      .finally(() => setCollectionPinLoading(false));

    fetch(`${API}/admin/kasa/pin?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => { setKasaPinEnabled(!!d.pin); })
      .catch(() => {})
      .finally(() => setKasaPinLoading(false));
  }, [restaurantId]);

  const handleSetCollectionPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCollectionPinError("");
    if (collectionPinInput.trim().length < 4) { setCollectionPinError("Şifre en az 4 karakter olmalıdır."); return; }
    setCollectionPinSaving(true);
    try {
      const res = await fetch(`${API}/admin/collection-pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: collectionPinInput.trim() }),
      });
      if (!res.ok) { const d = await res.json(); setCollectionPinError(d.error || "Hata oluştu."); return; }
      toast({ title: "Tahsilat şifresi kaydedildi" });
      setCollectionPinEnabled(true);
      setCollectionPinModalOpen(false);
      setCollectionPinInput("");
    } catch {
      setCollectionPinError("Bir hata oluştu.");
    } finally {
      setCollectionPinSaving(false);
    }
  };

  const handleRemoveCollectionPin = async () => {
    if (!confirm("Tahsilat güvenlik şifresini kaldırmak istediğinize emin misiniz?")) return;
    try {
      await fetch(`${API}/admin/collection-pin`, { method: "DELETE" });
      toast({ title: "Tahsilat şifresi kaldırıldı" });
      setCollectionPinEnabled(false);
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleSetKasaPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setKasaPinError("");
    if (kasaPinInput.trim().length < 4) { setKasaPinError("PIN en az 4 karakter olmalıdır."); return; }
    setKasaPinSaving(true);
    try {
      const res = await fetch(`${API}/admin/kasa/pin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, pin: kasaPinInput.trim() }),
      });
      if (!res.ok) { const d = await res.json(); setKasaPinError(d.error || "Hata oluştu."); return; }
      toast({ title: kasaPinEnabled ? "Kasa PIN güncellendi" : "Kasa PIN oluşturuldu" });
      setKasaPinEnabled(true);
      setKasaPinModalOpen(false);
      setKasaPinInput("");
    } catch {
      setKasaPinError("Bir hata oluştu.");
    } finally {
      setKasaPinSaving(false);
    }
  };

  const handleRemoveKasaPin = async () => {
    if (!confirm("Kasa PIN'ini kaldırmak istediğinize emin misiniz? Kasa erişimi PIN'siz olacak.")) return;
    try {
      await fetch(`${API}/admin/kasa/pin?restaurantId=${restaurantId}`, { method: "DELETE" });
      toast({ title: "Kasa PIN kaldırıldı" });
      setKasaPinEnabled(false);
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const toggleAutoApprove = async () => {
    const next = !autoApprove;
    setSavingAuto(true);
    try {
      const res = await fetch(`${API}/restaurant-status/auto-approve`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ autoApprove: next, restaurantId }),
      });
      if (!res.ok) throw new Error();
      setAutoApprove(next);
      toast({ title: next ? "Otomatik onay aktif" : "Otomatik onay devre dışı" });
    } catch {
      toast({ title: "Kaydedilemedi", variant: "destructive" });
    } finally {
      setSavingAuto(false);
    }
  };

  const handleDeleteToggle = () => {
    if (deleteEnabled) {
      localStorage.removeItem(ORDER_DELETE_KEY);
      setDeleteEnabled(false);
      toast({ title: "Sipariş silme devre dışı bırakıldı" });
    } else {
      setDeletePassword("");
      setDeletePwError("");
      setShowDeletePwModal(true);
    }
  };

  const handleDeletePwConfirm = async () => {
    if (!deletePassword.trim()) { setDeletePwError("Şifre boş olamaz."); return; }
    setDeletePwSaving(true);
    setDeletePwError("");
    try {
      const stored = localStorage.getItem("cd_admin_user");
      const user = stored ? JSON.parse(stored) : null;
      const res = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user?.username ?? "", password: deletePassword }),
      });
      if (!res.ok) { setDeletePwError("Şifre hatalı."); return; }
      localStorage.setItem(ORDER_DELETE_KEY, "1");
      setDeleteEnabled(true);
      setShowDeletePwModal(false);
      toast({ title: "Sipariş silme aktif" });
    } catch {
      setDeletePwError("Bağlantı hatası. Tekrar deneyin.");
    } finally {
      setDeletePwSaving(false);
    }
  };

  const handleMasaDuzenToggle = () => {
    if (masaDuzenEnabled) {
      localStorage.removeItem(MASA_DUZEN_KEY);
      setMasaDuzenEnabled(false);
      toast({ title: "Masa düzeni modu devre dışı" });
    } else {
      setMasaDuzenPassword("");
      setMasaDuzenPwError("");
      setShowMasaDuzenPwModal(true);
    }
  };

  const handleMasaDuzenPwConfirm = async () => {
    if (!masaDuzenPassword.trim()) { setMasaDuzenPwError("Şifre boş olamaz."); return; }
    setMasaDuzenPwSaving(true);
    setMasaDuzenPwError("");
    try {
      const stored = localStorage.getItem("cd_admin_user");
      const user = stored ? JSON.parse(stored) : null;
      const res = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user?.username ?? "", password: masaDuzenPassword }),
      });
      if (!res.ok) { setMasaDuzenPwError("Şifre hatalı."); return; }
      localStorage.setItem(MASA_DUZEN_KEY, "1");
      setMasaDuzenEnabled(true);
      setShowMasaDuzenPwModal(false);
      toast({ title: "Masa düzeni modu aktif", description: "Salon ekranında masalar üzerinde tam kontrol sağlanabilir." });
    } catch {
      setMasaDuzenPwError("Bağlantı hatası. Tekrar deneyin.");
    } finally {
      setMasaDuzenPwSaving(false);
    }
  };

  const handleBrandPwConfirm = async () => {
    if (!brandPassword.trim()) { setBrandPwError("Şifre boş olamaz."); return; }
    setBrandPwSaving(true);
    setBrandPwError("");
    try {
      const stored = localStorage.getItem("cd_admin_user");
      const user = stored ? JSON.parse(stored) : null;
      const res = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user?.username ?? "", password: brandPassword }),
      });
      if (!res.ok) { setBrandPwError("Şifre hatalı."); return; }
      setBrandUnlocked(true);
      setShowBrandPwPanel(false);
      setBrandPassword("");
    } catch {
      setBrandPwError("Bağlantı hatası. Tekrar deneyin.");
    } finally {
      setBrandPwSaving(false);
    }
  };

  const handleBrandSave = () => {
    setBrandSaving(true);
    const name = brandNameInput.trim();
    if (name) localStorage.setItem("cd_app_name", name);
    else localStorage.removeItem("cd_app_name");
    if (brandLogoPreview) localStorage.setItem("cd_logo_url", brandLogoPreview);
    else localStorage.removeItem("cd_logo_url");
    window.dispatchEvent(new Event("cd_brand_changed"));
    setBrandSaving(false);
    setBrandUnlocked(false);
    toast({ title: "Görünüm güncellendi", description: "Bu cihazda görünüm değişti. Resmi logo/isim değişikliği için administrator panelini kullanın." });
  };

  const handleBrandReset = () => {
    if (!confirm("Logo ve ismi varsayılana döndürmek istediğinizden emin misiniz?")) return;
    localStorage.removeItem("cd_app_name");
    localStorage.removeItem("cd_logo_url");
    setBrandNameInput("");
    setBrandLogoPreview(null);
    window.dispatchEvent(new Event("cd_brand_changed"));
    setBrandUnlocked(false);
    toast({ title: "Varsayılana döndürüldü" });
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) { toast({ title: "Logo çok büyük", description: "Lütfen 500 KB'tan küçük bir dosya seçin.", variant: "destructive" }); return; }
    const reader = new FileReader();
    reader.onload = ev => { setBrandLogoPreview(ev.target?.result as string); };
    reader.readAsDataURL(file);
  };

  const toggleMessaging = async () => {
    const next = !messagingEnabled;
    setSavingMsg(true);
    try {
      const res = await fetch(`${API}/restaurant-status/messaging`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messagingEnabled: next, restaurantId }),
      });
      if (!res.ok) throw new Error();
      setMessagingEnabled(next);
      toast({ title: next ? "Müşteri mesajlaşması aktif" : "Müşteri mesajlaşması devre dışı" });
    } catch {
      toast({ title: "Kaydedilemedi", variant: "destructive" });
    } finally {
      setSavingMsg(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Müşteri Mesajlaşması */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${messagingEnabled ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" : "bg-secondary text-muted-foreground"}`}>
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Müşteri Mesajlaşması</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Açık olduğunda sipariş kartlarında mesaj ikonu görünür. Admin ve müşteri sipariş bazlı yazışabilir.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${messagingEnabled ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${messagingEnabled ? "bg-blue-500" : "bg-muted-foreground/40"}`} />
                {messagingEnabled ? "Aktif — Mesajlaşma açık" : "Devre dışı"}
              </div>
            </div>
          </div>
          <ToggleSwitch checked={messagingEnabled} onChange={toggleMessaging} disabled={savingMsg} />
        </div>
      </div>

      {/* Otomatik Sipariş Onayı */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${autoApprove ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" : "bg-secondary text-muted-foreground"}`}>
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Otomatik Sipariş Onayı</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Açık olduğunda yeni siparişler <strong>3 saniye</strong> sonra otomatik onaylanır, <strong>30 dakika</strong> teslimat süresi atanır ve yazıcıya gönderilir. Kurye ataması yapılmaz.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${autoApprove ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${autoApprove ? "bg-green-500" : "bg-muted-foreground/40"}`} />
                {autoApprove ? "Aktif — Otomatik onaylıyor" : "Devre dışı"}
              </div>
            </div>
          </div>
          <ToggleSwitch checked={autoApprove} onChange={toggleAutoApprove} disabled={savingAuto} />
        </div>

        {autoApprove && (
          <div className="mt-5 pt-5 border-t border-border">
            <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-xl p-4">
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Otomatik onay çalışıyor</p>
                <p className="mt-0.5 text-amber-700 dark:text-amber-400">Admin paneli açık olduğunda gelen siparişler otomatik olarak yazdırılır. Kurye atama ve teslimat takibi manuel olarak yapılmalıdır.</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tahsilat Güvenlik Şifresi */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${collectionPinEnabled ? "bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400" : "bg-secondary text-muted-foreground"}`}>
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Tahsilat Güvenlik Şifresi</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Aktif olduğunda kurye panelinde tahsilat kaydı yapılmadan önce bu şifrenin girilmesi zorunlu olur.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${collectionPinEnabled ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${collectionPinEnabled ? "bg-orange-500" : "bg-muted-foreground/40"}`} />
                {collectionPinEnabled ? "Aktif — Şifre koruması açık" : "Devre dışı — Şifresiz tahsilat"}
              </div>
            </div>
          </div>
          {collectionPinLoading ? (
            <div className="w-24 h-9 bg-secondary/50 animate-pulse rounded-xl flex-shrink-0" />
          ) : (
            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={() => { setCollectionPinInput(""); setCollectionPinError(""); setCollectionPinModalOpen(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-bold transition-all active:scale-95"
              >
                <KeyRound className="w-4 h-4" />
                {collectionPinEnabled ? "Şifreyi Değiştir" : "Şifre Oluştur"}
              </button>
              {collectionPinEnabled && (
                <button
                  onClick={handleRemoveCollectionPin}
                  className="flex items-center gap-2 px-4 py-2 border border-border hover:bg-destructive/10 hover:border-destructive/40 hover:text-destructive text-muted-foreground rounded-xl text-sm font-bold transition-all"
                >
                  <Unlock className="w-4 h-4" />
                  Kaldır
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tahsilat PIN Modal */}
      {collectionPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setCollectionPinModalOpen(false)} />
          <div className="bg-card w-full max-w-sm rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-orange-500" />
                <h2 className="text-lg font-bold">{collectionPinEnabled ? "Şifreyi Değiştir" : "Tahsilat Şifresi Oluştur"}</h2>
              </div>
              <button onClick={() => setCollectionPinModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSetCollectionPin} className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">Kurye panelinde tahsilat kaydı sırasında sorulacak şifreyi belirleyin (en az 4 karakter).</p>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Şifre <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  value={collectionPinInput}
                  onChange={e => setCollectionPinInput(e.target.value)}
                  placeholder="En az 4 karakter"
                  autoFocus
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-lg font-bold tracking-widest text-center transition-all"
                />
              </div>
              {collectionPinError && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">{collectionPinError}</div>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setCollectionPinModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">İptal</button>
                <button type="submit" disabled={collectionPinSaving || collectionPinInput.trim().length < 4}
                  className="px-7 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold shadow-md transition-all disabled:opacity-70">
                  {collectionPinSaving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Kasa PIN */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${kasaPinEnabled ? "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" : "bg-secondary text-muted-foreground"}`}>
              <Vault className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Kasa PIN</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Kasa sayfasına erişimi korumak için PIN belirleyin. PIN buradan oluşturulur ve değiştirilebilir.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${kasaPinEnabled ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${kasaPinEnabled ? "bg-amber-500" : "bg-muted-foreground/40"}`} />
                {kasaPinEnabled ? "Aktif — Kasa PIN korumalı" : "Devre dışı — PIN belirlenmemiş"}
              </div>
            </div>
          </div>
          {kasaPinLoading ? (
            <div className="w-24 h-9 bg-secondary/50 animate-pulse rounded-xl flex-shrink-0" />
          ) : (
            <div className="flex gap-2 flex-shrink-0">
              <button
                onClick={() => { setKasaPinInput(""); setKasaPinError(""); setKasaPinModalOpen(true); }}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold transition-all active:scale-95"
              >
                <KeyRound className="w-4 h-4" />
                {kasaPinEnabled ? "PIN Değiştir" : "PIN Oluştur"}
              </button>
              {kasaPinEnabled && (
                <button
                  onClick={handleRemoveKasaPin}
                  className="flex items-center gap-2 px-4 py-2 border border-border hover:bg-destructive/10 hover:border-destructive/40 hover:text-destructive text-muted-foreground rounded-xl text-sm font-bold transition-all"
                >
                  <Unlock className="w-4 h-4" />
                  Kaldır
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Kasa PIN Modal */}
      {kasaPinModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setKasaPinModalOpen(false)} />
          <div className="bg-card w-full max-w-sm rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <div className="flex items-center gap-2">
                <Vault className="w-4 h-4 text-amber-500" />
                <h2 className="text-lg font-bold">{kasaPinEnabled ? "Kasa PIN Değiştir" : "Kasa PIN Oluştur"}</h2>
              </div>
              <button onClick={() => setKasaPinModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSetKasaPin} className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">Kasa sayfasına girişte sorulacak PIN'i belirleyin (en az 4 karakter).</p>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">PIN <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  value={kasaPinInput}
                  onChange={e => setKasaPinInput(e.target.value)}
                  placeholder="En az 4 karakter"
                  autoFocus
                  maxLength={8}
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400 text-lg font-bold tracking-widest text-center transition-all"
                />
              </div>
              {kasaPinError && <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">{kasaPinError}</div>}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setKasaPinModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">İptal</button>
                <button type="submit" disabled={kasaPinSaving || kasaPinInput.trim().length < 4}
                  className="px-7 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold shadow-md transition-all disabled:opacity-70">
                  {kasaPinSaving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sipariş Silme */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${deleteEnabled ? "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" : "bg-secondary text-muted-foreground"}`}>
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Sipariş Silme</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Aktif olduğunda sipariş ekranında her siparişin yanında <strong>kalıcı silme</strong> butonu görünür. Aktifleştirmek için yönetici şifresi gereklidir.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${deleteEnabled ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${deleteEnabled ? "bg-red-500" : "bg-muted-foreground/40"}`} />
                {deleteEnabled ? "Aktif — Silme butonu görünür" : "Devre dışı"}
              </div>
            </div>
          </div>
          <ToggleSwitch checked={deleteEnabled} onChange={handleDeleteToggle} />
        </div>

        {showDeletePwModal && (
          <div className="mt-5 pt-5 border-t border-border">
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-red-600 dark:text-red-400" />
                <p className="text-sm font-semibold text-red-800 dark:text-red-300">Aktifleştirmek için yönetici şifrenizi girin</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={deletePassword}
                  onChange={e => { setDeletePassword(e.target.value); setDeletePwError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleDeletePwConfirm()}
                  placeholder="Şifreniz"
                  className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
                  autoFocus
                />
                <button
                  onClick={handleDeletePwConfirm}
                  disabled={deletePwSaving}
                  className="h-9 px-4 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5"
                >
                  {deletePwSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <><Lock className="w-3.5 h-3.5" /> Onayla</>}
                </button>
                <button
                  onClick={() => setShowDeletePwModal(false)}
                  className="h-9 w-9 rounded-lg border border-border bg-secondary/50 hover:bg-secondary flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              {deletePwError && <p className="mt-2 text-xs text-red-600 dark:text-red-400 font-medium">{deletePwError}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Masa Düzeni */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${masaDuzenEnabled ? "bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400" : "bg-secondary text-muted-foreground"}`}>
              <LayoutGrid className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Masa Düzeni</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Aktif olduğunda salon ekranında masalar üzerinde <strong>silme, iptal ve düzenleme</strong> işlemleri tam yetkiyle yapılabilir. Geçmiş kayıtlar silinebilir. Aktifleştirmek için yönetici şifresi gereklidir.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${masaDuzenEnabled ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300" : "bg-secondary text-muted-foreground"}`}>
                <span className={`w-2 h-2 rounded-full ${masaDuzenEnabled ? "bg-violet-500" : "bg-muted-foreground/40"}`} />
                {masaDuzenEnabled ? "Aktif — Tam düzenleme yetkisi" : "Devre dışı"}
              </div>
            </div>
          </div>
          <ToggleSwitch checked={masaDuzenEnabled} onChange={handleMasaDuzenToggle} />
        </div>

        {showMasaDuzenPwModal && (
          <div className="mt-5 pt-5 border-t border-border">
            <div className="bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800/40 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <p className="text-sm font-semibold text-violet-800 dark:text-violet-300">Aktifleştirmek için yönetici şifrenizi girin</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={masaDuzenPassword}
                  onChange={e => { setMasaDuzenPassword(e.target.value); setMasaDuzenPwError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleMasaDuzenPwConfirm()}
                  placeholder="Şifreniz"
                  className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  autoFocus
                />
                <button
                  onClick={handleMasaDuzenPwConfirm}
                  disabled={masaDuzenPwSaving}
                  className="h-9 px-4 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5"
                >
                  {masaDuzenPwSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <><Lock className="w-3.5 h-3.5" /> Onayla</>}
                </button>
                <button
                  onClick={() => setShowMasaDuzenPwModal(false)}
                  className="h-9 w-9 rounded-lg border border-border bg-secondary/50 hover:bg-secondary flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              {masaDuzenPwError && <p className="mt-2 text-xs text-red-600 dark:text-red-400 font-medium">{masaDuzenPwError}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Masa Sayısı & Bölgeler */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-foreground">Masa Sayısı & Bölgeler</h3>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
              Her bölgenin masa sayısını ayarlayın. Devre dışı bırakılan bölgeler salon ekranında görünmez.
            </p>
          </div>
        </div>
        <div className="space-y-3">
          {(["salon", "ustKat", "bahce"] as ZoneId[]).map(zoneId => {
            const cfg = zoneConfig[zoneId];
            const isSalon = zoneId === "salon";
            const isActive = cfg.enabled;
            return (
              <div
                key={zoneId}
                className={`flex items-center justify-between gap-4 px-4 py-3 rounded-xl border transition-all ${isActive ? "border-primary/30 bg-primary/5" : "border-border bg-secondary/30"}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isSalon ? (
                    <div className="w-14 h-8 rounded-full bg-green-500 flex items-center justify-end pr-0.5 flex-shrink-0">
                      <span className="w-7 h-7 bg-white rounded-full shadow-lg block" />
                    </div>
                  ) : (
                    <ToggleSwitch checked={cfg.enabled} onChange={() => updateZone(zoneId, { enabled: !cfg.enabled })} />
                  )}
                  <div>
                    <span className="font-semibold text-sm text-foreground">{ZONE_LABELS[zoneId]}</span>
                    {isSalon && <span className="text-xs text-muted-foreground ml-1.5">(her zaman aktif)</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => updateZone(zoneId, { count: Math.max(1, cfg.count - 1) })}
                    disabled={!isActive && !isSalon}
                    className="w-8 h-8 rounded-lg border border-border bg-background hover:bg-secondary flex items-center justify-center transition-colors disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-10 text-center font-bold text-lg tabular-nums text-foreground">{cfg.count}</span>
                  <button
                    onClick={() => updateZone(zoneId, { count: Math.min(50, cfg.count + 1) })}
                    disabled={!isActive && !isSalon}
                    className="w-8 h-8 rounded-lg border border-border bg-background hover:bg-secondary flex items-center justify-center transition-colors disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs text-muted-foreground ml-0.5">masa</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Uygulama Görünümü */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-primary/10 text-primary">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Uygulama Görünümü</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Sidebar'da görünen uygulama adını ve logosunu özelleştirin. Değiştirmek için yönetici şifresi gereklidir.
              </p>
              <div className="mt-3 flex items-center gap-3">
                <img
                  src={brandLogoPreview || `${import.meta.env.BASE_URL}logo.png`}
                  alt="logo"
                  className="w-8 h-8 object-contain rounded-lg border border-border bg-secondary/30"
                  onError={e => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}logo.png`; }}
                />
                <span className="text-sm font-semibold text-foreground">{brandNameInput || "ÇD-GO"}</span>
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              setBrandUnlocked(false);
              setBrandPassword("");
              setBrandPwError("");
              setShowBrandPwPanel(true);
            }}
            className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold transition-all active:scale-95"
          >
            <Pencil className="w-4 h-4" />
            Düzenle
          </button>
        </div>

        {showBrandPwPanel && !brandUnlocked && (
          <div className="mt-5 pt-5 border-t border-border">
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Lock className="w-4 h-4 text-primary" />
                <p className="text-sm font-semibold text-foreground">Düzenlemeyi açmak için yönetici şifrenizi girin</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={brandPassword}
                  onChange={e => { setBrandPassword(e.target.value); setBrandPwError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleBrandPwConfirm()}
                  placeholder="Yönetici şifrenizi yazın"
                  className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  autoComplete="new-password"
                  autoFocus
                />
                <button
                  onClick={handleBrandPwConfirm}
                  disabled={brandPwSaving}
                  className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5"
                >
                  {brandPwSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <><Lock className="w-3.5 h-3.5" /> Onayla</>}
                </button>
                <button
                  onClick={() => setShowBrandPwPanel(false)}
                  className="h-9 w-9 rounded-lg border border-border bg-secondary/50 hover:bg-secondary flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              {brandPwError && <p className="mt-2 text-xs text-red-600 dark:text-red-400 font-medium">{brandPwError}</p>}
            </div>
          </div>
        )}

        {brandUnlocked && (
          <div className="mt-5 pt-5 border-t border-border space-y-5">
            {/* Logo */}
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Logo</label>
              <div className="flex items-center gap-4">
                <img
                  src={brandLogoPreview || `${import.meta.env.BASE_URL}logo.png`}
                  alt="logo önizleme"
                  className="w-14 h-14 object-contain rounded-xl border-2 border-border bg-secondary/30 p-1"
                  onError={e => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}logo.png`; }}
                />
                <div className="flex-1 space-y-2">
                  <label className="flex items-center gap-2 px-4 py-2.5 bg-secondary hover:bg-secondary/80 border border-border rounded-xl text-sm font-medium cursor-pointer transition-colors w-fit">
                    <Upload className="w-4 h-4" />
                    Dosyadan Yükle (maks 500 KB)
                    <input type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
                  </label>
                  {brandLogoPreview && (
                    <button
                      onClick={() => setBrandLogoPreview(null)}
                      className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="w-3.5 h-3.5" /> Özel logoyu kaldır (varsayılana dön)
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* İsim */}
            <div>
              <label className="block text-sm font-semibold text-foreground mb-2">Uygulama Adı</label>
              <input
                type="text"
                value={brandNameInput}
                onChange={e => setBrandNameInput(e.target.value)}
                placeholder="Varsayılan: ÇD-GO"
                maxLength={30}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              <p className="text-xs text-muted-foreground mt-1.5">Boş bırakırsanız varsayılan "ÇD-GO" kullanılır.</p>
            </div>

            {/* Butonlar */}
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleBrandSave}
                disabled={brandSaving}
                className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl text-sm font-bold transition-all disabled:opacity-60"
              >
                {brandSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Kaydet
              </button>
              <button
                onClick={handleBrandReset}
                className="flex items-center gap-2 px-4 py-2.5 border border-border hover:border-destructive/40 hover:text-destructive text-muted-foreground rounded-xl text-sm font-medium transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Varsayılana Dön
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Görünüm Modu */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400" : "bg-amber-100 text-amber-600"}`}>
              {isDark ? <Moon className="w-6 h-6" /> : <Sun className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="font-bold text-lg text-foreground">Görünüm Modu</h3>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed max-w-md">
                Paneli koyu (gece) veya açık (gündüz) tema olarak kullanın. Tercih tarayıcıya kaydedilir.
              </p>
              <div className={`mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold ${isDark ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" : "bg-amber-100 text-amber-700"}`}>
                <span className={`w-2 h-2 rounded-full ${isDark ? "bg-indigo-500" : "bg-amber-500"}`} />
                {isDark ? "Koyu Mod — Aktif" : "Açık Mod — Aktif"}
              </div>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className={`relative flex-shrink-0 w-14 h-8 rounded-full transition-colors duration-300 focus:outline-none ${isDark ? "bg-indigo-500" : "bg-amber-400"}`}
          >
            <span className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transform transition-transform duration-300 flex items-center justify-center ${isDark ? "translate-x-7" : "translate-x-1"}`}>
              {isDark ? <Moon className="w-3.5 h-3.5 text-indigo-500" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Yazıcı ─────────────────────────────────────────────────────────────
const FONT_SIZE_LABELS: Record<string, string> = { small: "Küçük (13px)", medium: "Orta (15px)", large: "Büyük (17px)" };
const FONT_SIZE_PX: Record<string, number> = { small: 13, medium: 15, large: 17 };

function YaziciTab() {
  const { toast } = useToast();
  const [s, setS] = useState<PrinterSettings>(loadPrinterSettings);
  const [dirty, setDirty] = useState(false);
  const [testMode, setTestMode] = useState(false);

  const update = (field: keyof PrinterSettings, value: string) => {
    setS(prev => ({ ...prev, [field]: value }));
    setDirty(true);
  };

  const save = () => {
    localStorage.setItem(PRINTER_SETTINGS_KEY, JSON.stringify(s));
    setDirty(false);
    toast({ title: "Yazıcı ayarları kaydedildi" });
  };

  const togglePrinter = () => {
    const next = !s.printerEnabled;
    const updated = { ...s, printerEnabled: next };
    setS(updated);
    localStorage.setItem(PRINTER_SETTINGS_KEY, JSON.stringify(updated));
    toast({ title: next ? "Yazıcı aktif" : "Yazıcı devre dışı bırakıldı" });
  };

  const reset = () => {
    setS({ ...DEFAULT_PRINTER_SETTINGS });
    localStorage.removeItem(PRINTER_SETTINGS_KEY);
    setDirty(false);
    toast({ title: "Varsayılanlara sıfırlandı" });
  };

  const testPrint = () => {
    const fs = FONT_SIZE_PX[s.fontSize] ?? 13;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Test Adisyon</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${s.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word;overflow-wrap:break-word}
  .center{text-align:center}
  .title{font-size:${fs + 8}px;font-weight:900;letter-spacing:2px}
  .subtitle{font-size:${fs}px;font-weight:700;letter-spacing:1px;margin-top:2px}
  .header-addr{font-size:${fs - 1}px;margin-top:2px}
  .header-phone{font-size:${fs}px;font-weight:700;margin-top:3px}
  .divider{border-top:1px dashed #000;margin:6px 0}
  .info{font-size:${fs - 1}px;margin:3px 0}
  table{width:100%;border-collapse:collapse;margin:4px 0;table-layout:fixed}
  td{padding:3px 0;font-size:${fs}px;vertical-align:top;word-break:break-word;overflow-wrap:break-word}
  .total-row td{font-size:${fs + 2}px;font-weight:900;padding-top:6px}
  @media print{@page{margin:0;size:${s.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<div class="center">
  <div class="title">${s.title}</div>
  <div class="subtitle">${s.subtitle}</div>
  <div class="header-addr">${s.address1}</div>
  <div class="header-addr">${s.address2}</div>
  <div class="header-phone">${s.phone}</div>
</div>
<div class="divider"></div>
<div class="info">Sipariş No : #TEST</div>
<div class="info">Tarih      : ${new Date().toLocaleDateString("tr-TR")} ${new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</div>
<div class="info">Telefon    : 0555 000 00 00</div>
<div class="divider"></div>
<table>
  <thead><tr>
    <td style="width:38%"><b>Ürün</b></td>
    <td style="text-align:center;width:12%"><b>Adet</b></td>
    <td style="text-align:right;width:25%"><b>Fiyat</b></td>
    <td style="text-align:right;width:25%"><b>Toplam</b></td>
  </tr></thead>
  <tbody>
    <tr><td>Adana Döner</td><td style="text-align:center">2</td><td style="text-align:right">180,00</td><td style="text-align:right">360,00</td></tr>
    <tr><td>Ayran</td><td style="text-align:center">1</td><td style="text-align:right">40,00</td><td style="text-align:right">40,00</td></tr>
  </tbody>
</table>
<div class="divider"></div>
<table><tr class="total-row"><td>TOPLAM</td><td style="text-align:right">400,00 TL</td></tr></table>
<div class="divider"></div>
<div style="font-size:${fs - 1}px;margin:4px 0;word-break:break-word;overflow-wrap:break-word">Adres: Örnek Mah. Test Sok. No:1</div>
<div style="font-size:${fs - 1}px;margin-top:2px">Ödeme: Kapıda Nakit</div>
<div class="divider"></div>
<div class="center" style="font-size:${fs - 1}px;margin-top:4px">${s.footer}</div>
</body></html>`;
    const old = document.getElementById("__cd-print-test");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__cd-print-test";
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:none;opacity:0;";
    document.body.appendChild(iframe);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    iframe.src = url;
    iframe.onload = () => {
      try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
      URL.revokeObjectURL(url);
      setTimeout(() => iframe.remove(), 3000);
    };
    setTestMode(false);
  };

  const field = (label: string, key: keyof PrinterSettings, placeholder?: string) => (
    <div>
      <label className="block text-sm font-semibold text-foreground mb-1.5">{label}</label>
      <input
        type="text"
        value={s[key] as string}
        onChange={e => update(key, e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-xl border border-border bg-secondary/50 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary/40 transition"
      />
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Başlık bilgileri */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Adisyon Başlık Bilgileri</h3>
            <p className="text-xs text-muted-foreground">Fişin üst kısmında görünecek restoran bilgileri</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {field("Restoran Adı", "title", "ÇD DÖNER")}
          {field("Şube / Alt Başlık", "subtitle", "SARIÇAM MERKEZ")}
          {field("Adres Satırı 1", "address1", "Gültepe Mah. Elifsu Uludağ Cad. No:128")}
          {field("Adres Satırı 2", "address2", "Sarıçam / ADANA")}
          {field("Telefon", "phone", "0322 351 90 00 · 0537 458 90 00")}
          {field("Alt Yazı (Footer)", "footer", "Afiyet olsun!")}
        </div>
      </div>

      {/* Yazıcı formatı */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-secondary text-muted-foreground flex items-center justify-center flex-shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Yazıcı Formatı</h3>
            <p className="text-xs text-muted-foreground">Kağıt genişliği ve yazı boyutu</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-foreground mb-1.5">Kağıt Genişliği</label>
            <div className="flex gap-2">
              {(["58mm", "80mm"] as const).map(w => (
                <button key={w} onClick={() => update("paperWidth", w)}
                  className={`flex-1 py-2 rounded-xl border text-sm font-semibold transition-all ${s.paperWidth === w ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/40"}`}>
                  {w}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-foreground mb-1.5">Yazı Boyutu</label>
            <div className="flex gap-2">
              {(["small", "medium", "large"] as const).map(sz => (
                <button key={sz} onClick={() => update("fontSize", sz)}
                  className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-all ${s.fontSize === sz ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/40"}`}>
                  {sz === "small" ? "Küçük" : sz === "medium" ? "Orta" : "Büyük"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Yazıcı Durumu */}
      <div className={`flex items-center justify-between gap-4 rounded-2xl border px-5 py-4 transition-colors ${s.printerEnabled ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800/40" : "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800/40"}`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${s.printerEnabled ? "bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400" : "bg-red-100 text-red-500 dark:bg-red-900/40 dark:text-red-400"}`}>
            <Printer className="w-4 h-4" />
          </div>
          <div>
            <p className={`text-sm font-bold ${s.printerEnabled ? "text-green-800 dark:text-green-300" : "text-red-700 dark:text-red-300"}`}>
              {s.printerEnabled ? "Yazıcı Aktif" : "Yazıcı Devre Dışı"}
            </p>
            <p className={`text-xs mt-0.5 ${s.printerEnabled ? "text-green-600 dark:text-green-400" : "text-red-500 dark:text-red-400"}`}>
              {s.printerEnabled ? "Siparişler otomatik yazdırılır" : "Hiçbir sipariş yazdırılmaz"}
            </p>
          </div>
        </div>
        <button onClick={togglePrinter}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${s.printerEnabled ? "bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/40 dark:text-red-300 dark:hover:bg-red-900/60" : "bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300 dark:hover:bg-green-900/60"}`}>
          <Printer className="w-3.5 h-3.5" />
          {s.printerEnabled ? "Yazıcıyı Kapat" : "Yazıcıyı Aç"}
        </button>
      </div>

      {/* Aksiyonlar */}
      <div className="flex items-center gap-3">
        <button onClick={save} disabled={!dirty}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40 hover:bg-primary/90 transition-all">
          <Save className="w-4 h-4" />
          Kaydet
        </button>
        <button onClick={testPrint} disabled={!s.printerEnabled}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-secondary/50 text-sm font-semibold text-foreground hover:bg-secondary transition-all disabled:opacity-40 disabled:cursor-not-allowed">
          <Printer className="w-4 h-4" />
          Test Yazdır
        </button>
        <button onClick={reset}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-secondary/50 text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-all ml-auto">
          <RefreshCw className="w-3.5 h-3.5" />
          Varsayılanlara Sıfırla
        </button>
      </div>
      {testMode && <p className="text-xs text-muted-foreground">Test baskısı gönderildi.</p>}
    </div>
  );
}

// ─── Tab: Menü ────────────────────────────────────────────────────────────────
function MenuTab() {
  const { restaurantId } = useRestaurant();
  const { toast } = useToast();

  type MenuCategory = { id: number; name: string; displayOrder: number };
  type MenuOption = { id: number; name: string; isActive: boolean };

  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);

  const [options, setOptions] = useState<MenuOption[]>([]);
  const [newOptionName, setNewOptionName] = useState("");
  const [optionSaving, setOptionSaving] = useState(false);

  const fetchCategories = () => {
    fetch(`${API}/menu-categories?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => setCategories(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const fetchOptions = () => {
    fetch(`${API}/menu-options?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => setOptions(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  useEffect(() => { fetchCategories(); fetchOptions(); }, [restaurantId]);

  const addCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    setCategorySaving(true);
    try {
      const r = await fetch(`${API}/menu-categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, name, displayOrder: categories.length }),
      });
      if (!r.ok) throw new Error();
      setNewCategoryName("");
      fetchCategories();
      toast({ title: "Kategori eklendi" });
    } catch { toast({ title: "Kategori eklenemedi", variant: "destructive" }); }
    finally { setCategorySaving(false); }
  };

  const deleteCategory = async (id: number, name: string) => {
    if (!confirm(`"${name}" kategorisini silmek istediğinizden emin misiniz?`)) return;
    try {
      await fetch(`${API}/menu-categories/${id}`, { method: "DELETE" });
      fetchCategories();
      toast({ title: "Kategori silindi" });
    } catch { toast({ title: "Kategori silinemedi", variant: "destructive" }); }
  };

  const addOption = async () => {
    const name = newOptionName.trim();
    if (!name) return;
    setOptionSaving(true);
    try {
      const r = await fetch(`${API}/menu-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, name }),
      });
      if (!r.ok) throw new Error();
      setNewOptionName("");
      fetchOptions();
      toast({ title: "Opsiyon eklendi" });
    } catch { toast({ title: "Eklenemedi", variant: "destructive" }); }
    finally { setOptionSaving(false); }
  };

  const toggleOption = async (opt: MenuOption) => {
    await fetch(`${API}/menu-options/${opt.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !opt.isActive }),
    });
    fetchOptions();
  };

  const deleteOption = async (id: number) => {
    if (!confirm("Bu opsiyonu silmek istediğinizden emin misiniz?")) return;
    await fetch(`${API}/menu-options/${id}`, { method: "DELETE" });
    fetchOptions();
    toast({ title: "Opsiyon silindi" });
  };

  return (
    <div className="space-y-6">
      {/* Kategori Yönetimi */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-secondary/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-primary/10 text-primary flex-shrink-0">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-foreground">Kategori Yönetimi</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Menüde ürünleri gruplandırmak için kullanılan kategoriler</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={e => setNewCategoryName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } }}
              placeholder="Örn: Et, Tavuk, İçecekler..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              onClick={addCategory}
              disabled={categorySaving || !newCategoryName.trim()}
              className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {categorySaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Ekle
            </button>
          </div>
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4 italic">Henüz kategori eklenmedi.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <div key={cat.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border bg-secondary border-border text-sm font-medium">
                  <span className="text-foreground">{cat.name}</span>
                  <button
                    onClick={() => deleteCategory(cat.id, cat.name)}
                    className="ml-1 text-muted-foreground hover:text-destructive transition-colors"
                    title="Kategoriyi sil"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">💡 Kategori silinirse mevcut ürünler etkilenmez. Yeni ürün eklerken bu kategoriler buton olarak görünür.</p>
        </div>
      </div>

      {/* Garson Opsiyonları */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-secondary/30">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-blue-500/10 text-blue-600 dark:text-blue-400 flex-shrink-0">
            <Settings2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-foreground">Garson Opsiyonları</h3>
            <p className="text-sm text-muted-foreground mt-0.5">Bol soslu, az soslu, acılı gibi seçenekler — garson panelinde ürün eklerken görünür</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newOptionName}
              onChange={e => setNewOptionName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addOption(); } }}
              placeholder="Örn: Bol soslu, Az soslu, Acılı, Soğansız..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/50"
            />
            <button
              onClick={addOption}
              disabled={optionSaving || !newOptionName.trim()}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {optionSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Ekle
            </button>
          </div>
          {options.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4 italic">Henüz opsiyon eklenmedi.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {options.map(opt => (
                <div key={opt.id} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${opt.isActive ? "bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400" : "bg-secondary border-border text-muted-foreground line-through opacity-60"}`}>
                  <button onClick={() => toggleOption(opt)} className="hover:opacity-70 transition-opacity" title={opt.isActive ? "Devre dışı bırak" : "Etkinleştir"}>
                    {opt.name}
                  </button>
                  <button onClick={() => deleteOption(opt.id)} className="ml-1 text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">💡 İsme tıklayarak aktif/pasif yapabilirsiniz. Aktif opsiyonlar garson panelinde görünür.</p>
        </div>
      </div>
    </div>
  );
}

// ─── Ürün Opsiyonları Section ─────────────────────────────────────────────────
function UrunOpsiyonlariSection() {
  const [itemOptions, setItemOptions] = useState<string[]>(() => loadItemOptions());
  const [newOption, setNewOption] = useState("");

  const addOption = () => {
    const trimmed = newOption.trim();
    if (!trimmed || itemOptions.includes(trimmed)) { setNewOption(""); return; }
    const next = [...itemOptions, trimmed];
    saveItemOptions(next);
    setItemOptions(next);
    setNewOption("");
  };

  const removeOption = (opt: string) => {
    const next = itemOptions.filter(o => o !== opt);
    const final = next.length > 0 ? next : DEFAULT_ITEM_OPTIONS;
    saveItemOptions(final);
    setItemOptions(final);
  };

  const resetOptions = () => {
    saveItemOptions(DEFAULT_ITEM_OPTIONS);
    setItemOptions(DEFAULT_ITEM_OPTIONS);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-start gap-4 mb-5">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">
          <Zap className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-lg text-foreground">Ürün Opsiyonları</h3>
          <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
            Sipariş ekranında ürüne tıklandığında çıkan opsiyon listesi. Ekleyebilir veya kaldırabilirsiniz.
          </p>
        </div>
        <button
          onClick={resetOptions}
          className="text-xs text-muted-foreground hover:text-foreground border border-border px-3 py-1.5 rounded-lg transition-colors flex-shrink-0"
        >
          Sıfırla
        </button>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {itemOptions.map(opt => (
          <div key={opt} className="flex items-center gap-1 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800/40 text-amber-700 dark:text-amber-300 rounded-lg px-3 py-1.5 text-sm font-semibold">
            <span>{opt}</span>
            <button onClick={() => removeOption(opt)} className="ml-1 text-amber-500 hover:text-red-600 transition-colors">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={newOption}
          onChange={e => setNewOption(e.target.value)}
          onKeyDown={e => e.key === "Enter" && addOption()}
          placeholder="Yeni opsiyon (örn: Ekstra Peynir)"
          className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
          maxLength={40}
        />
        <button
          onClick={addOption}
          disabled={!newOption.trim()}
          className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-40 flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Ekle
        </button>
      </div>
    </div>
  );
}

// ─── Adisyon Ayarları Section ─────────────────────────────────────────────────
function ToggleRow({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 bg-secondary/40 rounded-xl px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{value ? "Aktif — adres & telefon yazdırılır" : "Pasif — yalnızca işyeri adı yazdırılır"}</p>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${value ? "bg-emerald-500" : "bg-muted-foreground/30"}`}
      >
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${value ? "translate-x-6" : "translate-x-0"}`} />
      </button>
      <span className={`text-xs font-bold flex-shrink-0 w-10 text-right ${value ? "text-emerald-600" : "text-muted-foreground"}`}>{value ? "Açık" : "Kapalı"}</span>
    </div>
  );
}

function AdisyonAyarlariSection() {
  const { toast } = useToast();
  const ps = loadPrinterSettings();
  const [title, setTitle] = useState(ps.title);
  const [address1, setAddress1] = useState(ps.address1);
  const [address2, setAddress2] = useState(ps.address2);
  const [phone, setPhone] = useState(ps.phone);
  const [showDetailsDelivery, setShowDetailsDelivery] = useState(ps.showDetailsDelivery ?? true);
  const [showDetailsAdminMasa, setShowDetailsAdminMasa] = useState(ps.showDetailsAdminMasa ?? true);
  const [showDetailsOrdersMgmt, setShowDetailsOrdersMgmt] = useState(ps.showDetailsOrdersMgmt ?? true);
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    const current = loadPrinterSettings();
    const updated: PrinterSettings = {
      ...current,
      title: title.trim() || current.title,
      address1: address1.trim(),
      address2: address2.trim(),
      phone: phone.trim(),
      showDetailsDelivery,
      showDetailsAdminMasa,
      showDetailsOrdersMgmt,
    };
    localStorage.setItem(PRINTER_SETTINGS_KEY, JSON.stringify(updated));
    setTimeout(() => { setSaving(false); toast({ title: "Adisyon ayarları kaydedildi ✓" }); }, 300);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-start gap-4 mb-6">
        <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
          <Printer className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-bold text-lg text-foreground">Adisyon Ayarları</h3>
          <p className="text-sm text-muted-foreground mt-1">Yazdırılan adisyonda görünen işyeri bilgileri ve adisyon türüne göre adres/telefon gösterimi.</p>
        </div>
      </div>

      {/* İşyeri Bilgileri */}
      <div className="space-y-4 mb-6">
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">İşyeri Adı</label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="ÇD DÖNER"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Adres Satır 1</label>
          <input
            value={address1}
            onChange={e => setAddress1(e.target.value)}
            placeholder="Gültepe Mah. Elifsu Uludağ Cad. No:128"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Adres Satır 2</label>
          <input
            value={address2}
            onChange={e => setAddress2(e.target.value)}
            placeholder="Sarıçam / ADANA"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Telefon</label>
          <input
            value={phone}
            onChange={e => setPhone(e.target.value)}
            placeholder="0322 351 90 00 · 0537 458 90 00"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/50 transition"
          />
        </div>
      </div>

      {/* Adisyon Türü Toggleları */}
      <div className="mb-5">
        <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Adisyon Türüne Göre Adres & Telefon Gösterimi</p>
        <div className="space-y-2">
          <ToggleRow
            label="Paket Sipariş Adisyonu"
            description=""
            value={showDetailsDelivery}
            onChange={setShowDetailsDelivery}
          />
          <ToggleRow
            label="Admin Panel — Masa Adisyonu"
            description=""
            value={showDetailsAdminMasa}
            onChange={setShowDetailsAdminMasa}
          />
          <ToggleRow
            label="Sipariş Yönetimi Adisyonu"
            description=""
            value={showDetailsOrdersMgmt}
            onChange={setShowDetailsOrdersMgmt}
          />
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {saving ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </div>
  );
}

// ─── Marka Tab ────────────────────────────────────────────────────────────────
async function uploadRestaurantLogo(file: File): Promise<string> {
  const metaRes = await fetch(`${API}/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
  });
  if (!metaRes.ok) throw new Error("URL alınamadı");
  const { uploadURL, objectPath } = await metaRes.json();
  const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/jpeg" } });
  if (!putRes.ok) throw new Error("Yükleme başarısız");
  return objectPath;
}

function logoServingUrl(objectPath: string | null | undefined): string | null {
  if (!objectPath) return null;
  if (objectPath.startsWith("http")) return objectPath;
  return `${API}/storage${objectPath}`;
}

const RECEIPT_LOGO_ENABLED_KEY = "cd_receipt_logo_enabled";
const RECEIPT_LOGO_KEY = "cd_receipt_logo";

function MarkaTab() {
  const { restaurantId } = useRestaurant();
  const { toast } = useToast();
  const [restaurant, setRestaurant] = useState<{ name: string; imageUrl: string | null } | null>(null);
  const [name, setName] = useState("");
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Adisyon logosu state
  const [receiptLogoEnabled, setReceiptLogoEnabled] = useState(() => localStorage.getItem(RECEIPT_LOGO_ENABLED_KEY) === "1");
  const [receiptLogoData, setReceiptLogoData] = useState<string | null>(() => localStorage.getItem(RECEIPT_LOGO_KEY));
  const [receiptLogoUploading, setReceiptLogoUploading] = useState(false);

  useEffect(() => {
    fetch(`${API}/restaurants/${restaurantId}`)
      .then(r => r.json())
      .then(data => {
        setRestaurant(data);
        setName(data.name ?? "");
        setLogoPath(data.imageUrl ?? null);
        setLogoPreview(logoServingUrl(data.imageUrl));
      })
      .catch(() => toast({ title: "Restoran verisi alınamadı", variant: "destructive" }));
  }, [restaurantId]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const path = await uploadRestaurantLogo(file);
      setLogoPath(path);
      toast({ title: "Logo yüklendi" });
    } catch {
      setLogoPreview(logoServingUrl(logoPath));
      toast({ title: "Logo yüklenemedi", variant: "destructive" });
    } finally {
      setUploading(false);
    }
    e.target.value = "";
  };

  const handleSave = async () => {
    if (!name.trim()) { toast({ title: "İşyeri adı boş olamaz", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const res = await fetch(`${API}/restaurants/${restaurantId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), imageUrl: logoPath }),
      });
      if (!res.ok) throw new Error();
      const servingUrl = logoServingUrl(logoPath);
      if (servingUrl) {
        localStorage.setItem("cd_logo_url", servingUrl);
        localStorage.setItem("cd_app_name", name.trim());
      } else {
        localStorage.removeItem("cd_logo_url");
        localStorage.setItem("cd_app_name", name.trim());
      }
      window.dispatchEvent(new Event("cd_brand_changed"));
      toast({ title: "Marka bilgileri güncellendi ✓" });
    } catch {
      toast({ title: "Kaydedilemedi", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const removeLogo = () => { setLogoPath(null); setLogoPreview(null); };

  const toggleReceiptLogo = () => {
    const next = !receiptLogoEnabled;
    setReceiptLogoEnabled(next);
    if (next) localStorage.setItem(RECEIPT_LOGO_ENABLED_KEY, "1");
    else localStorage.removeItem(RECEIPT_LOGO_ENABLED_KEY);
    toast({ title: next ? "Adisyon logosu etkinleştirildi" : "Adisyon logosu devre dışı" });
  };

  const handleReceiptLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) { toast({ title: "Logo çok büyük", description: "Lütfen 500 KB'tan küçük bir dosya seçin.", variant: "destructive" }); return; }
    setReceiptLogoUploading(true);
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setReceiptLogoData(dataUrl);
      localStorage.setItem(RECEIPT_LOGO_KEY, dataUrl);
      setReceiptLogoUploading(false);
      toast({ title: "Adisyon logosu güncellendi" });
    };
    reader.onerror = () => { setReceiptLogoUploading(false); toast({ title: "Logo yüklenemedi", variant: "destructive" }); };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const resetReceiptLogo = () => {
    setReceiptLogoData(null);
    localStorage.removeItem(RECEIPT_LOGO_KEY);
    toast({ title: "Varsayılan logo kullanılacak" });
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-2xl p-6">
        <h3 className="text-sm font-bold text-foreground mb-1">Müşteri Uygulaması Marka Bilgileri</h3>
        <p className="text-xs text-muted-foreground mb-5">Müşteri uygulamasının sol üstünde gösterilen logo ve işyeri adını burada değiştirin.</p>

        {/* Logo */}
        <div className="flex items-start gap-5 mb-6">
          <div className="relative flex-shrink-0">
            <div className="w-24 h-24 rounded-2xl bg-muted flex items-center justify-center overflow-hidden border border-border">
              {logoPreview ? (
                <img src={logoPreview} alt="logo" className="w-full h-full object-cover" onError={() => setLogoPreview(null)} />
              ) : (
                <Store className="w-10 h-10 text-muted-foreground/30" />
              )}
            </div>
            {uploading && (
              <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-white animate-spin" />
              </div>
            )}
          </div>
          <div className="flex-1">
            <p className="text-sm font-semibold mb-1">İşyeri Logosu</p>
            <p className="text-xs text-muted-foreground mb-3">PNG veya JPG, en az 200×200 px önerilir.</p>
            <div className="flex gap-2 flex-wrap">
              <label className="cursor-pointer flex items-center gap-2 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {uploading ? "Yükleniyor..." : "Logo Yükle"}
                <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={uploading} />
              </label>
              {logoPath && (
                <button onClick={removeLogo} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs text-muted-foreground hover:text-red-500 hover:border-red-200 transition-colors">
                  <X className="w-3.5 h-3.5" /> Kaldır
                </button>
              )}
            </div>
          </div>
        </div>

        {/* İsim */}
        <div className="mb-5">
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">İşyeri Adı</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="ÇD Döner"
            className="w-full max-w-sm px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition"
          />
          <p className="text-xs text-muted-foreground mt-1">Müşteri uygulamasında restoran adı olarak görünür.</p>
        </div>

        {/* Önizleme */}
        <div className="rounded-xl bg-muted/40 border border-border p-4 mb-5">
          <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Önizleme</p>
          <div className="flex items-center gap-3 bg-[#FF5722] rounded-xl px-4 py-3 w-fit">
            <div className="w-10 h-10 rounded-xl bg-white/20 overflow-hidden flex items-center justify-center flex-shrink-0">
              {logoPreview
                ? <img src={logoPreview} alt="logo" className="w-full h-full object-cover" onError={() => setLogoPreview(null)} />
                : <Store className="w-5 h-5 text-white/60" />
              }
            </div>
            <div>
              <p className="text-white font-bold text-sm">{name || "İşyeri Adı"}</p>
              <p className="text-white/70 text-xs">Müşteri uygulaması</p>
            </div>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || uploading}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? "Kaydediliyor..." : "Kaydet"}
        </button>
      </div>

      {/* ── Adisyon Logosu ─────────────────────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-bold text-foreground">Adisyon Logosu</h3>
          <button
            onClick={toggleReceiptLogo}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${receiptLogoEnabled ? "bg-primary" : "bg-muted-foreground/30"}`}
          >
            <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${receiptLogoEnabled ? "translate-x-6" : "translate-x-1"}`} />
          </button>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {receiptLogoEnabled ? "Logo adisyon çıktısının üstünde görünüyor." : "Logo adisyon çıktısında gizli."}
        </p>

        <div className="flex items-start gap-5">
          {/* Önizleme */}
          <div className="w-20 h-20 rounded-2xl bg-muted flex items-center justify-center overflow-hidden border border-border flex-shrink-0">
            {receiptLogoData ? (
              <img src={receiptLogoData} alt="Adisyon logo" className="w-full h-full object-contain" />
            ) : (
              <img src="/cd-receipt-logo.png" alt="Varsayılan logo" className="w-full h-full object-contain" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
            )}
          </div>

          <div className="flex-1">
            <p className="text-sm font-semibold mb-1">Logo Görseli</p>
            <p className="text-xs text-muted-foreground mb-3">PNG veya JPG, 500 KB altı. Varsayılan: ÇD Döner logosu.</p>
            <div className="flex gap-2 flex-wrap">
              <label className={`cursor-pointer flex items-center gap-2 px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors ${receiptLogoUploading ? "opacity-60 pointer-events-none" : ""}`}>
                {receiptLogoUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {receiptLogoUploading ? "Yükleniyor..." : "Logo Değiştir"}
                <input type="file" accept="image/*" className="hidden" onChange={handleReceiptLogoFile} disabled={receiptLogoUploading} />
              </label>
              {receiptLogoData && (
                <button onClick={resetReceiptLogo} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border text-xs text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors">
                  <RotateCcw className="w-3.5 h-3.5" /> Varsayılana Dön
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <AdisyonAyarlariSection />
      <UrunOpsiyonlariSection />
      <MenuTab />
      <LinKlerTab />
    </div>
  );
}

// ─── Linkler Tab ──────────────────────────────────────────────────────────────
type QrItem = { url: string; title: string; desc: string; emoji: string; icon: React.ElementType; color: string; showInstall?: boolean };

function QrCard({ item }: { item: QrItem }) {
  const [open, setOpen] = useState(false);
  const Icon = item.icon;
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl border border-border bg-card hover:shadow-sm transition-all text-left`}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground">{item.title}</p>
          <p className="text-xs text-muted-foreground truncate">{item.url}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-medium text-muted-foreground bg-secondary px-2 py-1 rounded-lg">QR / Link</span>
        </div>
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6 flex flex-col items-center gap-5">
            <button onClick={() => setOpen(false)} className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-secondary text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <span className="text-2xl">{item.emoji}</span>
              </div>
              <h2 className="text-lg font-bold text-foreground">{item.title}</h2>
              <p className="text-sm text-muted-foreground mt-1">{item.desc}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
              <QRCodeSVG value={item.url} size={180} bgColor="#ffffff" fgColor="#1a1a1a" level="M" />
            </div>
            <div className="w-full bg-secondary/50 rounded-xl px-4 py-3 flex items-center gap-3 border border-border">
              <span className="flex-1 text-xs text-muted-foreground font-mono truncate">{item.url}</span>
              <button onClick={() => navigator.clipboard.writeText(item.url)} className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors" title="Kopyala">
                <Copy className="w-4 h-4" />
              </button>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors" title="Aç">
                <Share2 className="w-4 h-4" />
              </a>
            </div>
            {item.showInstall && (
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
    </>
  );
}

// ─── Tab: Uygulama (Müşteri Uygulaması Profili) ───────────────────────────────
const RESTAURANT_ID = 3;

function UygulamaTab() {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/restaurants/${RESTAURANT_ID}`)
      .then(r => r.json())
      .then(d => {
        setName(d.name ?? "");
        setImageUrl(d.imageUrl ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const metaRes = await fetch(`${API}/storage/uploads/request-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
      });
      if (!metaRes.ok) throw new Error("URL alınamadı");
      const { uploadURL, objectPath } = await metaRes.json();
      const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/jpeg" } });
      if (!putRes.ok) throw new Error("Yükleme başarısız");
      setImageUrl(objectPath);
      toast({ title: "Logo yüklendi", description: "Kaydet butonuna basarak uygulayın." });
    } catch {
      toast({ title: "Hata", description: "Logo yüklenemedi.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Hata", description: "Restoran adı boş olamaz.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`${API}/restaurants/${RESTAURANT_ID}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), imageUrl: imageUrl ?? "" }),
      });
      if (!res.ok) throw new Error();
      const servingUrl = imageUrl
        ? (imageUrl.startsWith("http") ? imageUrl : `${API}/storage${imageUrl}`)
        : null;
      if (servingUrl) {
        localStorage.setItem("cd_logo_url", servingUrl);
        localStorage.setItem("cd_app_name", name.trim());
      } else {
        localStorage.removeItem("cd_logo_url");
        localStorage.setItem("cd_app_name", name.trim());
      }
      window.dispatchEvent(new Event("cd_brand_changed"));
      toast({ title: "Kaydedildi", description: "Müşteri uygulamasında restoran adı ve logosu güncellendi." });
    } catch {
      toast({ title: "Hata", description: "Kaydedilemedi.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const logoSrc = imageUrl
    ? (imageUrl.startsWith("http") ? imageUrl : `${API}/storage${imageUrl}`)
    : null;

  if (loading) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-2xl p-6 space-y-6">
        <div>
          <h3 className="font-bold text-lg text-foreground">Müşteri Uygulaması Profili</h3>
          <p className="text-sm text-muted-foreground mt-1">Müşteri uygulamasında görünen restoran adını ve logosunu buradan değiştirebilirsiniz.</p>
        </div>

        {/* Restoran Adı */}
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wide">Restoran Adı</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="ÇD - GO"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition"
          />
          <p className="text-xs text-muted-foreground mt-1.5">Müşteri uygulamasının menü ekranında görünür.</p>
        </div>

        {/* Logo */}
        <div>
          <label className="block text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">Restoran Logosu</label>
          <div className="flex items-start gap-4">
            <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-border bg-secondary/30 flex items-center justify-center overflow-hidden flex-shrink-0">
              {logoSrc ? (
                <img src={logoSrc} alt="Logo" className="w-full h-full object-cover rounded-2xl" />
              ) : (
                <ImageIcon className="w-8 h-8 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer bg-secondary/60 hover:bg-secondary border border-border rounded-xl px-4 py-2.5 text-sm font-medium text-foreground transition w-fit">
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "Yükleniyor..." : "Logo Yükle"}
                <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} disabled={uploading} />
              </label>
              {logoSrc && (
                <button
                  onClick={() => setImageUrl(null)}
                  className="flex items-center gap-2 text-sm text-red-500 hover:text-red-600 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Logoyu Kaldır
                </button>
              )}
              <p className="text-xs text-muted-foreground">PNG, JPG veya WEBP · Önerilen: 512×512 kare</p>
            </div>
          </div>
        </div>

        {/* Önizleme */}
        <div className="bg-secondary/40 rounded-xl p-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Önizleme (Mobil Menü Ekranı)</p>
          <div className="bg-primary rounded-2xl px-4 py-3 flex items-center gap-3 w-fit">
            {logoSrc ? (
              <img src={logoSrc} alt="Logo" className="w-10 h-10 rounded-full object-cover border-2 border-white/30" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-white/70" />
              </div>
            )}
            <span className="text-white font-black text-lg">{name || "ÇD - GO"}</span>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || uploading}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? "Kaydediliyor..." : "Kaydet"}
        </button>
      </div>
    </div>
  );
}

function LinKlerTab() {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const items: QrItem[] = [
    { url: `${origin}/siparis/`, title: "Müşteri Uygulaması", desc: "Müşteriler QR kodu okutarak sipariş verebilir", emoji: "🍔", icon: Smartphone, color: "bg-primary/10 text-primary", showInstall: true },
    { url: `${origin}/garson-panel/`, title: "Garson Paneli", desc: "Garsonlar bu link üzerinden masa siparişlerini yönetebilir", emoji: "🧑‍🍳", icon: UtensilsCrossed, color: "bg-amber-500/10 text-amber-600" },
    { url: `${origin}/courier-panel/`, title: "Kurye Paneli", desc: "Kuryeler bu link üzerinden siparişleri takip edebilir", emoji: "🛵", icon: Bike, color: "bg-blue-500/10 text-blue-600" },
  ];
  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-2xl p-6">
        <h3 className="text-sm font-bold text-foreground mb-1">Panel Linkleri & QR Kodları</h3>
        <p className="text-xs text-muted-foreground mb-5">Her panelin linkine tıklayarak QR kod görüntüleyebilir, kopyalayabilir veya yeni sekmede açabilirsiniz.</p>
        <div className="space-y-3">
          {items.map(item => <QrCard key={item.url} item={item} />)}
        </div>
      </div>
    </div>
  );
}

// ─── Tab: Platformlar ─────────────────────────────────────────────────────────
const PLATFORM_DEFS = [
  { id: "yemeksepeti", label: "Yemeksepeti", emoji: "🍽️", color: "orange", key: "cd_platform_yemeksepeti_phone" },
  { id: "trendyol",    label: "Trendyol Yemek", emoji: "🛍️", color: "orange", key: "cd_platform_trendyol_phone" },
  { id: "getir",       label: "Getir Yemek", emoji: "⚡", color: "purple", key: "cd_platform_getir_phone" },
] as const;

function PlatformlarTab() {
  const { toast } = useToast();
  const [phones, setPhones] = useState<Record<string, string>>(() => {
    const result: Record<string, string> = {};
    PLATFORM_DEFS.forEach(p => { result[p.key] = localStorage.getItem(p.key) || ""; });
    return result;
  });

  const save = () => {
    PLATFORM_DEFS.forEach(p => {
      const val = phones[p.key]?.trim();
      if (val) localStorage.setItem(p.key, val);
      else localStorage.removeItem(p.key);
    });
    toast({ title: "Platform ayarları kaydedildi" });
  };

  return (
    <div className="space-y-6">
      <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-950/40 flex items-center justify-center flex-shrink-0">
            <Layers className="w-5 h-5 text-violet-600" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Platform Destek Hatları</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Her platform için müşteri destek numarasını girin. Adisyonda görünür.</p>
          </div>
        </div>
        <div className="space-y-4">
          {PLATFORM_DEFS.map(p => (
            <div key={p.id} className="flex items-center gap-4 p-4 rounded-xl border border-border bg-secondary/30">
              <span className="text-2xl flex-shrink-0">{p.emoji}</span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-foreground mb-1">{p.label}</p>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <input
                    type="tel"
                    value={phones[p.key]}
                    onChange={e => setPhones(prev => ({ ...prev, [p.key]: e.target.value }))}
                    placeholder="Destek telefon numarası..."
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 pt-4 border-t border-border">
          <button
            onClick={save}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 text-white font-semibold text-sm hover:bg-violet-700 transition-colors"
          >
            <Save className="w-4 h-4" />
            Kaydet
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Yedekleme Tab ───────────────────────────────────────────────────────────
function YedeklemeTab() {
  const { restaurantId } = useRestaurant();
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [lastBackupInfo, setLastBackupInfo] = useState<any>(null);
  const [restoreResult, setRestoreResult] = useState<any>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const handleExport = async () => {
    if (!restaurantId) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/backup/full/${restaurantId}`);
      if (!res.ok) { toast({ title: "Hata", description: "Yedek alınamadı", variant: "destructive" }); return; }
      const blob = await res.blob();
      const data = JSON.parse(await blob.text());
      setLastBackupInfo({ counts: data.counts, exportedAt: data.exportedAt, restaurantName: data.restaurantName });
      // İndir
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `cd-yedek-${restaurantId}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "Yedek alındı", description: "Dosya indirmeye başlandı." });
    } catch (err) {
      toast({ title: "Hata", description: String(err), variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingFile(file);
    setConfirmRestore(false);
    setRestoreResult(null);
  };

  const handleRestore = async () => {
    if (!pendingFile) return;
    setImporting(true);
    setRestoreResult(null);
    try {
      const text = await pendingFile.text();
      const data = JSON.parse(text);
      if (!data.version || !data.restaurantId || !data.data) {
        toast({ title: "Geçersiz dosya", description: "Bu dosya geçerli bir yedek değil.", variant: "destructive" });
        return;
      }
      const res = await fetch("/api/backup/full/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: text,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Bilinmeyen hata" }));
        toast({ title: "Geri yükleme hatası", description: err.error, variant: "destructive" });
        return;
      }
      const result = await res.json();
      setRestoreResult(result);
      setConfirmRestore(false);
      setPendingFile(null);
      toast({ title: "Geri yükleme tamamlandı", description: "Veriler başarıyla yüklendi." });
    } catch (err) {
      toast({ title: "Hata", description: String(err), variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const LABEL_MAP: Record<string, string> = {
    menuItems: "Menü öğeleri", menuCategories: "Menü kategorileri", menuOptions: "Menü seçenekleri",
    couriers: "Kuryeler", personnel: "Personel", workingHours: "Çalışma saatleri",
    socialLinks: "Sosyal linkler", campaigns: "Kampanyalar", kasaEntries: "Kasa kayıtları",
    addressBook: "Müşteri adresleri", cashCollections: "Nakit tahsilatlar",
    orders: "Siparişler", orderMessages: "Sipariş mesajları", ratings: "Puanlamalar",
    courierRatings: "Kurye puanlamaları", courierTransfers: "Kurye transferleri",
    courierNotifications: "Kurye bildirimleri", courierNotificationReads: "Bildirim okunmaları",
    appConfigs: "Uygulama ayarları", commissionRates: "Komisyon oranları",
  };

  return (
    <div className="space-y-6">
      {/* Dışa Aktar */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
            <Download className="w-5 h-5 text-green-500" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Yedek Al</h3>
            <p className="text-sm text-muted-foreground">Tüm verileri JSON dosyası olarak indir</p>
          </div>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Siparişler, müşteri telefonları ve adresleri, kasa kayıtları, personel, kurye bilgileri,
          menü, kampanyalar, çalışma saatleri ve daha fazlası tek bir dosyaya aktarılır.
        </p>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl font-semibold text-sm transition-colors"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {exporting ? "Hazırlanıyor..." : "Yedeği İndir"}
        </button>

        {lastBackupInfo && (
          <div className="bg-secondary/40 rounded-xl p-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Son alınan yedek içeriği</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(lastBackupInfo.counts as Record<string, number>).map(([key, val]) => (
                <div key={key} className="flex justify-between items-center bg-card rounded-lg px-3 py-1.5 text-xs">
                  <span className="text-muted-foreground">{LABEL_MAP[key] ?? key}</span>
                  <span className="font-bold text-foreground">{val}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Tarih: {new Date(lastBackupInfo.exportedAt).toLocaleString("tr-TR")} · {lastBackupInfo.restaurantName}
            </p>
          </div>
        )}
      </div>

      {/* Geri Yükle */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <Upload className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">Yedekten Geri Yükle</h3>
            <p className="text-sm text-muted-foreground">Daha önce alınan bir yedeği sisteme yükle</p>
          </div>
        </div>

        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex gap-2 items-start">
          <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
            Geri yükleme mevcut kayıtları <strong>silmez</strong>, sadece eksik olanları ekler.
            Mevcut verilerle çakışan kayıtlar atlanır (ID bazlı).
          </p>
        </div>

        <label className="flex items-center gap-3 px-4 py-3 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 hover:bg-secondary/30 transition-colors group">
          <FolderOpen className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
          <div className="flex-1">
            {pendingFile ? (
              <div>
                <p className="text-sm font-semibold text-foreground">{pendingFile.name}</p>
                <p className="text-xs text-muted-foreground">{(pendingFile.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Yedek dosyasını seçin <span className="text-primary font-semibold">(*.json)</span></p>
            )}
          </div>
          <input type="file" accept=".json,application/json" onChange={handleFileChange} className="hidden" />
        </label>

        {pendingFile && !confirmRestore && (
          <button
            onClick={() => setConfirmRestore(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm transition-colors"
          >
            <Upload className="w-4 h-4" />
            Geri Yüklemeyi Başlat
          </button>
        )}

        {confirmRestore && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 space-y-3">
            <p className="text-sm font-semibold text-red-600 dark:text-red-400">
              Emin misiniz? Bu işlem geri alınamaz.
            </p>
            <p className="text-xs text-muted-foreground">
              <strong>{pendingFile?.name}</strong> dosyasındaki veriler sisteme eklenecek.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleRestore}
                disabled={importing}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white rounded-xl font-semibold text-sm transition-colors"
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                {importing ? "Yükleniyor..." : "Evet, Geri Yükle"}
              </button>
              <button
                onClick={() => { setConfirmRestore(false); setPendingFile(null); }}
                className="px-4 py-2 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl font-semibold text-sm transition-colors"
              >
                İptal
              </button>
            </div>
          </div>
        )}

        {restoreResult && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 space-y-2">
            <p className="text-sm font-semibold text-green-600 dark:text-green-400 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" /> Geri yükleme tamamlandı
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(restoreResult.restored as Record<string, number>).map(([key, val]) => (
                <div key={key} className="flex justify-between items-center bg-card rounded-lg px-3 py-1.5 text-xs">
                  <span className="text-muted-foreground">{LABEL_MAP[key] ?? key}</span>
                  <span className="font-bold text-foreground">{val}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bilgi */}
      <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm text-foreground">Yedek İçeriği</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-muted-foreground">
          {Object.values(LABEL_MAP).map(label => (
            <div key={label} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-primary/60" />
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Main Settings Page ───────────────────────────────────────────────────────
const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "marka", label: "Marka", icon: Store },
  { id: "uygulama", label: "Uygulama", icon: Smartphone },
  { id: "puanlama", label: "Puanlama", icon: Star },
  { id: "kayan-yazi", label: "Kayan Yazı", icon: Megaphone },
  { id: "kullanicilar", label: "Kullanıcılar", icon: Users },
  { id: "otomasyon", label: "Otomasyon", icon: Zap },
  { id: "yazici", label: "Yazıcı", icon: Printer },
  { id: "platformlar", label: "Platformlar", icon: Layers },
  { id: "yedekleme", label: "Yedekleme", icon: HardDrive },
];

export default function Settings({ currentUserId, currentUser }: { currentUserId: number; currentUser: { id: number; username: string; restaurantId: number | null } }) {
  const [activeTab, setActiveTab] = useState<Tab>("marka");

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-foreground">Ayarlar</h1>
        <p className="text-sm text-muted-foreground mt-1">Puanlama istatistikleri, kayan yazı ve kullanıcı yönetimi</p>
      </div>

      {/* Tab bar */}
      <div className="flex flex-wrap gap-1 bg-secondary/50 p-1 rounded-2xl mb-6 w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeTab === id
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "marka" && <MarkaTab />}
      {activeTab === "uygulama" && <UygulamaTab />}
      {activeTab === "puanlama" && <PuanlamaTab />}
      {activeTab === "kayan-yazi" && <KayanYaziTab />}
      {activeTab === "kullanicilar" && <KullanicilarTab currentUserId={currentUserId} currentUser={currentUser} />}
      {activeTab === "otomasyon" && <OtomasyonTab />}
      {activeTab === "yazici" && <YaziciTab />}
      {activeTab === "platformlar" && <PlatformlarTab />}
      {activeTab === "yedekleme" && <YedeklemeTab />}
    </div>
  );
}
