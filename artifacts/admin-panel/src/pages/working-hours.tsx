import { useState, useEffect } from "react";
import { Clock, Save, CheckCircle, Type, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = "/api";

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

interface DayHours {
  id: number;
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export default function WorkingHoursPage() {
  const [hours, setHours] = useState<DayHours[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);

  const [marqueeText, setMarqueeText] = useState("");
  const [marqueeInput, setMarqueeInput] = useState("");
  const [savingMarquee, setSavingMarquee] = useState(false);
  const [marqueeSaved, setMarqueeSaved] = useState(false);

  const { toast } = useToast();

  useEffect(() => {
    fetch(`${API}/working-hours`)
      .then(r => r.json())
      .then(data => { setHours(data); setLoading(false); })
      .catch(() => setLoading(false));

    fetch(`${API}/marquee-text`)
      .then(r => r.json())
      .then(d => {
        setMarqueeText(d.marqueeText ?? "");
        setMarqueeInput(d.marqueeText ?? "");
      })
      .catch(() => {});
  }, []);

  const update = (dayOfWeek: number, field: keyof DayHours, value: any) => {
    setHours(prev => prev.map(h => h.dayOfWeek === dayOfWeek ? { ...h, [field]: value } : h));
  };

  const save = async (day: DayHours) => {
    setSaving(day.dayOfWeek);
    try {
      const res = await fetch(`${API}/working-hours/${day.dayOfWeek}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isOpen: day.isOpen, openTime: day.openTime, closeTime: day.closeTime }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setHours(updated);
      toast({ title: `${DAYS[day.dayOfWeek]} kaydedildi` });
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const saveMarquee = async () => {
    if (!marqueeInput.trim()) return;
    setSavingMarquee(true);
    try {
      const res = await fetch(`${API}/marquee-text`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marqueeText: marqueeInput.trim() }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMarqueeText(data.marqueeText);
      setMarqueeInput(data.marqueeText);
      setMarqueeSaved(true);
      setTimeout(() => setMarqueeSaved(false), 2500);
      toast({ title: "Kayan yazı güncellendi" });
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSavingMarquee(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Clock className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight">Çalışma Saatleri</h1>
          <p className="text-sm text-muted-foreground">Haftanın her günü için açılış ve kapanış saatlerini ayarlayın</p>
        </div>
      </div>

      {/* Days */}
      <div className="space-y-3">
        {hours.map(day => (
          <div
            key={day.dayOfWeek}
            className={`bg-card border rounded-2xl p-4 transition-all ${day.isOpen ? "border-border" : "border-border/50 opacity-70"}`}
          >
            <div className="flex items-center gap-4">
              <button
                onClick={() => update(day.dayOfWeek, "isOpen", !day.isOpen)}
                className={`relative w-12 h-6 rounded-full transition-all flex-shrink-0 ${day.isOpen ? "bg-primary" : "bg-muted"}`}
              >
                <span
                  className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all ${day.isOpen ? "left-7" : "left-1"}`}
                />
              </button>

              <div className="w-28 flex-shrink-0">
                <span className="font-bold text-sm">{DAYS[day.dayOfWeek]}</span>
                <span className={`block text-xs mt-0.5 font-semibold ${day.isOpen ? "text-emerald-600" : "text-muted-foreground"}`}>
                  {day.isOpen ? "Açık" : "Kapalı"}
                </span>
              </div>

              <div className={`flex items-center gap-2 flex-1 ${!day.isOpen ? "opacity-40 pointer-events-none" : ""}`}>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground font-medium whitespace-nowrap">Açılış</label>
                  <input
                    type="time"
                    value={day.openTime}
                    onChange={e => update(day.dayOfWeek, "openTime", e.target.value)}
                    className="px-3 py-1.5 bg-secondary/50 border border-border rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                  />
                </div>
                <span className="text-muted-foreground font-bold">—</span>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground font-medium whitespace-nowrap">Kapanış</label>
                  <input
                    type="time"
                    value={day.closeTime}
                    onChange={e => update(day.dayOfWeek, "closeTime", e.target.value)}
                    className="px-3 py-1.5 bg-secondary/50 border border-border rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                  />
                </div>
              </div>

              <button
                onClick={() => save(day)}
                disabled={saving === day.dayOfWeek}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-white text-xs font-bold rounded-xl transition-all disabled:opacity-60"
              >
                {saving === day.dayOfWeek
                  ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Save className="w-3.5 h-3.5" />
                }
                Kaydet
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Info */}
      <div className="flex items-start gap-3 p-4 bg-secondary/40 rounded-2xl border border-border/50">
        <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Çalışma saatleri müşteri uygulamasında gösterilir. Kapalı günlerde sipariş alınmaz.
          Her günü ayrı ayrı kaydetmeyi unutmayın.
        </p>
      </div>

      {/* ── Kayan Yazı Yönetimi ── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-green-500/10 flex items-center justify-center flex-shrink-0">
            <Type className="w-4 h-4 text-green-600" />
          </div>
          <div>
            <h2 className="font-black text-base">Kayan Yazı</h2>
            <p className="text-xs text-muted-foreground">Müşteri uygulamasının üst bandındaki kayan yazıyı düzenleyin</p>
          </div>
        </div>

        {/* Önizleme */}
        <div className="overflow-hidden rounded-xl bg-[#25D366] px-4 py-2.5">
          <p className="text-white font-bold text-sm truncate">
            {marqueeText || "—"}
          </p>
        </div>

        {/* Düzenleme */}
        <div className="flex gap-2">
          <input
            type="text"
            value={marqueeInput}
            onChange={e => setMarqueeInput(e.target.value)}
            placeholder="Kayan yazı metnini girin…"
            className="flex-1 px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
            onKeyDown={e => e.key === "Enter" && saveMarquee()}
          />
          {marqueeInput !== marqueeText && (
            <button
              onClick={() => setMarqueeInput(marqueeText)}
              title="Sıfırla"
              className="px-3 py-2.5 bg-secondary hover:bg-secondary/80 border border-border rounded-xl text-muted-foreground transition-all"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={saveMarquee}
            disabled={savingMarquee || !marqueeInput.trim() || marqueeInput.trim() === marqueeText}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-all"
          >
            {savingMarquee ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : marqueeSaved ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {marqueeSaved ? "Kaydedildi" : "Kaydet"}
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          💡 Emoji kullanabilirsiniz. Değişiklik birkaç saniye içinde müşteri uygulamasına yansır.
        </p>
      </div>
    </div>
  );
}
