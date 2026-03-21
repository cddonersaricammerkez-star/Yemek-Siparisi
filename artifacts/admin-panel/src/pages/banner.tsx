import { useState, useEffect } from "react";
import { Megaphone, Save, CheckCircle, RefreshCw, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = "/api";

const SUGGESTIONS = [
  "📱 WhatsApp üzerinden bize sipariş verin!",
  "🍖 Türkiye'nin en lezzetli döneri burada!",
  "🔥 Bugün özel indirimler var — kaçırmayın!",
  "⚡ Hızlı teslimat, sıcak lezzet!",
  "🎉 Yeni ürünlerimizi denediniz mi?",
  "✅ Taze malzeme, günlük hazırlık!",
];

export default function BannerPage() {
  const [marqueeText, setMarqueeText] = useState("");
  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetch(`${API}/marquee-text`)
      .then(r => r.json())
      .then(d => {
        setMarqueeText(d.marqueeText ?? "");
        setInput(d.marqueeText ?? "");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!input.trim() || input.trim() === marqueeText) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/marquee-text`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marqueeText: input.trim() }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setMarqueeText(data.marqueeText);
      setInput(data.marqueeText);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast({ title: "Kayan yazı güncellendi" });
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const isDirty = input.trim() !== marqueeText;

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
        <div className="w-10 h-10 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <Megaphone className="w-5 h-5 text-green-600" />
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight">Kayan Yazı</h1>
          <p className="text-sm text-muted-foreground">Müşteri uygulamasındaki yeşil kayan yazı bandını buradan düzenleyin</p>
        </div>
      </div>

      {/* Canlı önizleme */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-muted-foreground">Müşteri Uygulaması Önizlemesi</span>
        </div>
        <div className="p-5">
          <div className="rounded-xl bg-[#25D366] px-5 py-3 overflow-hidden">
            <p className="text-white font-bold text-base truncate">
              {input.trim() || marqueeText || "—"}
            </p>
          </div>
          <p className="text-xs text-muted-foreground mt-2 ml-1">
            Gerçek uygulamada bu yazı soldan sağa doğru sürekli kayar.
          </p>
        </div>
      </div>

      {/* Düzenleme alanı */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <h2 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Yazıyı Düzenle</h2>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-foreground">Kayan Yazı Metni</label>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            rows={3}
            placeholder="Kayan yazı metnini buraya girin…"
            className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary resize-none leading-relaxed"
          />
          <p className="text-xs text-muted-foreground">Emoji kullanabilirsiniz. Maksimum uzunluk önerilmez — kısa ve etkili olsun.</p>
        </div>

        <div className="flex gap-2 justify-end">
          {isDirty && (
            <button
              onClick={() => setInput(marqueeText)}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-secondary hover:bg-secondary/80 border border-border text-sm font-semibold rounded-xl transition-all text-muted-foreground"
            >
              <RefreshCw className="w-4 h-4" />
              Geri Al
            </button>
          )}
          <button
            onClick={save}
            disabled={saving || !isDirty || !input.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl transition-all"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : saved ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saved ? "Kaydedildi!" : "Kaydet"}
          </button>
        </div>
      </div>

      {/* Hızlı öneriler */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-sm text-muted-foreground uppercase tracking-wide">Hızlı Öneriler</h2>
        <p className="text-xs text-muted-foreground">Bir öneriye tıklayarak düzenleme alanına aktarın.</p>
        <div className="space-y-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => setInput(s)}
              className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all hover:border-green-400 hover:bg-green-50 dark:hover:bg-green-950/20 ${
                input === s
                  ? "border-green-500 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400"
                  : "border-border bg-secondary/30 text-foreground"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Bilgi */}
      <div className="flex items-start gap-3 p-4 bg-secondary/40 rounded-2xl border border-border/50">
        <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground leading-relaxed">
          Değişiklik kaydedildikten sonra müşteri uygulaması bir sonraki açılışında yeni yazıyı gösterir.
          Mevcut oturumlar yaklaşık 1 dakika içinde güncellenir.
        </p>
      </div>
    </div>
  );
}
