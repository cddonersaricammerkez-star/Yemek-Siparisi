import { useState, useEffect } from "react";
import {
  Instagram, Youtube, Twitter, Facebook, Trash2, Plus,
  Share2, Globe, ToggleLeft, ToggleRight, GripVertical, MessageCircle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = "/api";

const PLATFORMS = [
  { id: "instagram", label: "Instagram", icon: Instagram, color: "#E1306C", placeholder: "https://instagram.com/hesabiniz" },
  { id: "tiktok", label: "TikTok", icon: Share2, color: "#000000", placeholder: "https://tiktok.com/@hesabiniz" },
  { id: "twitter", label: "Twitter / X", icon: Twitter, color: "#1DA1F2", placeholder: "https://twitter.com/hesabiniz" },
  { id: "facebook", label: "Facebook", icon: Facebook, color: "#1877F2", placeholder: "https://facebook.com/hesabiniz" },
  { id: "youtube", label: "YouTube", icon: Youtube, color: "#FF0000", placeholder: "https://youtube.com/@hesabiniz" },
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, color: "#25D366", placeholder: "https://wa.me/905XXXXXXXXX" },
  { id: "website", label: "Web Sitesi", icon: Globe, color: "#6366F1", placeholder: "https://siteniz.com" },
];

interface SocialLink {
  id: number;
  platform: string;
  url: string;
  label: string | null;
  sortOrder: number;
  isActive: boolean;
}

function getPlatform(id: string) {
  return PLATFORMS.find(p => p.id === id) ?? PLATFORMS[6];
}

function PlatformIcon({ platform, size = 18 }: { platform: string; size?: number }) {
  const p = getPlatform(platform);
  const Icon = p.icon;
  return <Icon size={size} color={p.color} />;
}

export default function SocialMediaPage() {
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [platform, setPlatform] = useState("instagram");
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  const { toast } = useToast();

  const refresh = () => {
    fetch(`${API}/social-links`)
      .then(r => r.json())
      .then(d => { setLinks(d); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const add = async () => {
    if (!url.trim()) { toast({ title: "URL girin", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const r = await fetch(`${API}/social-links`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, url: url.trim(), label: label.trim() || null }),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Hesap eklendi" });
      setUrl("");
      setLabel("");
      refresh();
    } catch {
      toast({ title: "Eklenemedi", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (link: SocialLink) => {
    await fetch(`${API}/social-links/${link.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !link.isActive }),
    });
    setLinks(prev => prev.map(l => l.id === link.id ? { ...l, isActive: !l.isActive } : l));
  };

  const remove = async (id: number) => {
    setDeletingId(id);
    await fetch(`${API}/social-links/${id}`, { method: "DELETE" });
    setLinks(prev => prev.filter(l => l.id !== id));
    setDeletingId(null);
    toast({ title: "Hesap silindi" });
  };

  const selectedPlatform = getPlatform(platform);

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Share2 className="w-6 h-6 text-primary" />
          Sosyal Medya
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Eklediğiniz hesaplar müşteri uygulamasında görünür ve tıklanabilir olur.
        </p>
      </div>

      {/* Add Form */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Yeni Hesap Ekle</h2>

        {/* Platform Grid */}
        <div className="grid grid-cols-4 gap-2">
          {PLATFORMS.map(p => {
            const Icon = p.icon;
            const active = platform === p.id;
            return (
              <button
                key={p.id}
                onClick={() => { setPlatform(p.id); setUrl(""); }}
                className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                  active
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40 hover:bg-muted/50"
                }`}
              >
                <Icon size={20} color={p.color} />
                <span className="text-xs font-medium leading-tight text-center">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* URL Input */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            {selectedPlatform.label} Linki
          </label>
          <div className="flex items-center gap-2 border border-border rounded-xl px-3 focus-within:ring-2 focus-within:ring-primary/30 bg-background">
            <PlatformIcon platform={platform} />
            <input
              className="flex-1 py-3 text-sm bg-transparent outline-none"
              placeholder={selectedPlatform.placeholder}
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={e => e.key === "Enter" && add()}
            />
          </div>
        </div>

        {/* Optional Label */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Özel Etiket <span className="text-muted-foreground font-normal">(isteğe bağlı)</span>
          </label>
          <input
            className="w-full border border-border rounded-xl px-3 py-3 text-sm bg-background outline-none focus:ring-2 focus:ring-primary/30"
            placeholder={`Örn: "${selectedPlatform.label} Sayfamız"`}
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
        </div>

        <button
          onClick={add}
          disabled={saving || !url.trim()}
          className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-3 rounded-xl transition-all disabled:opacity-50"
        >
          <Plus size={18} />
          {saving ? "Ekleniyor..." : "Hesap Ekle"}
        </button>
      </div>

      {/* Links List */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
            Mevcut Hesaplar
            {links.length > 0 && (
              <span className="ml-2 bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded-full">
                {links.length}
              </span>
            )}
          </h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Yükleniyor...</div>
        ) : links.length === 0 ? (
          <div className="p-10 text-center">
            <Share2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">Henüz hesap eklenmedi.</p>
            <p className="text-muted-foreground/60 text-xs mt-1">Yukarıdan ilk hesabınızı ekleyin.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {links.map(link => {
              const p = getPlatform(link.platform);
              const Icon = p.icon;
              return (
                <li key={link.id} className={`flex items-center gap-3 px-5 py-4 transition-colors ${!link.isActive ? "opacity-50" : ""}`}>
                  <GripVertical size={16} className="text-muted-foreground/40 flex-shrink-0" />
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: p.color + "20" }}
                  >
                    <Icon size={18} color={p.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{p.label}</span>
                      {link.label && (
                        <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md">
                          {link.label}
                        </span>
                      )}
                      {!link.isActive && (
                        <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md">
                          Gizli
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">{link.url}</p>
                  </div>
                  <button
                    onClick={() => toggle(link)}
                    title={link.isActive ? "Gizle" : "Göster"}
                    className="text-muted-foreground hover:text-primary transition-colors flex-shrink-0"
                  >
                    {link.isActive
                      ? <ToggleRight size={22} className="text-primary" />
                      : <ToggleLeft size={22} />}
                  </button>
                  <button
                    onClick={() => remove(link.id)}
                    disabled={deletingId === link.id}
                    className="text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
