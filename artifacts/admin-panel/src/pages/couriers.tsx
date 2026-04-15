import { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Trash2, Edit2, X, Phone, User, CheckCircle, XCircle, Banknote, ChevronDown, ChevronUp, Lock, Hash, Copy, Clock, Share2, QrCode, Send, PackageCheck, Hourglass } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useToast } from "@/hooks/use-toast";
import { formatPhone, rawPhone } from "@/lib/format";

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

/* ── 4-digit PIN input component ───────────────────────── */
function PinInput({
  digits,
  onChange,
  disabled,
  error,
}: {
  digits: string[];
  onChange: (digits: string[]) => void;
  disabled?: boolean;
  error?: boolean;
}) {
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];

  useEffect(() => {
    refs[0].current?.focus();
  }, []);

  const handleChange = (i: number, val: string) => {
    const d = val.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = d;
    onChange(next);
    if (d && i < 3) refs[i + 1].current?.focus();
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      refs[i - 1].current?.focus();
    }
  };

  return (
    <div className="flex gap-3 justify-center">
      {refs.map((ref, i) => (
        <input
          key={i}
          ref={ref}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digits[i]}
          disabled={disabled}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          className={`w-14 h-14 text-center text-2xl font-bold rounded-2xl border-2 bg-secondary/50 focus:outline-none transition-all ${
            error
              ? "border-destructive text-destructive animate-pulse"
              : digits[i]
              ? "border-primary text-primary"
              : "border-border"
          } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
        />
      ))}
    </div>
  );
}

export default function Couriers() {
  const { couriers, loading, refresh } = useCouriers();
  const [showLinkModal, setShowLinkModal] = useState(false);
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
  const [collectingCourierPendingCash, setCollectingCourierPendingCash] = useState(0);
  const [collectingCourierPendingCard, setCollectingCourierPendingCard] = useState(0);

  /* ── Manuel Görev Gönder ── */
  type ManualTask = { id: number; courierId: number; amount: number; note: string | null; status: string; createdAt: string };
  const [manualCourierId, setManualCourierId] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [sendingTask, setSendingTask] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);
  const [manualTasks, setManualTasks] = useState<ManualTask[]>([]);

  const loadManualTasks = useCallback(async () => {
    const res = await fetch("/api/couriers/manual-tasks");
    if (res.ok) setManualTasks(await res.json());
  }, []);

  useEffect(() => { loadManualTasks(); }, [loadManualTasks]);

  const deleteManualTask = async (id: number) => {
    setDeletingTaskId(id);
    try {
      const res = await fetch(`/api/couriers/manual-tasks/${id}`, { method: "DELETE" });
      if (res.ok) { toast({ title: "Görev silindi" }); loadManualTasks(); }
    } finally { setDeletingTaskId(null); }
  };

  const sendManualTask = async () => {
    if (!manualCourierId || !manualAmount || Number(manualAmount) <= 0) return;
    setSendingTask(true);
    try {
      const res = await fetch("/api/couriers/manual-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: Number(manualCourierId), amount: Number(manualAmount), note: manualNote || undefined }),
      });
      if (res.ok) {
        toast({ title: "Görev gönderildi" });
        setManualAmount(""); setManualNote("");
        loadManualTasks();
      }
    } finally { setSendingTask(false); }
  };

  /* ── Kod ile tahsilat ── */
  const [codeGenOpen, setCodeGenOpen] = useState(false);
  const [codeGenCourier, setCodeGenCourier] = useState<Courier | null>(null);
  const [codeGenAmount, setCodeGenAmount] = useState("");
  const [codeGenPaymentType, setCodeGenPaymentType] = useState<"cash" | "card">("cash");
  const [codeGenNote, setCodeGenNote] = useState("");
  const [codeGenLoading, setCodeGenLoading] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [generatedCodeExpiresAt, setGeneratedCodeExpiresAt] = useState<Date | null>(null);
  const [codeTimeLeft, setCodeTimeLeft] = useState(0);

  const openCodeGen = (c: Courier) => {
    setCodeGenCourier(c);
    setCodeGenAmount("");
    setCodeGenPaymentType("cash");
    setCodeGenNote("");
    setGeneratedCode(null);
    setGeneratedCodeExpiresAt(null);
    setCodeGenOpen(true);
  };

  const closeCodeGen = () => {
    setCodeGenOpen(false);
    setCodeGenCourier(null);
    setGeneratedCode(null);
    setGeneratedCodeExpiresAt(null);
  };

  const handleGenerateCode = async () => {
    if (!codeGenCourier) return;
    const amount = parseFloat(codeGenAmount.replace(",", "."));
    if (!amount || amount <= 0) {
      toast({ title: "Geçerli bir tutar girin", variant: "destructive" });
      return;
    }
    setCodeGenLoading(true);
    try {
      const res = await fetch(`/api/couriers/${codeGenCourier.id}/generate-collection-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, paymentType: codeGenPaymentType, note: codeGenNote || undefined }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setGeneratedCode(data.code);
      setGeneratedCodeExpiresAt(new Date(data.expiresAt));
    } catch {
      toast({ title: "Hata", description: "Kod oluşturulamadı.", variant: "destructive" });
    } finally {
      setCodeGenLoading(false);
    }
  };

  useEffect(() => {
    if (!generatedCodeExpiresAt) { setCodeTimeLeft(0); return; }
    const tick = () => {
      const left = Math.max(0, Math.round((generatedCodeExpiresAt.getTime() - Date.now()) / 1000));
      setCodeTimeLeft(left);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [generatedCodeExpiresAt]);

  /* ── PIN state ── */
  const [hasPin, setHasPin] = useState(false);

  const [pinVerifyOpen, setPinVerifyOpen] = useState(false);
  const [pinVerifyDigits, setPinVerifyDigits] = useState(["", "", "", ""]);
  const [pinVerifyError, setPinVerifyError] = useState(false);
  const [pinVerifying, setPinVerifying] = useState(false);
  const [pendingType, setPendingType] = useState<"cash" | "card">("cash");
  const [pendingCourier, setPendingCourier] = useState<Courier | null>(null);

  const fetchPinStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/collection-pin");
      if (res.ok) {
        const data = await res.json();
        setHasPin(data.enabled ?? false);
      }
    } catch {}
  }, []);

  useEffect(() => { fetchPinStatus(); }, [fetchPinStatus]);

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
        body: JSON.stringify({ ...form, phone: rawPhone(form.phone) }),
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
      const res = await fetch(`/api/couriers/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        toast({ title: "Hata", description: body.error ?? "Kurye silinemedi", variant: "destructive" });
        return;
      }
      toast({ title: "Kurye silindi" });
      refresh();
    } catch {
      toast({ title: "Hata", description: "Bağlantı hatası", variant: "destructive" });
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
    setCollectingCourierPendingCash(0);
    setCollectingCourierPendingCard(0);
  };

  const handleCollect = async () => {
    if (!collectingCourier) return;
    const amount = parseFloat(collectAmount.replace(",", "."));
    if (!amount || amount <= 0) {
      toast({ title: "Geçerli bir tutar girin", variant: "destructive" });
      return;
    }
    if (collectPaymentType === "cash" && amount > collectingCourierPendingCash) {
      toast({
        title: "Yetersiz nakit",
        description: `${collectingCourier.firstName} ${collectingCourier.lastName} kuryesinde bu kadar nakit yok. Mevcut: ${formatCurrency(collectingCourierPendingCash)}`,
        variant: "destructive",
      });
      return;
    }
    if (collectPaymentType === "card" && amount > collectingCourierPendingCard) {
      toast({
        title: "Yetersiz kart bakiyesi",
        description: `${collectingCourier.firstName} ${collectingCourier.lastName} kuryesinde bu kadar kart bakiyesi yok. Mevcut: ${formatCurrency(collectingCourierPendingCard)}`,
        variant: "destructive",
      });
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

  /* ── PIN: request collect (check PIN first) ── */
  const requestCollect = (type: "cash" | "card", courier: Courier, pendingCash: number, pendingCard: number) => {
    setCollectingCourierPendingCash(pendingCash);
    setCollectingCourierPendingCard(pendingCard);
    if (hasPin) {
      setPendingType(type);
      setPendingCourier(courier);
      setPinVerifyDigits(["", "", "", ""]);
      setPinVerifyError(false);
      setPinVerifyOpen(true);
    } else {
      setCollectPaymentType(type);
      setCollectingCourier(courier);
    }
  };

  /* ── PIN: verify ── */
  const handlePinVerify = async () => {
    const pin = pinVerifyDigits.join("");
    if (pin.length !== 4) return;
    setPinVerifying(true);
    setPinVerifyError(false);
    try {
      const res = await fetch("/api/admin/collection-pin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.success) {
        setPinVerifyOpen(false);
        setCollectPaymentType(pendingType);
        setCollectingCourier(pendingCourier);
      } else {
        setPinVerifyError(true);
        setPinVerifyDigits(["", "", "", ""]);
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    } finally {
      setPinVerifying(false);
    }
  };

  /* ── auto-verify when all 4 digits entered ── */
  useEffect(() => {
    if (pinVerifyOpen && pinVerifyDigits.join("").length === 4 && !pinVerifying) {
      handlePinVerify();
    }
  }, [pinVerifyDigits]);

  const activeCouriers = couriers.filter(c => c.isActive);
  const inactiveCouriers = couriers.filter(c => !c.isActive);

  return (
    <div className="space-y-8 relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Kurye Yönetimi</h1>
          <p className="text-muted-foreground mt-1">{activeCouriers.length} aktif · {inactiveCouriers.length} pasif kurye</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowLinkModal(true)}
            className="px-5 py-3 bg-card hover:bg-secondary border border-border text-foreground rounded-xl font-semibold transition-all flex items-center gap-2 active:scale-95 shadow-sm"
          >
            <QrCode className="w-4 h-4 text-primary" /> Kurye Paneli Linki
          </button>
          <button
            onClick={() => { resetForm(); setIsModalOpen(true); }}
            className="px-6 py-3 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95"
          >
            <Plus className="w-5 h-5" /> Kurye Ekle
          </button>
        </div>
      </div>

      {/* ── Manuel Görev Gönder ── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-foreground flex items-center gap-2"><Send className="w-4 h-4 text-primary" /> Manuel Paket Gönder</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={manualCourierId}
            onChange={e => setManualCourierId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Kurye seç…</option>
            {couriers.filter(c => c.isActive).map(c => (
              <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            placeholder="Tutar (₺)"
            value={manualAmount}
            onChange={e => setManualAmount(e.target.value)}
            className="w-36 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <input
            type="text"
            placeholder="Not (opsiyonel)"
            value={manualNote}
            onChange={e => setManualNote(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button
            onClick={sendManualTask}
            disabled={sendingTask || !manualCourierId || !manualAmount || Number(manualAmount) <= 0}
            className="px-5 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            <Send className="w-4 h-4" /> Gönder
          </button>
        </div>

        {/* Son görevler listesi */}
        {manualTasks.length > 0 && (
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {manualTasks.slice(0, 20).map(task => {
              const courier = couriers.find(c => c.id === task.courierId);
              const statusIcon = task.status === "delivered"
                ? <PackageCheck className="w-3.5 h-3.5 text-green-500" />
                : task.status === "accepted"
                ? <Hourglass className="w-3.5 h-3.5 text-blue-500" />
                : <Clock className="w-3.5 h-3.5 text-amber-500" />;
              const statusLabel = task.status === "delivered" ? "Teslim edildi" : task.status === "accepted" ? "Kabul edildi" : "Bekliyor";
              return (
                <div key={task.id} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-secondary/40 text-sm">
                  {statusIcon}
                  <span className="font-medium">{courier ? `${courier.firstName} ${courier.lastName}` : `#${task.courierId}`}</span>
                  <span className="font-bold text-primary">₺{task.amount.toFixed(2)}</span>
                  {task.note && <span className="text-muted-foreground truncate flex-1">{task.note}</span>}
                  <span className="ml-auto text-xs text-muted-foreground whitespace-nowrap">{statusLabel}</span>
                  <button
                    onClick={() => deleteManualTask(task.id)}
                    disabled={deletingTaskId === task.id}
                    className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40 flex-shrink-0"
                    title="Görevi Sil"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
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
                  onCollectCash={(pc, pcd) => requestCollect("cash", c, pc, pcd)}
                  onCollectCard={(pc, pcd) => requestCollect("card", c, pc, pcd)}
                  onGenerateCode={() => openCodeGen(c)}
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
                  onCollectCash={(pc, pcd) => requestCollect("cash", c, pc, pcd)}
                  onCollectCard={(pc, pcd) => requestCollect("card", c, pc, pcd)}
                  onGenerateCode={() => openCodeGen(c)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* PIN Doğrulama Modalı */}
      {pinVerifyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setPinVerifyOpen(false)} />
          <div className="bg-card w-full max-w-xs rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 pt-6 pb-2 text-center">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <Lock className="w-6 h-6 text-primary" />
              </div>
              <h2 className="text-xl font-bold mb-1">Tahsilat Şifresi</h2>
              <p className="text-sm text-muted-foreground mb-5">
                {pendingCourier?.firstName} {pendingCourier?.lastName} için{" "}
                {pendingType === "cash" ? "💵 nakit" : "💳 kart"} tahsilatı yapmak için şifreyi girin
              </p>
              <PinInput
                digits={pinVerifyDigits}
                onChange={d => { setPinVerifyError(false); setPinVerifyDigits(d); }}
                disabled={pinVerifying}
                error={pinVerifyError}
              />
              {pinVerifyError && (
                <p className="text-xs text-destructive font-semibold mt-3">Yanlış şifre. Tekrar deneyin.</p>
              )}
            </div>
            <div className="p-6 flex gap-3">
              <button
                onClick={() => setPinVerifyOpen(false)}
                className="flex-1 py-3 font-semibold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
              >
                İptal
              </button>
              <button
                onClick={handlePinVerify}
                disabled={pinVerifyDigits.join("").length !== 4 || pinVerifying}
                className="flex-1 py-3 font-bold rounded-xl bg-primary hover:bg-primary/90 text-white transition-colors disabled:opacity-50"
              >
                {pinVerifying ? "..." : "Doğrula"}
              </button>
            </div>
          </div>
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
              {/* Mevcut bakiye bilgisi */}
              {collectPaymentType === "cash" ? (
                <div className={`rounded-xl px-4 py-3 text-xs border flex items-center justify-between ${
                  collectingCourierPendingCash <= 0
                    ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
                    : "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400"
                }`}>
                  <span>Kuryedeki mevcut nakit</span>
                  <span className="font-bold text-sm">{formatCurrency(collectingCourierPendingCash)}</span>
                </div>
              ) : (
                <div className={`rounded-xl px-4 py-3 text-xs border flex items-center justify-between ${
                  collectingCourierPendingCard <= 0
                    ? "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
                    : "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400"
                }`}>
                  <span>Kuryedeki mevcut kart bakiyesi</span>
                  <span className="font-bold text-sm">{formatCurrency(collectingCourierPendingCard)}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold">
                  {collectPaymentType === "cash" ? "Tahsil Edilen Nakit" : "Slip Toplamı"} <span className="text-destructive">*</span>
                </label>
                {(() => {
                  const entered = parseFloat(collectAmount.replace(",", ".")) || 0;
                  const limit = collectPaymentType === "cash" ? collectingCourierPendingCash : collectingCourierPendingCard;
                  const isOver = entered > 0 && entered > limit;
                  return (
                    <>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={collectAmount}
                          onChange={e => setCollectAmount(e.target.value)}
                          placeholder="0.00"
                          className={`w-full px-4 py-3 pr-12 bg-secondary/50 border rounded-xl focus:outline-none text-lg font-bold transition-colors ${
                            isOver
                              ? "border-destructive ring-2 ring-destructive/30"
                              : collectPaymentType === "cash"
                              ? "border-border focus:ring-2 focus:ring-green-500/50"
                              : "border-border focus:ring-2 focus:ring-blue-500/50"
                          }`}
                          autoFocus
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">₺</span>
                      </div>
                      {isOver && (
                        <p className="text-xs text-destructive font-semibold flex items-center gap-1">
                          ⚠ Kuryede bu kadar {collectPaymentType === "cash" ? "nakit" : "kart bakiyesi"} yok! Maks: {formatCurrency(limit)}
                        </p>
                      )}
                    </>
                  );
                })()}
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
                  disabled={collecting || !collectAmount || (() => {
                    const entered = parseFloat(collectAmount.replace(",", ".")) || 0;
                    const limit = collectPaymentType === "cash" ? collectingCourierPendingCash : collectingCourierPendingCard;
                    return entered > 0 && entered > limit;
                  })()}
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

      {/* Kod ile Tahsilat Modalı */}
      {codeGenOpen && codeGenCourier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={!generatedCode ? closeCodeGen : undefined} />
          <div className="bg-card w-full max-w-sm rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            {!generatedCode ? (
              <>
                <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-violet-50 dark:bg-violet-950/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-violet-500/10 flex items-center justify-center">
                      <Hash className="w-5 h-5 text-violet-600" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Tahsilat Kodu Oluştur</h2>
                      <p className="text-xs text-muted-foreground">{codeGenCourier.firstName} {codeGenCourier.lastName}</p>
                    </div>
                  </div>
                  <button onClick={closeCodeGen} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-6 space-y-4">
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCodeGenPaymentType("cash")}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${codeGenPaymentType === "cash" ? "bg-green-500 text-white shadow-md" : "bg-secondary text-muted-foreground hover:bg-secondary/70"}`}
                    >💵 Nakit</button>
                    <button
                      onClick={() => setCodeGenPaymentType("card")}
                      className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${codeGenPaymentType === "card" ? "bg-blue-500 text-white shadow-md" : "bg-secondary text-muted-foreground hover:bg-secondary/70"}`}
                    >💳 Kart</button>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold">Tahsil Edilecek Tutar <span className="text-destructive">*</span></label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={codeGenAmount}
                        onChange={e => setCodeGenAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full px-4 py-3 pr-12 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/50 text-lg font-bold"
                        autoFocus
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">₺</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-semibold text-muted-foreground">Not (opsiyonel)</label>
                    <input
                      value={codeGenNote}
                      onChange={e => setCodeGenNote(e.target.value)}
                      placeholder="Örn: Akşam tahsilatı"
                      className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/30 text-sm"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground text-center">Kod oluşturulduktan sonra kurye 10 dakika içinde girmeli.</p>
                  <div className="flex gap-3">
                    <button onClick={closeCodeGen} className="flex-1 py-3 font-semibold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors">
                      İptal
                    </button>
                    <button
                      onClick={handleGenerateCode}
                      disabled={codeGenLoading || !codeGenAmount}
                      className="flex-1 py-3 font-bold rounded-xl bg-violet-600 hover:bg-violet-700 text-white transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <Hash className="w-4 h-4" />
                      {codeGenLoading ? "Oluşturuluyor..." : "Kod Oluştur"}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-violet-50 dark:bg-violet-950/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-violet-500/10 flex items-center justify-center">
                      <Hash className="w-5 h-5 text-violet-600" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold">Tahsilat Kodu</h2>
                      <p className="text-xs text-muted-foreground">{codeGenCourier.firstName} {codeGenCourier.lastName}</p>
                    </div>
                  </div>
                </div>
                <div className="p-6 space-y-5 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground mb-2">Bu kodu kuryeye söyleyin</p>
                    <div className="flex items-center justify-center gap-3">
                      <span className="text-5xl font-black tracking-[0.2em] text-violet-600 font-mono">
                        {generatedCode}
                      </span>
                      <button
                        onClick={() => { navigator.clipboard.writeText(generatedCode!); toast({ title: "Kod kopyalandı" }); }}
                        className="p-2 hover:bg-violet-100 dark:hover:bg-violet-900/30 rounded-lg transition-colors"
                        title="Kopyala"
                      >
                        <Copy className="w-5 h-5 text-violet-600" />
                      </button>
                    </div>
                    <div className={`mt-3 inline-flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-full ${
                      codeTimeLeft > 60 ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : codeTimeLeft > 0 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-500"
                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    }`}>
                      <Clock className="w-3.5 h-3.5" />
                      {codeTimeLeft > 0 ? `${Math.floor(codeTimeLeft / 60)}:${String(codeTimeLeft % 60).padStart(2, "0")} kaldı` : "Süresi doldu"}
                    </div>
                  </div>
                  <div className="bg-secondary/40 rounded-2xl p-4 space-y-2 text-left">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tutar</span>
                      <span className="font-bold">{formatCurrency(parseFloat(codeGenAmount.replace(",", ".")) || 0)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tür</span>
                      <span className="font-bold">{codeGenPaymentType === "cash" ? "💵 Nakit" : "💳 Kart"}</span>
                    </div>
                    {codeGenNote && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Not</span>
                        <span className="font-semibold">{codeGenNote}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">Kurye bu kodu panelinden girdikten sonra tutar otomatik düşecek.</p>
                  <button onClick={closeCodeGen} className="w-full py-3 font-bold rounded-xl bg-violet-600 hover:bg-violet-700 text-white transition-colors">
                    Tamam
                  </button>
                </div>
              </>
            )}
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
                  onChange={e => setForm(f => ({ ...f, phone: formatPhone(e.target.value) }))}
                  placeholder="0532 720 31 33"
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

      {/* Kurye Paneli Link & QR Kod Modal */}
      {showLinkModal && (() => {
        const courierUrl = `${window.location.origin}/courier-panel/`;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setShowLinkModal(false)} />
            <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6 flex flex-col items-center gap-5">
              <button
                onClick={() => setShowLinkModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center">
                <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-3">
                  <span className="text-2xl">🛵</span>
                </div>
                <h2 className="text-lg font-bold text-foreground">Kurye Paneli Linki</h2>
                <p className="text-sm text-muted-foreground mt-1">QR kodu okutun veya linki paylaşın</p>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
                <QRCodeSVG value={courierUrl} size={180} bgColor="#ffffff" fgColor="#1a1a1a" level="M" />
              </div>

              <div className="w-full bg-secondary/50 rounded-xl px-4 py-3 flex items-center gap-3 border border-border">
                <span className="flex-1 text-xs text-muted-foreground font-mono truncate">{courierUrl}</span>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(courierUrl).then(() =>
                      toast({ title: "Link kopyalandı!", description: courierUrl })
                    );
                  }}
                  className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors"
                  title="Kopyala"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <a
                  href={courierUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-shrink-0 p-2 rounded-lg hover:bg-secondary text-primary transition-colors"
                  title="Aç"
                >
                  <Share2 className="w-4 h-4" />
                </a>
              </div>

              <div className="w-full space-y-2">
                <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
                  <span className="text-lg leading-none mt-0.5">🤖</span>
                  <div className="text-xs text-blue-700 dark:text-blue-300">
                    <span className="font-bold block mb-0.5">Android</span>
                    Chrome'da açın → Menü (⋮) → <strong>Ana ekrana ekle</strong>
                  </div>
                </div>
                <div className="flex items-start gap-3 bg-slate-50 dark:bg-slate-900/30 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3">
                  <span className="text-lg leading-none mt-0.5">🍎</span>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-bold block mb-0.5">iPhone</span>
                    Safari'de açın → Paylaş (□↑) → <strong>Ana Ekrana Ekle</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function CourierRow({ courier, onEdit, onDelete, onToggle, onCollectCash, onCollectCard, onGenerateCode }: {
  courier: Courier;
  onEdit: (c: Courier) => void;
  onDelete: (id: number) => void;
  onToggle: (c: Courier) => void;
  onCollectCash: (pendingCash: number, pendingCard: number) => void;
  onCollectCard: (pendingCash: number, pendingCard: number) => void;
  onGenerateCode: () => void;
}) {
  const [summary, setSummary] = useState<CashSummary | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const load = () => fetch(`/api/couriers/${courier.id}/cash-summary`)
      .then(r => r.json())
      .then(setSummary)
      .catch(() => {});
    load();
    const interval = setInterval(load, 5000);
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
              <span className="text-xs text-muted-foreground">{formatPhone(courier.phone)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
          {/* Bugün kazanılan özet — her zaman göster */}
          {summary && (summary.cashEarned > 0 || summary.cardEarned > 0) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-secondary text-muted-foreground">
              {summary.cashEarned > 0 && <span>💵 {formatCurrency(summary.cashEarned)}</span>}
              {summary.cashEarned > 0 && summary.cardEarned > 0 && <span>·</span>}
              {summary.cardEarned > 0 && <span>💳 {formatCurrency(summary.cardEarned)}</span>}
            </span>
          )}
          {/* Bekleyen bakiye varsa sarı vurgu */}
          {(hasPendingCash || hasPendingCard) && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
              {hasPendingCash && <span>⏳ {formatCurrency(summary!.pendingCash)}</span>}
              {hasPendingCash && hasPendingCard && <span className="text-amber-400">·</span>}
              {hasPendingCard && <span>💳 {formatCurrency(summary!.pendingCard)}</span>}
            </span>
          )}
          {/* Expand butonu her zaman görünür */}
          {summary && (
            <button
              onClick={() => setExpanded(e => !e)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full bg-secondary text-muted-foreground hover:bg-secondary/80 transition-colors"
              title="Detayları Göster"
            >
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            onClick={() => onCollectCash(summary?.pendingCash ?? 0, summary?.pendingCard ?? 0)}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400 transition-colors"
            title="Nakit Tahsil Et"
          >
            💵 Nakit
          </button>
          <button
            onClick={() => onCollectCard(summary?.pendingCash ?? 0, summary?.pendingCard ?? 0)}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-400 transition-colors"
            title="Kart Slip Tahsil Et"
          >
            💳 Kart
          </button>
          <button
            onClick={onGenerateCode}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-violet-100 text-violet-700 hover:bg-violet-200 dark:bg-violet-900/30 dark:text-violet-400 transition-colors"
            title="Kod ile Tahsil Et"
          >
            <Hash className="w-3 h-3" /> Kod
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
                <p className="text-xs text-muted-foreground mb-0.5">Bugün Kazandı</p>
                <p className="font-bold text-sm">{formatCurrency(summary.cashEarned)}</p>
              </div>
              <div className="bg-green-50 dark:bg-green-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Bugün Teslim</p>
                <p className="font-bold text-sm text-green-600">{formatCurrency(summary.cashCollected)}</p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Genel Bakiye</p>
                <p className="font-bold text-sm text-amber-600">{formatCurrency(summary.pendingCash)}</p>
              </div>
            </div>
          </div>
          {/* Kart özeti */}
          <div>
            <p className="text-xs font-bold text-muted-foreground uppercase mb-2">💳 Kart (POS)</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-secondary/40 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Bugün Kazandı</p>
                <p className="font-bold text-sm">{formatCurrency(summary.cardEarned)}</p>
              </div>
              <div className="bg-blue-50 dark:bg-blue-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Bugün Slip</p>
                <p className="font-bold text-sm text-blue-600">{formatCurrency(summary.cardCollected)}</p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-2.5">
                <p className="text-xs text-muted-foreground mb-0.5">Genel Bakiye</p>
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
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      c.paymentType === "cash"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                    }`}>
                      {c.paymentType === "cash" ? "💵 Nakit" : "💳 Kart"}
                    </span>
                    {c.note && <span className="text-xs text-muted-foreground truncate max-w-[100px]">{c.note}</span>}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-bold text-sm">{formatCurrency(c.amount)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(c.collectedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
