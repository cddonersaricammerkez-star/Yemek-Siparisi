import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Store, Phone, MapPin, User, Pencil, CheckCircle2, X, Building2, ExternalLink, Trash2, AlertTriangle } from "lucide-react";
import { useRestaurant, type Restaurant } from "@/context/RestaurantContext";
import { useToast } from "@/hooks/use-toast";

const PRODUCTION_DOMAIN = "yemek-siparisi--cddonersaricamm.replit.app";

const TR_CITIES = [
  "Adana","Adıyaman","Afyonkarahisar","Ağrı","Aksaray","Amasya","Ankara","Antalya","Ardahan","Artvin",
  "Aydın","Balıkesir","Bartın","Batman","Bayburt","Bilecik","Bingöl","Bitlis","Bolu","Burdur",
  "Bursa","Çanakkale","Çankırı","Çorum","Denizli","Diyarbakır","Düzce","Edirne","Elazığ","Erzincan",
  "Erzurum","Eskişehir","Gaziantep","Giresun","Gümüşhane","Hakkari","Hatay","Iğdır","Isparta","İstanbul",
  "İzmir","Kahramanmaraş","Karabük","Karaman","Kars","Kastamonu","Kayseri","Kilis","Kırıkkale","Kırklareli",
  "Kırşehir","Kocaeli","Konya","Kütahya","Malatya","Manisa","Mardin","Mersin","Muğla","Muş",
  "Nevşehir","Niğde","Ordu","Osmaniye","Rize","Sakarya","Samsun","Şanlıurfa","Şırnak","Siirt",
  "Sinop","Sivas","Tekirdağ","Tokat","Trabzon","Tunceli","Uşak","Van","Yalova","Yozgat","Zonguldak",
];

type FormData = {
  name: string;
  category: string;
  description: string;
  address: string;
  city: string;
  phone1: string;
  phone2: string;
  authorizedName: string;
};

