import { useState, useEffect, useRef } from "react";
import { useRestaurant } from "@/context/RestaurantContext";
import { useToast } from "@/hooks/use-toast";
import {
  format, startOfWeek, endOfWeek, startOfMonth, endOfMonth,
  startOfYear, endOfYear, parseISO, isWithinInterval, parse
} from "date-fns";
import { tr } from "date-fns/locale";
import {
  Vault, Lock, Plus, Trash2, Pencil, X, TrendingUp, TrendingDown,
  Banknote, CreditCard, ReceiptText, ChevronRight, Eye, EyeOff,
  KeyRound, RefreshCw, Printer, FileDown, CalendarRange
} from "lucide-react";

const API = "/api";

type KasaEntry = {
  id: number;
  restaurantId: number;
  date: string;
  nakit: number;
  kart: number;
  masraflar: number;
  masrafNot: string | null;
  note: string | null;
  createdAt: string;
};

type Period = "gunluk" | "haftalik" | "aylik" | "yillik" | "ozel";

const PERIOD_LABELS: Record<Period, string> = {
  gunluk: "Günlük",
  haftalik: "Haftalık",
  aylik: "Aylık",
  yillik: "Yıllık",
  ozel: "Özel Aralık",
};

function fmt(n: number) {
  return n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getPeriodRange(period: Period, referenceDate: Date, customFrom: string, customTo: string): { from: Date; to: Date } {
  switch (period) {
    case "gunluk":
      return { from: referenceDate, to: referenceDate };
    case "haftalik":
      return { from: startOfWeek(referenceDate, { locale: tr }), to: endOfWeek(referenceDate, { locale: tr }) };
    case "aylik":
      return { from: startOfMonth(referenceDate), to: endOfMonth(referenceDate) };
    case "yillik":
      return { from: startOfYear(referenceDate), to: endOfYear(referenceDate) };
    case "ozel": {
      const f = customFrom ? parse(customFrom, "yyyy-MM-dd", new Date()) : startOfMonth(referenceDate);
      const t = customTo ? parse(customTo, "yyyy-MM-dd", new Date()) : endOfMonth(referenceDate);
      return { from: f, to: t };
    }
  }
}

export default function Kasa() {
  const { restaurantId, restaurant } = useRestaurant();
  const { toast } = useToast();
  const printRef = useRef<HTMLDivElement>(null);

  const [pinStatus, setPinStatus] = useState<"loading" | "no-pin" | "locked" | "unlocked">("loading");
  const [savedPin, setSavedPin] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [changingPin, setChangingPin] = useState(false);
  const pinRef = useRef<HTMLInputElement>(null);

  const [entries, setEntries] = useState<KasaEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const [period, setPeriod] = useState<Period>("gunluk");
  const [referenceDate] = useState(new Date());
  const [customFrom, setCustomFrom] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState(format(new Date(), "yyyy-MM-dd"));

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<KasaEntry | null>(null);
  const [form, setForm] = useState({
    date: format(new Date(), "yyyy-MM-dd"),
    nakit: "", kart: "", masraflar: "", masrafNot: "", note: "",
  });
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    fetch(`${API}/admin/kasa/pin?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => {
        if (d.pin) { setSavedPin(d.pin); setPinStatus("locked"); }
        else { setPinStatus("no-pin"); }
      })
      .catch(() => setPinStatus("no-pin"));
  }, [restaurantId]);

  useEffect(() => { if (pinStatus === "unlocked") fetchEntries(); }, [pinStatus, restaurantId]);

  const fetchEntries = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API}/admin/kasa?restaurantId=${restaurantId}`);
      const data = await r.json();
      setEntries(Array.isArray(data) ? data : []);
    } catch { toast({ title: "Veriler yüklenemedi", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  const handlePinSubmit = () => {
    if (pinInput === savedPin) { setPinStatus("unlocked"); setPinInput(""); setPinError(""); }
    else { setPinError("Yanlış PIN. Tekrar deneyin."); setPinInput(""); pinRef.current?.focus(); }
  };

  const handleSetPin = async () => {
    if (newPin.length < 4) { setPinError("PIN en az 4 karakter olmalı."); return; }
    if (newPin !== confirmPin) { setPinError("PINler eşleşmiyor."); return; }
    try {
      await fetch(`${API}/admin/kasa/pin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, pin: newPin }) });
      setSavedPin(newPin); setPinStatus("unlocked"); setNewPin(""); setConfirmPin(""); setPinError(""); setChangingPin(false);
      toast({ title: "PIN oluşturuldu" });
    } catch { toast({ title: "PIN oluşturulamadı", variant: "destructive" }); }
  };

  const handleChangePin = async () => {
    if (newPin.length < 4) { setPinError("PIN en az 4 karakter olmalı."); return; }
    if (newPin !== confirmPin) { setPinError("PINler eşleşmiyor."); return; }
    try {
      await fetch(`${API}/admin/kasa/pin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ restaurantId, pin: newPin }) });
      setSavedPin(newPin); setNewPin(""); setConfirmPin(""); setPinError(""); setChangingPin(false);
      toast({ title: "PIN güncellendi" });
    } catch { toast({ title: "PIN güncellenemedi", variant: "destructive" }); }
  };

  const openAdd = () => { setEditingEntry(null); setForm({ date: format(new Date(), "yyyy-MM-dd"), nakit: "", kart: "", masraflar: "", masrafNot: "", note: "" }); setModalOpen(true); };
  const openEdit = (e: KasaEntry) => { setEditingEntry(e); setForm({ date: e.date, nakit: String(e.nakit), kart: String(e.kart), masraflar: String(e.masraflar), masrafNot: e.masrafNot ?? "", note: e.note ?? "" }); setModalOpen(true); };

  const handleSave = async () => {
    if (!form.date) { toast({ title: "Tarih gerekli", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const payload = { restaurantId, date: form.date, nakit: parseFloat(form.nakit) || 0, kart: parseFloat(form.kart) || 0, masraflar: parseFloat(form.masraflar) || 0, masrafNot: form.masrafNot || null, note: form.note || null };
      if (editingEntry) {
        await fetch(`${API}/admin/kasa/${editingEntry.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        toast({ title: "Kayıt güncellendi" });
      } else {
        await fetch(`${API}/admin/kasa`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        toast({ title: "Kayıt eklendi" });
      }
      setModalOpen(false); fetchEntries();
    } catch { toast({ title: "Kaydedilemedi", variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    try {
      await fetch(`${API}/admin/kasa/${id}`, { method: "DELETE" });
      setEntries(prev => prev.filter(e => e.id !== id)); setDeleteId(null);
      toast({ title: "Kayıt silindi" });
    } catch { toast({ title: "Silinemedi", variant: "destructive" }); }
  };

  const { from, to } = getPeriodRange(period, referenceDate, customFrom, customTo);
  const periodEntries = entries.filter(e => {
    const d = parseISO(e.date);
    return isWithinInterval(d, { start: from, end: to });
  });
  const sortedEntries = [...periodEntries].sort((a, b) => a.date.localeCompare(b.date));

  const totals = sortedEntries.reduce(
    (a, e) => ({ nakit: a.nakit + e.nakit, kart: a.kart + e.kart, masraflar: a.masraflar + e.masraflar }),
    { nakit: 0, kart: 0, masraflar: 0 }
  );
  const net = totals.nakit + totals.kart - totals.masraflar;

  const periodLabel = () => {
    if (period === "gunluk") return format(referenceDate, "dd MMMM yyyy", { locale: tr });
    if (period === "haftalik") return `${format(from, "dd MMM", { locale: tr })} – ${format(to, "dd MMM yyyy", { locale: tr })}`;
    if (period === "aylik") return format(referenceDate, "MMMM yyyy", { locale: tr });
    if (period === "yillik") return format(referenceDate, "yyyy");
    if (period === "ozel") return `${format(from, "dd MMM yyyy", { locale: tr })} – ${format(to, "dd MMM yyyy", { locale: tr })}`;
    return "";
  };

  const handlePrint = () => { window.print(); };

  // ─── PIN screens ────────────────────────────────────────────────────────────
  if (pinStatus === "loading") {
    return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  }

  if (pinStatus === "no-pin") {
    return (
      <div className="max-w-sm mx-auto mt-20">
        <div className="bg-card border border-border rounded-3xl shadow-xl p-8 space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4"><Vault className="w-8 h-8 text-primary" /></div>
            <h1 className="text-2xl font-black">Kasa Kurulumu</h1>
            <p className="text-muted-foreground text-sm mt-1">Kasayı korumak için bir PIN belirleyin</p>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-semibold">PIN (min. 4 karakter)</label>
              <div className="relative mt-1">
                <input type={showPin ? "text" : "password"} value={newPin} onChange={e => { setNewPin(e.target.value); setPinError(""); }} maxLength={8} placeholder="••••" className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm pr-10" />
                <button type="button" onClick={() => setShowPin(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold">PIN Tekrar</label>
              <input type={showPin ? "text" : "password"} value={confirmPin} onChange={e => { setConfirmPin(e.target.value); setPinError(""); }} maxLength={8} placeholder="••••" className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" onKeyDown={e => e.key === "Enter" && handleSetPin()} />
            </div>
            {pinError && <p className="text-xs text-destructive">{pinError}</p>}
            <button onClick={handleSetPin} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all">PIN Oluştur ve Devam Et</button>
          </div>
        </div>
      </div>
    );
  }

  if (pinStatus === "locked") {
    return (
      <div className="max-w-sm mx-auto mt-20">
        <div className="bg-card border border-border rounded-3xl shadow-xl p-8 space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4"><Lock className="w-8 h-8 text-amber-600" /></div>
            <h1 className="text-2xl font-black">Kasa</h1>
            <p className="text-muted-foreground text-sm mt-1">Erişmek için PIN girin</p>
          </div>
          <div className="space-y-3">
            <input ref={pinRef} type="password" value={pinInput} onChange={e => { setPinInput(e.target.value); setPinError(""); }} maxLength={8} placeholder="••••" className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-center text-xl tracking-[0.5em]" onKeyDown={e => e.key === "Enter" && handlePinSubmit()} autoFocus />
            {pinError && <p className="text-xs text-destructive text-center">{pinError}</p>}
            <button onClick={handlePinSubmit} className="w-full py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all">Giriş Yap</button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Main content ────────────────────────────────────────────────────────────
  return (
    <>
      {/* Print styles */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #kasa-print-area, #kasa-print-area * { visibility: visible !important; }
          #kasa-print-area { position: fixed; inset: 0; padding: 24px; background: white; }
          .kasa-no-print { display: none !important; }
        }
      `}</style>

      {/* ═══ PRINT AREA ═══ */}
      <div id="kasa-print-area" ref={printRef} style={{ display: "none" }} className="p-6 bg-white text-black font-sans">
        <div className="text-center mb-6 border-b-2 border-gray-300 pb-4">
          <h1 className="text-2xl font-black">{restaurant?.name ?? "Kasa"} — Kasa Raporu</h1>
          <p className="text-sm text-gray-600 mt-1">{periodLabel()}</p>
          <p className="text-xs text-gray-400 mt-0.5">Oluşturulma: {format(new Date(), "dd MMMM yyyy HH:mm", { locale: tr })}</p>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: "NAKİT", value: totals.nakit, color: "#16a34a" },
            { label: "KART", value: totals.kart, color: "#2563eb" },
            { label: "MASRAFLAR", value: totals.masraflar, color: "#dc2626" },
            { label: "NET", value: net, color: net >= 0 ? "#059669" : "#dc2626" },
          ].map(s => (
            <div key={s.label} style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 12px" }}>
              <p style={{ fontSize: 10, fontWeight: 700, color: "#6b7280", letterSpacing: "0.05em", marginBottom: 4 }}>{s.label}</p>
              <p style={{ fontSize: 18, fontWeight: 900, color: s.color }}>₺{fmt(s.value)}</p>
            </div>
          ))}
        </div>

        {/* Table */}
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ background: "#f3f4f6" }}>
              {["Tarih", "Nakit", "Kart", "Masraflar", "Net", "Not"].map(h => (
                <th key={h} style={{ padding: "6px 10px", textAlign: "left", fontWeight: 700, border: "1px solid #e5e7eb", color: "#374151" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedEntries.map((e, i) => {
              const entryNet = e.nakit + e.kart - e.masraflar;
              return (
                <tr key={e.id} style={{ background: i % 2 === 0 ? "white" : "#f9fafb" }}>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb" }}>{format(parseISO(e.date), "dd MMM yyyy", { locale: tr })}</td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb", color: "#16a34a", fontWeight: 600 }}>₺{fmt(e.nakit)}</td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb", color: "#2563eb", fontWeight: 600 }}>₺{fmt(e.kart)}</td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb", color: e.masraflar > 0 ? "#dc2626" : "#6b7280", fontWeight: 600 }}>₺{fmt(e.masraflar)}</td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb", color: entryNet >= 0 ? "#059669" : "#dc2626", fontWeight: 700 }}>₺{fmt(entryNet)}</td>
                  <td style={{ padding: "6px 10px", border: "1px solid #e5e7eb", color: "#6b7280", fontSize: 11 }}>{[e.masrafNot, e.note].filter(Boolean).join(" · ") || "—"}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr style={{ background: "#1f2937", color: "white" }}>
              <td style={{ padding: "8px 10px", fontWeight: 700, border: "1px solid #374151" }}>TOPLAM</td>
              <td style={{ padding: "8px 10px", fontWeight: 800, border: "1px solid #374151" }}>₺{fmt(totals.nakit)}</td>
              <td style={{ padding: "8px 10px", fontWeight: 800, border: "1px solid #374151" }}>₺{fmt(totals.kart)}</td>
              <td style={{ padding: "8px 10px", fontWeight: 800, border: "1px solid #374151" }}>₺{fmt(totals.masraflar)}</td>
              <td style={{ padding: "8px 10px", fontWeight: 900, border: "1px solid #374151" }}>₺{fmt(net)}</td>
              <td style={{ padding: "8px 10px", border: "1px solid #374151" }}>{sortedEntries.length} kayıt</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* ═══ SCREEN UI ═══ */}
      <div className="space-y-6 kasa-no-print">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
              <Vault className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-black">Kasa</h1>
              <p className="text-muted-foreground text-xs">Nakit · Kart · Masraflar</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => { setChangingPin(v => !v); setNewPin(""); setConfirmPin(""); setPinError(""); }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground transition-all"
            >
              <KeyRound className="w-3.5 h-3.5" /> PIN Değiştir
            </button>
            <button onClick={fetchEntries} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground transition-all">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            {/* Print & PDF */}
            <button
              onClick={() => {
                // show the print area, print, then hide
                const el = document.getElementById("kasa-print-area");
                if (el) { el.style.display = "block"; setTimeout(() => { window.print(); el.style.display = "none"; }, 50); }
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground transition-all"
              title="Yazdır"
            >
              <Printer className="w-3.5 h-3.5" /> Yazdır
            </button>
            <button
              onClick={() => {
                const el = document.getElementById("kasa-print-area");
                if (el) {
                  el.style.display = "block";
                  setTimeout(() => {
                    window.print();
                    el.style.display = "none";
                  }, 50);
                }
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 border border-blue-200 dark:border-blue-800 transition-all"
              title="PDF olarak kaydet (Yazdır → PDF Olarak Kaydet)"
            >
              <FileDown className="w-3.5 h-3.5" /> PDF
            </button>
            <button onClick={openAdd} className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 hover:bg-primary/90 transition-all text-sm">
              <Plus className="w-4 h-4" /> Giriş Ekle
            </button>
          </div>
        </div>

        {/* PIN Değiştir */}
        {changingPin && (
          <div className="bg-card border border-border rounded-2xl p-5 space-y-3 max-w-sm">
            <h3 className="font-bold text-sm flex items-center gap-2"><KeyRound className="w-4 h-4" /> PIN Değiştir</h3>
            <div className="relative">
              <input type={showPin ? "text" : "password"} value={newPin} onChange={e => { setNewPin(e.target.value); setPinError(""); }} maxLength={8} placeholder="Yeni PIN" className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm pr-10" />
              <button type="button" onClick={() => setShowPin(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
            </div>
            <input type={showPin ? "text" : "password"} value={confirmPin} onChange={e => { setConfirmPin(e.target.value); setPinError(""); }} maxLength={8} placeholder="Yeni PIN (Tekrar)" className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
            {pinError && <p className="text-xs text-destructive">{pinError}</p>}
            <div className="flex gap-2">
              <button onClick={handleChangePin} className="flex-1 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:bg-primary/90">Kaydet</button>
              <button onClick={() => setChangingPin(false)} className="px-4 py-2 rounded-xl text-sm bg-secondary hover:bg-secondary/80 text-muted-foreground">İptal</button>
            </div>
          </div>
        )}

        {/* Dönem seçici */}
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap items-center">
            {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  period === p
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {p === "ozel" && <CalendarRange className="w-3.5 h-3.5" />}
                {PERIOD_LABELS[p]}
              </button>
            ))}
            <span className="ml-auto text-xs text-muted-foreground self-center font-medium">
              {periodLabel()}
            </span>
          </div>

          {/* Custom date range pickers */}
          {period === "ozel" && (
            <div className="flex flex-wrap gap-3 items-end p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl">
              <div>
                <label className="text-xs font-semibold text-blue-700 dark:text-blue-400 block mb-1">Başlangıç Tarihi</label>
                <input
                  type="date"
                  value={customFrom}
                  max={customTo}
                  onChange={e => setCustomFrom(e.target.value)}
                  className="px-3 py-2 bg-white dark:bg-background border border-blue-200 dark:border-blue-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-blue-700 dark:text-blue-400 block mb-1">Bitiş Tarihi</label>
                <input
                  type="date"
                  value={customTo}
                  min={customFrom}
                  max={format(new Date(), "yyyy-MM-dd")}
                  onChange={e => setCustomTo(e.target.value)}
                  className="px-3 py-2 bg-white dark:bg-background border border-blue-200 dark:border-blue-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400/50"
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 self-center">
                <CalendarRange className="w-4 h-4" />
                <span className="font-semibold">{sortedEntries.length} kayıt bulundu</span>
              </div>
            </div>
          )}
        </div>

        {/* Özet kartları */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-2xl p-4 shadow-subtle">
            <div className="flex items-center gap-2 mb-2"><Banknote className="w-4 h-4 text-green-500" /><span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nakit</span></div>
            <p className="text-xl font-black text-green-600">₺{fmt(totals.nakit)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{sortedEntries.length} kayıt</p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4 shadow-subtle">
            <div className="flex items-center gap-2 mb-2"><CreditCard className="w-4 h-4 text-blue-500" /><span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Kart</span></div>
            <p className="text-xl font-black text-blue-600">₺{fmt(totals.kart)}</p>
          </div>
          <div className="bg-card border border-border rounded-2xl p-4 shadow-subtle">
            <div className="flex items-center gap-2 mb-2"><ReceiptText className="w-4 h-4 text-red-500" /><span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Masraflar</span></div>
            <p className="text-xl font-black text-red-500">₺{fmt(totals.masraflar)}</p>
          </div>
          <div className={`border rounded-2xl p-4 shadow-subtle ${net >= 0 ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200" : "bg-red-50 dark:bg-red-900/20 border-red-200"}`}>
            <div className="flex items-center gap-2 mb-2">
              {net >= 0 ? <TrendingUp className="w-4 h-4 text-emerald-600" /> : <TrendingDown className="w-4 h-4 text-red-500" />}
              <span className={`text-xs font-semibold uppercase tracking-wide ${net >= 0 ? "text-emerald-600" : "text-red-500"}`}>Net</span>
            </div>
            <p className={`text-xl font-black ${net >= 0 ? "text-emerald-700" : "text-red-600"}`}>₺{fmt(net)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Nakit + Kart − Masraf</p>
          </div>
        </div>

        {/* Kayıt listesi */}
        {loading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-20 bg-secondary/40 animate-pulse rounded-2xl" />)}</div>
        ) : sortedEntries.length === 0 ? (
          <div className="py-20 text-center border-2 border-dashed border-border rounded-2xl bg-secondary/10">
            <Vault className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="font-bold text-muted-foreground">Bu dönemde kayıt yok</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Yeni giriş eklemek için "Giriş Ekle" butonuna tıklayın.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {[...sortedEntries].reverse().map(entry => (
              <div key={entry.id} className="bg-card border border-border rounded-2xl p-4 shadow-subtle hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <span className="font-bold text-sm">{format(parseISO(entry.date), "dd MMMM yyyy, EEEE", { locale: tr })}</span>
                    <div className="flex flex-wrap gap-4 mt-2">
                      <div className="flex items-center gap-1.5">
                        <Banknote className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
                        <span className="text-sm font-semibold text-green-600">₺{fmt(entry.nakit)}</span>
                        <span className="text-xs text-muted-foreground">nakit</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                        <span className="text-sm font-semibold text-blue-600">₺{fmt(entry.kart)}</span>
                        <span className="text-xs text-muted-foreground">kart</span>
                      </div>
                      {entry.masraflar > 0 && (
                        <div className="flex items-center gap-1.5">
                          <ReceiptText className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
                          <span className="text-sm font-semibold text-red-500">₺{fmt(entry.masraflar)}</span>
                          <span className="text-xs text-muted-foreground">masraf</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <ChevronRight className="w-3 h-3 text-muted-foreground" />
                        <span className={`text-sm font-black ${entry.nakit + entry.kart - entry.masraflar >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          ₺{fmt(entry.nakit + entry.kart - entry.masraflar)}
                        </span>
                        <span className="text-xs text-muted-foreground">net</span>
                      </div>
                    </div>
                    {entry.masrafNot && <p className="text-xs text-muted-foreground mt-1.5 flex items-start gap-1"><ReceiptText className="w-3 h-3 flex-shrink-0 mt-0.5" />{entry.masrafNot}</p>}
                    {entry.note && <p className="text-xs text-muted-foreground mt-0.5 italic">"{entry.note}"</p>}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button onClick={() => openEdit(entry)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Düzenle"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setDeleteId(entry.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Sil"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Giriş Ekle / Düzenle Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setModalOpen(false)} />
            <div className="relative z-10 bg-card border border-border rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
                <h2 className="text-xl font-bold">{editingEntry ? "Kaydı Düzenle" : "Yeni Giriş"}</h2>
                <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-secondary rounded-xl transition-colors"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-6 space-y-4">
                <div>
                  <label className="text-sm font-semibold">Tarih *</label>
                  <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-semibold flex items-center gap-1.5"><Banknote className="w-4 h-4 text-green-500" /> Nakit Kalan (₺)</label>
                  <input type="number" step="0.01" min="0" value={form.nakit} onChange={e => setForm(f => ({ ...f, nakit: e.target.value }))} placeholder="0.00" className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-semibold flex items-center gap-1.5"><CreditCard className="w-4 h-4 text-blue-500" /> Kart Toplam (₺)</label>
                  <input type="number" step="0.01" min="0" value={form.kart} onChange={e => setForm(f => ({ ...f, kart: e.target.value }))} placeholder="0.00" className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-semibold flex items-center gap-1.5"><ReceiptText className="w-4 h-4 text-red-500" /> Masraflar (₺)</label>
                  <input type="number" step="0.01" min="0" value={form.masraflar} onChange={e => setForm(f => ({ ...f, masraflar: e.target.value }))} placeholder="0.00" className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-semibold text-muted-foreground">Masraf Detayı</label>
                  <input type="text" value={form.masrafNot} onChange={e => setForm(f => ({ ...f, masrafNot: e.target.value }))} placeholder="Örn: Market alışverişi, yakıt..." className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm" />
                </div>
                <div>
                  <label className="text-sm font-semibold text-muted-foreground">Genel Not</label>
                  <textarea value={form.note} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} placeholder="Gün hakkında notlarınız..." rows={2} className="w-full mt-1 px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm resize-none" />
                </div>
                {(form.nakit || form.kart || form.masraflar) && (
                  <div className={`rounded-xl px-4 py-3 ${(parseFloat(form.nakit)||0)+(parseFloat(form.kart)||0)-(parseFloat(form.masraflar)||0) >= 0 ? "bg-emerald-50 dark:bg-emerald-900/20" : "bg-red-50 dark:bg-red-900/20"}`}>
                    <p className="text-xs text-muted-foreground">Net Hesaplama</p>
                    <p className={`text-lg font-black ${(parseFloat(form.nakit)||0)+(parseFloat(form.kart)||0)-(parseFloat(form.masraflar)||0) >= 0 ? "text-emerald-700" : "text-red-600"}`}>₺{fmt((parseFloat(form.nakit)||0)+(parseFloat(form.kart)||0)-(parseFloat(form.masraflar)||0))}</p>
                  </div>
                )}
              </div>
              <div className="flex gap-3 px-6 pb-6">
                <button onClick={() => setModalOpen(false)} className="flex-1 py-3 rounded-xl border border-border text-sm font-semibold hover:bg-secondary transition-colors">İptal</button>
                <button onClick={handleSave} disabled={saving} className="flex-1 py-3 bg-primary text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all disabled:opacity-50 text-sm">{saving ? "Kaydediliyor..." : "Kaydet"}</button>
              </div>
            </div>
          </div>
        )}

        {/* Silme onayı */}
        {deleteId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setDeleteId(null)} />
            <div className="relative z-10 bg-card border border-border rounded-3xl shadow-2xl p-6 max-w-sm w-full">
              <h3 className="font-bold text-lg mb-2">Kaydı Sil</h3>
              <p className="text-muted-foreground text-sm mb-5">Bu kaydı silmek istediğinize emin misiniz?</p>
              <div className="flex gap-3">
                <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-secondary">İptal</button>
                <button onClick={() => handleDelete(deleteId)} className="flex-1 py-2.5 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold hover:bg-destructive/90">Sil</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
