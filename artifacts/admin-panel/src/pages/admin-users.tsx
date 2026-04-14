import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, User, X, ShieldCheck, Lock, KeyRound, Unlock, Store } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/context/RestaurantContext";

type AdminUser = { id: number; username: string; restaurantId: number | null; createdAt: string };
type Props = { currentUserId: number };

export default function AdminUsers({ currentUserId }: Props) {
  const { restaurants } = useRestaurant();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<number | null>(null);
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
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPinStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/cost-pin");
      if (res.ok) {
        const data = await res.json();
        setPinEnabled(data.enabled);
      }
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
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password, restaurantId: selectedRestaurantId }),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || "Bir hata oluştu."); return; }
      toast({ title: "Kullanıcı eklendi" });
      setIsModalOpen(false);
      setUsername(""); setPassword(""); setSelectedRestaurantId(null);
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
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Admin Kullanıcıları</h1>
          <p className="text-muted-foreground mt-1">{users.length} kullanıcı</p>
        </div>
        <button
          onClick={() => { setFormError(""); setUsername(""); setPassword(""); setIsModalOpen(true); }}
          className="px-6 py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Yeni Kullanıcı Ekle
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map(i => <div key={i} className="h-16 bg-secondary/50 animate-pulse rounded-2xl" />)}
        </div>
      ) : (
        <div className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-subtle">
          <table className="w-full">
            <thead>
              <tr className="bg-secondary/30">
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Kullanıcı Adı</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden md:table-cell">İşletme</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden lg:table-cell">Eklenme Tarihi</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {users.map(user => {
                const restaurant = user.restaurantId ? restaurants.find(r => r.id === user.restaurantId) : null;
                return (
                  <tr key={user.id} className="group hover:bg-secondary/20 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-primary" />
                        </div>
                        <div>
                          <span className="font-semibold text-sm text-foreground">{user.username}</span>
                          {user.id === currentUserId && (
                            <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold">Siz</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 hidden md:table-cell">
                      {restaurant ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 px-2.5 py-1 rounded-full">
                          <Store className="w-3 h-3" />
                          {restaurant.name}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">Tüm işletmeler</span>
                      )}
                    </td>
                    <td className="px-4 py-4 hidden lg:table-cell">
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
                );
              })}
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
                  {pinEnabled
                    ? <Lock className="w-4 h-4 text-green-600 dark:text-green-400" />
                    : <Unlock className="w-4 h-4 text-muted-foreground" />
                  }
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {pinEnabled ? "PIN Koruması Aktif" : "PIN Koruması Kapalı"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {pinEnabled
                      ? "Maliyet tablosuna erişmek için 5 haneli PIN gereklidir."
                      : "Maliyet tablosuna şifresiz erişilebilir."}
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
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Kullanıcı Adı <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  placeholder="örn: operator1"
                  autoFocus
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Şifre <span className="text-destructive">*</span></label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="En az 4 karakter"
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">İşletme</label>
                <select
                  value={selectedRestaurantId ?? ""}
                  onChange={e => setSelectedRestaurantId(e.target.value === "" ? null : Number(e.target.value))}
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                >
                  <option value="">Tüm işletmeler (süper admin)</option>
                  {restaurants.map(r => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">Boş bırakılırsa kullanıcı tüm işletmeleri yönetebilir.</p>
              </div>
              {formError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
                  {formError}
                </div>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-7 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-70"
                >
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
              <button onClick={() => setPinModalOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSetPin} className="p-6 space-y-4">
              <p className="text-sm text-muted-foreground">Maliyet tablosuna girerken sorulacak 5 haneli PIN'i belirleyin.</p>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">5 Haneli PIN <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  placeholder="00000"
                  autoFocus
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 text-2xl font-bold tracking-[0.5em] text-center transition-all"
                />
              </div>
              {pinError && (
                <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
                  {pinError}
                </div>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setPinModalOpen(false)} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={pinSaving || pinInput.length !== 5}
                  className="px-7 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-bold shadow-md transition-all disabled:opacity-70"
                >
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
