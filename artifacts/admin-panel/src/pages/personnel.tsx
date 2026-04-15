import { useState, useEffect, useCallback } from "react";
import { UserPlus, Trash2, RefreshCw, Save, Users, Banknote, Calendar, ChevronDown, ChevronUp } from "lucide-react";
import { PinProtected } from "@/components/pin-screen";
import { useRestaurant } from "@/context/RestaurantContext";

const API = "/api";

const DAYS = [
  { key: 0, label: "Pzt" },
  { key: 1, label: "Sal" },
  { key: 2, label: "Çar" },
  { key: 3, label: "Per" },
  { key: 4, label: "Cum" },
  { key: 5, label: "Cmt" },
  { key: 6, label: "Paz" },
];

type Person = {
  id: number;
  name: string;
  surname: string;
  dailyWage: number;
  offDays: number[];
};

function getTodayIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

function workingDaysInWeek(offDays: number[]): number {
  return 7 - offDays.length;
}

function workingDaysInMonth(offDays: number[]): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month, d).getDay();
    const idx = dow === 0 ? 6 : dow - 1;
    if (!offDays.includes(idx)) count++;
  }
  return count;
}

function formatCurrency(v: number) {
  return `₺${v.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function calcDaily(p: Person): number {
  return offDaysIncludes(p.offDays, getTodayIndex()) ? 0 : p.dailyWage;
}
function calcWeekly(p: Person): number {
  return p.dailyWage * workingDaysInWeek(p.offDays);
}
function calcMonthly(p: Person): number {
  return p.dailyWage * workingDaysInMonth(p.offDays);
}
function offDaysIncludes(offDays: number[], day: number): boolean {
  return Array.isArray(offDays) && offDays.includes(day);
}

function PersonnelContent() {
  const { restaurantId } = useRestaurant();
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<number, boolean>>({});
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [localEdits, setLocalEdits] = useState<Record<number, Partial<Person>>>({});
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchPeople = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/admin/personnel?restaurantId=${restaurantId}`);
      const data = await res.json();
      setPeople(
        Array.isArray(data)
          ? data.map((p: Person) => ({ ...p, offDays: Array.isArray(p.offDays) ? p.offDays : [] }))
          : []
      );
    } catch {
      setPeople([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPeople(); }, [fetchPeople]);

  const getEdited = (p: Person): Person => ({
    ...p,
    ...(localEdits[p.id] ?? {}),
  });

  const setEdit = (id: number, partial: Partial<Person>) => {
    setLocalEdits((prev) => ({ ...prev, [id]: { ...(prev[id] ?? {}), ...partial } }));
  };

  const handleSave = async (p: Person) => {
    const edited = getEdited(p);
    setSaving((s) => ({ ...s, [p.id]: true }));
    try {
      const res = await fetch(`${API}/admin/personnel/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: edited.name,
          surname: edited.surname,
          dailyWage: edited.dailyWage,
          offDays: edited.offDays,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPeople((prev) => prev.map((x) => (x.id === p.id ? { ...updated, offDays: Array.isArray(updated.offDays) ? updated.offDays : [] } : x)));
        setLocalEdits((prev) => { const n = { ...prev }; delete n[p.id]; return n; });
        showToast("Kaydedildi");
      } else {
        showToast("Kaydetme hatası", false);
      }
    } catch {
      showToast("Bağlantı hatası", false);
    } finally {
      setSaving((s) => ({ ...s, [p.id]: false }));
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bu personeli silmek istediğinizden emin misiniz?")) return;
    try {
      await fetch(`${API}/admin/personnel/${id}`, { method: "DELETE" });
      setPeople((prev) => prev.filter((p) => p.id !== id));
      if (expandedId === id) setExpandedId(null);
      showToast("Silindi");
    } catch {
      showToast("Silme hatası", false);
    }
  };

  const toggleOffDay = (person: Person, dayIdx: number) => {
    const edited = getEdited(person);
    const currentOff = edited.offDays ?? [];
    const newOff = currentOff.includes(dayIdx)
      ? currentOff.filter((d) => d !== dayIdx)
      : [...currentOff, dayIdx].sort();
    setEdit(person.id, { offDays: newOff });
  };

  const hasChanges = (p: Person) => localEdits[p.id] !== undefined && Object.keys(localEdits[p.id]!).length > 0;

  const totalDaily = people.reduce((s, p) => s + calcDaily(getEdited(p)), 0);
  const totalWeekly = people.reduce((s, p) => s + calcWeekly(getEdited(p)), 0);
  const totalMonthly = people.reduce((s, p) => s + calcMonthly(getEdited(p)), 0);

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-lg text-white text-sm font-semibold transition-all ${toast.ok ? "bg-green-600" : "bg-red-500"}`}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-primary" />
            Personel Yönetimi
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Maaş ve yövmiye hesabı</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchPeople}
            className="flex items-center gap-2 text-sm border border-border rounded-xl px-3 py-2 hover:bg-secondary transition text-foreground"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 text-sm bg-primary text-white rounded-xl px-4 py-2 hover:bg-primary/90 transition font-semibold"
          >
            <UserPlus className="w-4 h-4" /> Personel Ekle
          </button>
        </div>
      </div>

      {/* Cost summary */}
      {!loading && people.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-secondary/30 flex items-center gap-2">
            <Banknote className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">Toplam Maliyet</span>
          </div>
          <div className="divide-y divide-border">
            {[
              { label: "Günlük Toplam", value: totalDaily, sub: "Bugün çalışan personel" },
              { label: "Haftalık Toplam", value: totalWeekly, sub: "Bu haftanın tahmini maliyeti" },
              { label: "Aylık Toplam", value: totalMonthly, sub: "Bu ayın tahmini maliyeti" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="flex items-center justify-between px-5 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
                </div>
                <span className="text-base font-extrabold text-primary">{formatCurrency(value)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* People list */}
      {loading ? (
        <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
          <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Yükleniyor…
        </div>
      ) : people.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-sm gap-3">
          <Users className="w-10 h-10 opacity-30" />
          <p>Henüz personel eklenmemiş.</p>
          <button onClick={() => setShowAddModal(true)} className="text-primary font-semibold hover:underline">Personel Ekle</button>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-border bg-secondary/30 flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">Personel Listesi</span>
            <span className="ml-auto text-xs text-muted-foreground font-medium">{people.length} kişi</span>
          </div>

          <div className="divide-y divide-border">
            {people.map((p) => {
              const edited = getEdited(p);
              const changed = hasChanges(p);
              const daily = calcDaily(edited);
              const weekly = calcWeekly(edited);
              const monthly = calcMonthly(edited);
              const isSaving = saving[p.id];
              const isExpanded = expandedId === p.id;
              const initials = (edited.name[0] ?? "?").toUpperCase() + (edited.surname[0] ?? "").toUpperCase();
              const isOffToday = offDaysIncludes(edited.offDays, getTodayIndex());

              return (
                <div key={p.id} className={changed ? "ring-1 ring-inset ring-primary/40 bg-primary/5" : ""}>
                  {/* Row summary — always visible */}
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : p.id)}
                    className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-secondary/30 transition-colors"
                  >
                    {/* Avatar */}
                    <div className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                      {initials}
                    </div>

                    {/* Name + status */}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground text-sm leading-tight">
                        {edited.name} {edited.surname}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${isOffToday ? "text-muted-foreground" : "text-green-600 dark:text-green-400"}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isOffToday ? "bg-muted-foreground/40" : "bg-green-500"}`} />
                          {isOffToday ? "Bugün izinli" : "Bugün çalışıyor"}
                        </span>
                        <span className="text-muted-foreground text-[11px]">·</span>
                        <span className="text-[11px] text-muted-foreground">
                          Günlük {formatCurrency(edited.dailyWage)}
                        </span>
                      </div>
                    </div>

                    {/* Wage summary */}
                    <div className="hidden sm:flex items-center gap-4 flex-shrink-0">
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Aylık</p>
                        <p className="text-sm font-extrabold text-primary">{formatCurrency(monthly)}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Haftalık</p>
                        <p className="text-sm font-bold text-foreground">{formatCurrency(weekly)}</p>
                      </div>
                    </div>

                    {/* Mobile: monthly only */}
                    <div className="flex sm:hidden flex-col items-end flex-shrink-0">
                      <p className="text-[10px] text-muted-foreground">Aylık</p>
                      <p className="text-sm font-extrabold text-primary">{formatCurrency(monthly)}</p>
                    </div>

                    {isExpanded
                      ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    }
                  </button>

                  {/* Expanded edit panel */}
                  {isExpanded && (
                    <div className="px-5 pb-5 border-t border-border/50 bg-secondary/10 space-y-4">

                      {/* Wage stats */}
                      <div className="grid grid-cols-3 gap-3 pt-4">
                        <div className="bg-card border border-border rounded-xl p-3 text-center">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold mb-1">Günlük</p>
                          <p className={`font-bold text-sm ${daily === 0 ? "text-muted-foreground" : "text-foreground"}`}>
                            {formatCurrency(daily)}
                          </p>
                          {isOffToday && <p className="text-[10px] text-orange-500 mt-0.5">İzinli</p>}
                        </div>
                        <div className="bg-card border border-border rounded-xl p-3 text-center">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold mb-1">Haftalık</p>
                          <p className="font-bold text-sm text-foreground">{formatCurrency(weekly)}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{workingDaysInWeek(edited.offDays)} gün</p>
                        </div>
                        <div className="bg-card border border-border rounded-xl p-3 text-center">
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold mb-1">Aylık</p>
                          <p className="font-bold text-sm text-primary">{formatCurrency(monthly)}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{workingDaysInMonth(edited.offDays)} gün</p>
                        </div>
                      </div>

                      {/* Name + wage inputs */}
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs font-semibold text-muted-foreground block mb-1">Ad</label>
                            <input
                              value={edited.name}
                              onChange={(e) => setEdit(p.id, { name: e.target.value })}
                              placeholder="Ad"
                              className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold text-muted-foreground block mb-1">Soyad</label>
                            <input
                              value={edited.surname}
                              onChange={(e) => setEdit(p.id, { surname: e.target.value })}
                              placeholder="Soyad"
                              className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-muted-foreground block mb-1">Günlük Yövmiye (₺)</label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₺</span>
                            <input
                              type="number"
                              min={0}
                              step={10}
                              value={edited.dailyWage}
                              onChange={(e) => setEdit(p.id, { dailyWage: parseFloat(e.target.value) || 0 })}
                              className="w-full border border-border rounded-xl pl-7 pr-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Off days */}
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Çalışma Günleri
                            <span className="ml-1 text-primary font-medium normal-case tracking-normal">(izinleri kaldırın)</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {DAYS.map(({ key, label }) => {
                            const isWorking = !offDaysIncludes(edited.offDays, key);
                            const isToday = key === getTodayIndex();
                            return (
                              <button
                                key={key}
                                onClick={() => toggleOffDay(p, key)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border transition-all select-none ${
                                  isWorking
                                    ? isToday
                                      ? "bg-primary text-white border-primary shadow-sm"
                                      : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700"
                                    : "bg-secondary text-muted-foreground border-border line-through opacity-60"
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isWorking ? (isToday ? "bg-white" : "bg-green-500") : "bg-muted-foreground"}`} />
                                {label}
                                {isToday && isWorking && <span className="text-[10px] font-normal opacity-80">(bugün)</span>}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => handleDelete(p.id)}
                          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl px-3 py-2 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                          Sil
                        </button>
                        {changed && (
                          <button
                            onClick={() => handleSave(p)}
                            disabled={isSaving}
                            className="flex items-center gap-1.5 bg-primary text-white text-sm font-semibold rounded-xl px-4 py-2 hover:bg-primary/90 disabled:opacity-50 transition"
                          >
                            {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                            Kaydet
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showAddModal && (
        <AddPersonnelModal
          onClose={() => setShowAddModal(false)}
          onAdded={(person) => {
            setPeople((prev) => [...prev, { ...person, offDays: Array.isArray(person.offDays) ? person.offDays : [] }]);
            setShowAddModal(false);
            showToast("Personel eklendi");
          }}
        />
      )}
    </div>
  );
}

function AddPersonnelModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (p: Person) => void;
}) {
  const { restaurantId } = useRestaurant();
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [dailyWage, setDailyWage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !surname.trim()) { setError("Ad ve soyad zorunludur."); return; }
    const wage = parseFloat(dailyWage);
    if (isNaN(wage) || wage < 0) { setError("Geçerli bir yövmiye girin."); return; }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API}/admin/personnel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), surname: surname.trim(), dailyWage: wage, restaurantId: restaurantId }),
      });
      if (res.ok) {
        const data = await res.json();
        onAdded(data);
      } else {
        setError("Eklenirken hata oluştu.");
      }
    } catch {
      setError("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-primary" /> Yeni Personel Ekle
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Ad *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ad"
                className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">Soyad *</label>
              <input
                value={surname}
                onChange={(e) => setSurname(e.target.value)}
                placeholder="Soyad"
                className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">Günlük Yövmiye (₺)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₺</span>
              <input
                type="number"
                min={0}
                step={10}
                value={dailyWage}
                onChange={(e) => setDailyWage(e.target.value)}
                placeholder="0"
                className="w-full border border-border rounded-xl pl-7 pr-3 py-2.5 text-sm bg-background text-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-border rounded-xl py-2.5 text-sm font-semibold hover:bg-secondary transition text-foreground"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-primary text-white rounded-xl py-2.5 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50 transition"
            >
              {loading ? "Ekleniyor…" : "Ekle"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PersonnelPage() {
  return (
    <PinProtected title="Muhasebe — Personel">
      <PersonnelContent />
    </PinProtected>
  );
}
