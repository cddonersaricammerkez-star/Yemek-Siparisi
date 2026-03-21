import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, X, Phone, User, CheckCircle, XCircle, Banknote, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Courier = {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
};

type CashSummary = {
  cashEarned: number;
  cashCollected: number;
  pendingCash: number;
  cardEarned: number;
  cardCollected: number;
  pendingCard: number;
  collections: { id: number; paymentType: string; amount: number; note: string | null; collectedAt: string }[];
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

const formatCurrency = (n: number) =>
  new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);

export default function Couriers() {
  const { couriers, loading, refresh } = useCouriers();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", isActive: true });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const [collectingCourier, setCollectingCourier] = useState<Courier | null>(null);
  const [collectPaymentType, setCollectPaymentType] = useState<"cash" | "card">("cash");
  const [collectAmount, setCollectAmount] = useState("");
  const [collectNote, setCollectNote] = useState("");
  const [collecting, setCollecting] = useState(false);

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

  const closeCollectModal = () => {
    setCollectingCourier(null);
    setCollectAmount("");
    setCollectNote("");
    setCollectPaymentType("cash");
  };

  const handleCollect = async () => {
    if (!collectingCourier) return;
    const amount = parseFloat(collectAmount.replace(",", "."));
    if (!amount || amount <= 0) {
      toast({ title: "Geçerli bir tutar girin", variant: "destructive" });
      return;
    }
    setCollecting(true);
    try {
      const res = await fetch(`/api/couriers/${collectingCourier.id}/collect-cash`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, paymentType: collectPaymentType, note: collectNote || undefined }),
      });
      if (!res.ok) throw new Error();
      const label = collectPaymentType === "cash" ? "Nakit tahsilat" : "Kart slip tahsilatı";
      toast({ title: `${label} kaydedildi`, description: `${formatCurrency(amount)} tahsil edildi.` });
      closeCollectModal();
    } catch {
      toast({ title: "Hata", description: "Tahsilat kaydedilemedi.", variant: "destructive" });
    } finally {
      setCollecting(false);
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
                <CourierRow
                  key={c.id}
                  courier={c}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onToggle={handleToggleActive}
                  onCollectCash={() => { setCollectPaymentType("cash"); setCollectingCourier(c); }}
                  onCollectCard={() => { setCollectPaymentType("card"); setCollectingCourier(c); }}
                />
              ))}
            </div>
          )}
          {inactiveCouriers.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Pasif ({inactiveCouriers.length})</h2>
              {inactiveCouriers.map(c => (
                <CourierRow
                  key={c.id}
                  courier={c}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                  onToggle={handleToggleActive}
                  onCollectCash={() => { setCollectPaymentType("cash"); setCollectingCourier(c); }}
                  onCollectCard={() => { setCollectPaymentType("card"); setCollectingCourier(c); }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tahsilat Modalı (Nakit / Kart) */}
      {collectingCourier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={closeCollectModal} />
          <div className="bg-card w-full max-w-sm rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className={`px-6 py-4 border-b border-border flex justify-between items-center ${
              collectPaymentType === "cash" ? "bg-green-50 dark:bg-green-950/30" : "bg-blue-50 dark:bg-blue-950/30"
            }`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  collectPaymentType === "cash" ? "bg-green-500/10" : "bg-blue-500/10"
                }`}>
                  <Banknote className={`w-5 h-5 ${collectPaymentType === "cash" ? "text-green-600" : "text-blue-600"}`} />
                </div>
                <div>
                  <h2 className="text-lg font-bold">
                    {collectPaymentType === "cash" ? "💵 Nakit Tahsil Et" : "💳 Kart Slip Tahsil Et"}
                  </h2>
                  <p className="text-xs text-muted-foreground">{collectingCourier.firstName} {collectingCourier.lastName}</p>
                </div>
              </div>
              <button onClick={closeCollectModal} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {collectPaymentType === "card" && (
                <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3 text-xs text-blue-700 dark:text-blue-400">
                  Kuryeden teslim alınan POS slip toplamını girin. Bu tutar kurye kart bakiyesinden düşülür.
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">
                  {collectPaymentType === "cash" ? "Tahsil Edilen Nakit" : "Slip Toplamı"} <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={collectAmount}
                    onChange={e => setCollectAmount(e.target.value)}
                    placeholder="0.00"
                    className={`w-full px-4 py-3 pr-12 bg-secondary/50 border border-border rounded-xl focus:outline-none text-lg font-bold ${
                      collectPaymentType === "cash" ? "focus:ring-2 focus:ring-green-500/50" : "focus:ring-2 focus:ring-blue-500/50"
                    }`}
                    autoFocus
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">₺</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-muted-foreground">Not (opsiyonel)</label>
                <input
                  value={collectNote}
                  onChange={e => setCollectNote(e.target.value)}
                  placeholder={collectPaymentType === "cash" ? "Örn: Akşam tahsilatı" : "Örn: Sabah slipleri"}
                  className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 text-sm"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeCollectModal}
                  className="flex-1 py-3 font-semibold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={handleCollect}
                  disabled={collecting || !collectAmount}
                  className={`flex-1 py-3 font-bold rounded-xl text-white transition-colors disabled:opacity-70 flex items-center justify-center gap-2 ${
                    collectPaymentType === "cash" ? "bg-green-600 hover:bg-green-700" : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  {collecting ? "Kaydediliyor..." : "Tahsil Et"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Kurye Ekle/Düzenle Modalı */}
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

function CourierRow({ courier, onEdit, onDelete, onToggle, onCollectCash, onCollectCard }: {
  courier: Courier;
  onEdit: (c: Courier) => void;
  onDelete: (id: number) => void;
  onToggle: (c: Courier) => void;
  onCollectCash: () => void;
  onCollectCard: () => void;
}) {
  const [summary, setSummary] = useState<CashSummary | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const load = () => fetch(`/api/couriers/${courier.id}/cash-summary`)
      .then(r => r.json())
      .then(setSummary)
      .catch(() => {});
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [courier.id]);

  const hasPendingCash = summary && summary.pendingCash > 0;
  const hasPendingCard = summary && summary.pendingCard > 0;

  return (
    <div className={`bg-card border rounded-2xl shadow-subtle transition-opacity ${!courier.isActive ? "opacity-60" : ""}`}>
      <div className="px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-bold text-primary">{courier.firstName[0]}{courier.lastName[0]}</span>
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm text-foreground">{courier.firstName} {courier.lastName}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Phone className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">{courier.phone}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
          {(hasPendingCash || hasPendingCard) && (
            <button
              onClick={() => setExpanded(e => !e)}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 hover:bg-amber-200 transition-colors"
            >
              {hasPendingCash && <span>💵 {formatCurrency(summary!.pendingCash)}</span>}
              {hasPendingCash && hasPendingCard && <span className="text-amber-400">·</span>}
              {hasPendingCard && <span>💳 {formatCurrency(summary!.pendingCard)}</span>}
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          )}
          <button
            onClick={onCollectCash}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400 transition-colors"
            title="Nakit Tahsil Et"
          >
            💵 Nakit
          </button>
          <button
            onClick={onCollectCard}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-400 transition-colors"
            title="Kart Slip Tahsil Et"
          >
            💳 Kart
          </button>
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

      {expanded && summary && (
        <div className="border-t border-border/60 px-5 py-4 space-y-4">
          {/* Nakit özeti */}
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase mb-2">💵 Nakit</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-secondary/40 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Kazandı</p>
                <p className="font-bold text-sm">{formatCurrency(summary.cashEarned)}</p>
              </div>
              <div className="bg-green-50 dark:bg-green-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Teslim</p>
                <p className="font-bold text-sm text-green-600">{formatCurrency(summary.cashCollected)}</p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Bekleyen</p>
                <p className="font-bold text-sm text-amber-600">{formatCurrency(summary.pendingCash)}</p>
              </div>
            </div>
          </div>
          {/* Kart özeti */}
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase mb-2">💳 Kart (POS)</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-secondary/40 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Kazandı</p>
                <p className="font-bold text-sm">{formatCurrency(summary.cardEarned)}</p>
              </div>
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Slip Teslim</p>
                <p className="font-bold text-sm text-blue-600">{formatCurrency(summary.cardCollected)}</p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Bekleyen</p>
                <p className="font-bold text-sm text-amber-600">{formatCurrency(summary.pendingCard)}</p>
              </div>
            </div>
          </div>
          {summary.collections.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-muted-foreground uppercase">Son Tahsilatlar</p>
              {summary.collections.slice(0, 6).map(c => (
                <div key={c.id} className="flex items-center justify-between text-sm px-3 py-2 bg-secondary/30 rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                      c.paymentType === "cash"
                        ? "bg-green-100 text-green-700"
                        : "bg-blue-100 text-blue-700"
                    }`}>
                      {c.paymentType === "cash" ? "Nakit" : "Kart"}
                    </span>
                    <span className="font-semibold">{formatCurrency(c.amount)}</span>
                    {c.note && <span className="text-muted-foreground text-xs">· {c.note}</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(c.collectedAt).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