const EMPTY: FormData = { name: "", category: "Döner", description: "", address: "", city: "", phone1: "", phone2: "", authorizedName: "" };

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
      ? { name: initial.name, category: initial.category, description: initial.description ?? "", address: initial.address ?? "", city: (initial as any).city ?? "", phone1: initial.phone1 ?? "", phone2: initial.phone2 ?? "", authorizedName: initial.authorizedName ?? "" }
      : { ...EMPTY }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const field = (key: keyof FormData) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [key]: e.target.value })),
  });

  const save = async () => {
    if (!form.name.trim()) { setError("Restoran adı zorunludur"); return; }
    setSaving(true); setError("");
    try {
      const url = mode === "create" ? "/api/restaurants" : `/api/restaurants/${initial!.id}`;
      const method = mode === "create" ? "POST" : "PUT";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      if (!res.ok) { const e = await res.json(); setError(e.error ?? "Hata"); return; }
      toast({ title: mode === "create" ? "Restoran eklendi" : "Restoran güncellendi" });
      onSaved();
      onClose();
    } catch { setError("Bağlantı hatası"); }
    finally { setSaving(false); }
  };

  const inputCls = "w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all";
  const labelCls = "text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1 block";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
        className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Store className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-bold">{mode === "create" ? "Yeni Restoran Ekle" : "Restoran Düzenle"}</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className={labelCls}>Restoran Adı *</label>
            <input className={inputCls} placeholder="ÇD Döner Seyhan" {...field("name")} />
          </div>
          <div>
            <label className={labelCls}>Kategori</label>
            <input className={inputCls} placeholder="Döner, Fast Food, Pide..." {...field("category")} />
          </div>
          <div>
            <label className={labelCls}>Açıklama</label>
            <input className={inputCls} placeholder="Kısa açıklama" {...field("description")} />
          </div>
          <div>
            <label className={labelCls}><MapPin className="w-3 h-3 inline mr-1" />Adres</label>
            <input className={inputCls} placeholder="Mahalle, Cadde No, İlçe / İl" {...field("address")} />
          </div>
          <div>
            <label className={labelCls}><MapPin className="w-3 h-3 inline mr-1" />İl (Şehir)</label>
            <select
              value={form.city}
              onChange={e => setForm(prev => ({ ...prev, city: e.target.value }))}
              className={inputCls}
            >
              <option value="">-- İl Seçin --</option>
              {TR_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}><Phone className="w-3 h-3 inline mr-1" />Telefon 1</label>
              <input className={inputCls} placeholder="0322 000 00 00" {...field("phone1")} />
            </div>
            <div>
              <label className={labelCls}><Phone className="w-3 h-3 inline mr-1" />Telefon 2</label>
              <input className={inputCls} placeholder="0537 000 00 00" {...field("phone2")} />
            </div>
          </div>
          <div>
            <label className={labelCls}><User className="w-3 h-3 inline mr-1" />Yetkili Adı</label>
            <input className={inputCls} placeholder="Ahmet Yılmaz" {...field("authorizedName")} />
          </div>

          {error && <p className="text-sm text-destructive bg-destructive/10 rounded-xl px-3 py-2">{error}</p>}
        </div>

        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-muted transition-colors">İptal</button>
          <button
            onClick={save}
            disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            {saving ? "Kaydediliyor..." : mode === "create" ? "Restoranı Aç" : "Kaydet"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function RestaurantsPage() {
  const { restaurants, restaurantId, setRestaurantId, refresh, loading } = useRestaurant();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Restaurant | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Restaurant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const handleSaved = () => refresh();

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/restaurants/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const e = await res.json();
        toast({ title: e.error ?? "Silinemedi", variant: "destructive" });
        return;
      }
      toast({ title: `"${deleteTarget.name}" silindi` });
      if (restaurantId === deleteTarget.id) {
        const other = restaurants.find(r => r.id !== deleteTarget.id);
        if (other) setRestaurantId(other.id);
      }
      setDeleteTarget(null);
      refresh();
    } catch {
      toast({ title: "Bağlantı hatası", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const handleSwitch = (id: number) => {
    setRestaurantId(id);
    const r = restaurants.find(x => x.id === id);
    if (r) setTimeout(() => window.location.assign("/"), 200);
  };

  const adminUrl = (id: number) => `https://${PRODUCTION_DOMAIN}/admin-panel/?restaurant=${id}`;
  const garsonUrl = (id: number) => `https://${PRODUCTION_DOMAIN}/garson-panel/?restaurant=${id}`;
  const courierUrl = (id: number) => `https://${PRODUCTION_DOMAIN}/courier-panel/?restaurant=${id}`;
  const customerUrl = (id: number) => `https://${PRODUCTION_DOMAIN}/mobile/restaurant/${id}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Restoranlar</h1>
          <p className="text-muted-foreground mt-1">Sisteme kayıtlı tüm işletmeleri yönetin</p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
          onClick={() => { setEditTarget(null); setShowModal(true); }}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl font-semibold shadow hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Restoran Ekle
        </motion.button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">Yükleniyor...</div>
      ) : restaurants.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Building2 className="w-12 h-12 text-muted-foreground/40 mb-4" />
          <p className="text-lg font-semibold text-muted-foreground">Henüz restoran eklenmedi</p>
          <p className="text-sm text-muted-foreground/70 mt-1">Yukarıdaki butona tıklayarak ilk restoranınızı ekleyin</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {restaurants.map(r => {
            const isActive = r.id === restaurantId;
            return (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`bg-card border-2 rounded-2xl p-5 shadow-sm transition-all ${isActive ? "border-primary/40 shadow-primary/10 shadow-md bg-primary/3" : "border-border hover:border-border/80"}`}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isActive ? "bg-primary text-white" : "bg-muted"}`}>
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-base leading-tight">{r.name}</h3>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Aktif
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">ID: #{r.id} · {r.category}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => { setEditTarget(r); setShowModal(true); }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-muted transition-colors"
                      title="Düzenle"
                    >
                      <Pencil className="w-4 h-4 text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(r)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-red-50 transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 text-sm mb-4">
                  {r.address && (
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <MapPin className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span className="text-xs">{r.address}</span>
                    </div>
                  )}
                  {(r.phone1 || r.phone2) && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="text-xs">{[r.phone1, r.phone2].filter(Boolean).join(" · ")}</span>
                    </div>
                  )}
                  {r.authorizedName && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="text-xs">{r.authorizedName}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 mb-3">
                  {!isActive && (
                    <button
                      onClick={() => handleSwitch(r.id)}
                      className="flex-1 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors"
                    >
                      Bu Restorana Geç
                    </button>
                  )}
                  {isActive && (
                    <div className="flex-1 py-2 rounded-xl bg-primary/10 text-primary text-xs font-semibold text-center">
                      Şu an aktif
                    </div>
                  )}
                </div>

                <div className="border-t border-border/50 pt-3">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Panel Linkleri</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { label: "Müşteri", url: customerUrl(r.id) },
                      { label: "Garson", url: garsonUrl(r.id) },
                      { label: "Kurye", url: courierUrl(r.id) },
                      { label: "Admin", url: adminUrl(r.id) },
                    ].map(({ label, url }) => (
                      <a
                        key={label}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {showModal && (
          <RestaurantModal
            mode={editTarget ? "edit" : "create"}
            initial={editTarget ?? undefined}
            onClose={() => { setShowModal(false); setEditTarget(null); }}
            onSaved={handleSaved}
          />
        )}
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={() => !deleting && setDeleteTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-card rounded-2xl shadow-2xl w-full max-w-sm p-6"
            >
              <div className="flex flex-col items-center text-center gap-3 mb-6">
                <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7 text-red-500" />
                </div>
                <h2 className="text-lg font-bold text-foreground">Restoranı Sil</h2>
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">"{deleteTarget.name}"</span> restoranını ve tüm ilişkili verilerini kalıcı olarak silmek istediğinize emin misiniz?
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors disabled:opacity-50"
                >
                  Vazgeç
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 py-2.5 rounded-xl bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {deleting ? "Siliniyor..." : "Evet, Sil"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
