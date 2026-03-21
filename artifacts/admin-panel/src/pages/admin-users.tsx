import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, User, X, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type AdminUser = { id: number; username: string; createdAt: string };
type Props = { currentUserId: number };

export default function AdminUsers({ currentUserId }: Props) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const { toast } = useToast();

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) setUsers(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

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
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) { setFormError(data.error || "Bir hata oluştu."); return; }
      toast({ title: "Kullanıcı eklendi" });
      setIsModalOpen(false);
      setUsername(""); setPassword("");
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
                        <span className="font-semibold text-sm text-foreground">{user.username}</span>
                        {user.id === currentUserId && (
                          <span className="ml-2 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold">Siz</span>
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
    </div>
  );
}
