import { useState, useEffect, useRef, useCallback } from "react";
import { Plus, Trash2, Edit2, X, Phone, User, CheckCircle, XCircle, Banknote, ChevronDown, ChevronUp, Lock, ShieldCheck, ShieldOff, KeyRound } from "lucide-react";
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

  /* ── PIN state ── */
  const [hasPin, setHasPin] = useState(false);
  const [pinStatusLoading, setPinStatusLoading] = useState(true);

  const [pinVerifyOpen, setPinVerifyOpen] = useState(false);
  const [pinVerifyDigits, setPinVerifyDigits] = useState(["", "", "", ""]);
  const [pinVerifyError, setPinVerifyError] = useState(false);
  const [pinVerifying, setPinVerifying] = useState(false);
  const [pendingType, setPendingType] = useState<"cash" | "card">("cash");
  const [pendingCourier, setPendingCourier] = useState<Courier | null>(null);

  const [pinSetOpen, setPinSetOpen] = useState(false);
  const [pinSetDigits, setPinSetDigits] = useState(["", "", "", ""]);
  const [pinSetConfirm, setPinSetConfirm] = useState(["", "", "", ""]);
  const [pinCurrentDigits, setPinCurrentDigits] = useState(["", "", "", ""]);
  const [pinCurrentError, setPinCurrentError] = useState(false);
  const [pinCurrentVerifying, setPinCurrentVerifying] = useState(false);
  const [pinSetStep, setPinSetStep] = useState<"verify-current" | "enter" | "confirm">("enter");
  const [pinSetError, setPinSetError] = useState("");
  const [pinSetSaving, setPinSetSaving] = useState(false);

  const fetchPinStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/collection-pin/status");
      if (res.ok) {
        const data = await res.json();
        setHasPin(data.hasPin);
      }
    } finally {
      setPinStatusLoading(false);
    }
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
      const res = await fetch("/api/collection-pin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.valid) {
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

  /* ── PIN: set/change ── */
  const openPinSet = () => {
    setPinSetDigits(["", "", "", ""]);
    setPinSetConfirm(["", "", "", ""]);
    setPinCurrentDigits(["", "", "", ""]);
    setPinCurrentError(false);
    setPinSetError("");
    setPinSetStep(hasPin ? "verify-current" : "enter");
    setPinSetOpen(true);
  };

  const handlePinSetVerifyCurrent = async () => {
    const pin = pinCurrentDigits.join("");
    if (pin.length !== 4) return;
    setPinCurrentVerifying(true);
    setPinCurrentError(false);
    try {
      const res = await fetch("/api/collection-pin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.valid) {
        setPinSetDigits(["", "", "", ""]);
        setPinSetStep("enter");
      } else {
        setPinCurrentError(true);
        setPinCurrentDigits(["", "", "", ""]);
      }
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    } finally {
      setPinCurrentVerifying(false);
    }
  };

  const handlePinSetNext = () => {
    const pin = pinSetDigits.join("");
    if (pin.length !== 4) return;
    setPinSetConfirm(["", "", "", ""]);
    setPinSetError("");
    setPinSetStep("confirm");
  };

  const handlePinSetSave = async () => {
    const pin = pinSetDigits.join("");
    const confirm = pinSetConfirm.join("");
    if (pin !== confirm) {
      setPinSetError("Şifreler eşleşmiyor. Tekrar deneyin.");
      setPinSetStep("enter");
      setPinSetDigits(["", "", "", ""]);
      setPinSetConfirm(["", "", "", ""]);
      return;
    }
    setPinSetSaving(true);
    try {
      const res = await fetch("/api/collection-pin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) throw new Error();
      setHasPin(true);
      setPinSetOpen(false);
      toast({ title: "Şifre kaydedildi", description: "Tahsilat şifresi başarıyla belirlendi." });
    } catch {
      toast({ title: "Hata", description: "Şifre kaydedilemedi.", variant: "destructive" });
    } finally {
      setPinSetSaving(false);
    }
  };

  const handlePinRemove = async () => {
    if (!confirm("Tahsilat şifresini kaldırmak istediğinize emin misiniz?")) return;
    try {
      await fetch("/api/collection-pin", { method: "DELETE" });
      setHasPin(false);
      toast({ title: "Şifre kaldırıldı" });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  /* ── auto-verify when all 4 digits entered ── */
  useEffect(() => {
    if (pinVerifyOpen && pinVerifyDigits.join("").length === 4 && !pinVerifying) {
      handlePinVerify();
    }
  }, [pinVerifyDigits]);

  useEffect(() => {
    if (pinSetOpen && pinSetStep === "verify-current" && pinCurrentDigits.join("").length === 4 && !pinCurrentVerifying) {
      handlePinSetVerifyCurrent();
    }
  }, [pinCurrentDigits]);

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

      {/* Tahsilat Güvenlik Şifresi */}
      {!pinStatusLoading && (
        <div className="bg-card border border-border rounded-2xl px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${hasPin ? "bg-emerald-500/10" : "bg-amber-500/10"}`}>
              {hasPin ? <ShieldCheck className="w-5 h-5 text-emerald-600" /> : <ShieldOff className="w-5 h-5 text-amber-600" />}
            </div>
            <div>
              <p className="font-bold text-sm">Tahsilat Güvenlik Şifresi</p>
              <p className="text-xs text-muted-foreground">
                {hasPin ? "🔐 Şifre aktif — tahsilat yapmak için 4 haneli şifre gerekli" : "🔓 Şifre yok — herkes tahsilat yapabilir"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={openPinSet}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {hasPin ? "Değiştir" : "Şifre Belirle"}
            </button>
          </div>
        </div>
      )}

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

      {/* PIN Belirleme / Değiştirme Modalı */}
      {pinSetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setPinSetOpen(false)} />
          <div className="bg-card w-full max-w-xs rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <h2 className="text-lg font-bold">{hasPin ? "Şifreyi Değiştir" : "Şifre Belirle"}</h2>
              <button onClick={() => setPinSetOpen(false)} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 pt-6 pb-2 text-center">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <KeyRound className="w-5 h-5 text-primary" />
              </div>
              {pinSetStep === "verify-current" ? (
                <>
                  <p className="text-sm text-muted-foreground mb-5">Değişiklik için <span className="font-semibold text-foreground">mevcut şifrenizi</span> girin</p>
                  <PinInput
                    digits={pinCurrentDigits}
                    onChange={d => { setPinCurrentError(false); setPinCurrentDigits(d); }}
                    disabled={pinCurrentVerifying}
                    error={pinCurrentError}
                  />
                  {pinCurrentError && (
                    <p className="text-xs text-destructive font-semibold mt-3">Yanlış şifre. Tekrar deneyin.</p>
                  )}
                </>
              ) : pinSetStep === "enter" ? (
                <>
                  <p className="text-sm text-muted-foreground mb-5">4 haneli yeni şifrenizi girin</p>
                  <PinInput digits={pinSetDigits} onChange={setPinSetDigits} />
                  {pinSetError && <p className="text-xs text-destructive font-semibold mt-3">{pinSetError}</p>}
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground mb-5">Şifrenizi tekrar girin (onay)</p>
                  <PinInput digits={pinSetConfirm} onChange={setPinSetConfirm} />
                </>
              )}
            </div>
            <div className="p-6 flex gap-3">
              <button
                onClick={() => {
                  if (pinSetStep === "confirm") { setPinSetStep("enter"); setPinSetConfirm(["","","",""]); }
                  else if (pinSetStep === "enter" && hasPin) { setPinSetStep("verify-current"); setPinSetDigits(["","","",""]); }
                  else { setPinSetOpen(false); }
                }}
                className="flex-1 py-3 font-semibold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
              >
                {pinSetStep !== "verify-current" ? "Geri" : "İptal"}
              </button>
              {pinSetStep === "verify-current" ? (
                <button
                  onClick={handlePinSetVerifyCurrent}
                  disabled={pinCurrentDigits.join("").length !== 4 || pinCurrentVerifying}
                  className="flex-1 py-3 font-bold rounded-xl bg-primary hover:bg-primary/90 text-white transition-colors disabled:opacity-50"
                >
                  {pinCurrentVerifying ? "..." : "Doğrula"}
                </button>
              ) : pinSetStep === "enter" ? (
                <button
                  onClick={handlePinSetNext}
                  disabled={pinSetDigits.join("").length !== 4}
                  className="flex-1 py-3 font-bold rounded-xl bg-primary hover:bg-primary/90 text-white transition-colors disabled:opacity-50"
                >
                  İleri
                </button>
              ) : (
                <button
                  onClick={handlePinSetSave}
                  disabled={pinSetConfirm.join("").length !== 4 || pinSetSaving}
                  className="flex-1 py-3 font-bold rounded-xl bg-primary hover:bg-primary/90 text-white transition-colors disabled:opacity-50"
                >
                  {pinSetSaving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              )}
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
  onCollectCash: (pendingCash: number, pendingCard: number) => void;
  onCollectCard: (pendingCash: number, pendingCard: number) => void;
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
