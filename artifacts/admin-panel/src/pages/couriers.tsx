import { useState } from "react";
import { Plus, Trash2, Edit2, X, Phone, User, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Courier = {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
};

function useCouriers() {
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/couriers");
      if (res.ok) setCouriers(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useState(() => { fetchAll(); });

  return { couriers, loading, refresh: fetchAll };
}

export default function Couriers() {
  const { couriers, loading, refresh } = useCouriers();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", isActive: true });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const resetForm = () => { setForm({ firstName: "", lastName: "", phone: "", isActive: true }); setEditingId(null); };

  const openEdit = (c: Courier) => {
    setForm({ firstName: c.firstName, lastName: c.lastName, phone: c.phone, isActive: c.isActive });
    setEditingId(c.id);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) {
      toast({ title: "Tüm alanları doldurun", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const url = editingId ? `/api/couriers/${editingId}` : "/api/couriers";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      toast({ title: editingId ? "Kurye güncellendi" : "Kurye eklendi" });
      setIsModalOpen(false);
      resetForm();
      refresh();
    } catch {
      toast({ title: "Hata", description: "İşlem tamamlanamadı.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bu kuryeyi silmek istediğinize emin misiniz?")) return;
    try {
      await fetch(`/api/couriers/${id}`, { method: "DELETE" });
      toast({ title: "Kurye silindi" });
      refresh();
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const handleToggleActive = async (c: Courier) => {
    try {
      await fetch(`/api/couriers/${c.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...c, isActive: !c.isActive }),
      });
      refresh();
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const activeCouriers = couriers.filter(c => c.isActive);
  const inactiveCouriers = couriers.filter(c => !c.isActive);

  return (
    <div className="space-y-8 relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Kurye Yönetimi</h1>
          <p className="text-muted-foreground mt-1">{activeCouriers.length} aktif · {inactiveCouriers.length} pasif kurye</p>
        </div>
        <button
          onClick={() => { resetForm(); setIsModalOpen(true); }}
          className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-5 h-5" /> Kurye Ekle
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="h-20 bg-secondary/50 animate-pulse rounded-2xl" />)}
        </div>
      ) : couriers.length === 0 ? (
        <div className="py-24 text-center border-2 border-dashed border-border rounded-2xl">
          <User className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
          <h3 className="text-lg font-bold">Henüz kurye yok</h3>
          <p className="text-muted-foreground text-sm mt-1">Kurye eklemek için "Kurye Ekle" butonuna tıklayın.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {activeCouriers.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Aktif ({activeCouriers.length})</h2>
              {activeCouriers.map(c => (
                <CourierRow key={c.id} courier={c} onEdit={openEdit} onDelete={handleDelete} onToggle={handleToggleActive} />
              ))}
            </div>
          )}
          {inactiveCouriers.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Pasif ({inactiveCouriers.length})</h2>
              {inactiveCouriers.map(c => (
                <CourierRow key={c.id} courier={c} onEdit={openEdit} onDelete={handleDelete} onToggle={handleToggleActive} />
              ))}
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => { setIsModalOpen(false); resetForm(); }} />
          <div className="bg-card w-full max-w-md rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <h2 className="text-xl font-bold">{editingId ? "Kuryeyi Düzenle" : "Yeni Kurye Ekle"}</h2>
              <button onClick={() => { setIsModalOpen(false); resetForm(); }} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Ad <span className="text-destructive">*</span></label>
                  <input
                    value={form.firstName}
                    onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))}
                    placeholder="Mehmet"
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold">Soyad <span className="text-destructive">*</span></label>
                  <input
                    value={form.lastName}
                    onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))}
                    placeholder="Yılmaz"
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">Telefon <span className="text-destructive">*</span></label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  placeholder="05xx xxx xx xx"
                  className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm"
                />
              </div>
              <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-secondary/30">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                  className="w-5 h-5 accent-primary"
                />
                <div>
                  <p className="font-semibold text-sm">Aktif</p>
                  <p className="text-xs text-muted-foreground">Aktif kuryeler sipariş atanabilir.</p>
                </div>
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => { setIsModalOpen(false); resetForm(); }} className="px-6 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors">
                  İptal
                </button>
                <button type="submit" disabled={saving} className="px-8 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 disabled:opacity-70">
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

function CourierRow({ courier, onEdit, onDelete, onToggle }: {
  courier: Courier;
  onEdit: (c: Courier) => void;
  onDelete: (id: number) => void;
  onToggle: (c: Courier) => void;
}) {
  return (
    <div className={`bg-card border rounded-2xl px-5 py-4 flex items-center justify-between gap-4 shadow-subtle transition-opacity ${!courier.isActive ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <span className="text-sm font-bold text-primary">{courier.firstName[0]}{courier.lastName[0]}</span>
        </div>
        <div>
          <p className="font-bold text-sm text-foreground">{courier.firstName} {courier.lastName}</p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Phone className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{courier.phone}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={() => onToggle(courier)}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-all ${
            courier.isActive ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20" : "bg-secondary text-muted-foreground hover:bg-secondary/80"
          }`}
        >
          {courier.isActive ? <><CheckCircle className="w-3 h-3" /> Aktif</> : <><XCircle className="w-3 h-3" /> Pasif</>}
        </button>
        <button onClick={() => onEdit(courier)} className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors">
          <Edit2 className="w-4 h-4" />
        </button>
        <button onClick={() => onDelete(courier.id)} className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
