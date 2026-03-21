import { useState, useEffect } from "react";
import { X, Tag, Search, CheckSquare, Square, Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";

const API = "/api";

interface MenuItem {
  id: number;
  name: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  imageUrl?: string | null;
  available: boolean;
}

interface Campaign {
  id: number;
  title: string;
  itemIds: number[];
  isActive: boolean;
}

interface Props {
  onClose: () => void;
}

function imageServingUrl(url: string | null | undefined) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${API}/storage${url}`;
}

export function CampaignModal({ onClose }: Props) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    Promise.all([
      fetch(`${API}/menu-items?restaurantId=3`).then(r => r.json()),
      fetch(`${API}/campaigns/active`).then(r => r.json()),
    ]).then(([items, activeCampaign]) => {
      setMenuItems((items || []).filter((i: MenuItem) => i.available));
      if (activeCampaign) {
        setCampaign(activeCampaign);
        setTitle(activeCampaign.title);
        setSelected(new Set(activeCampaign.itemIds));
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const toggle = (id: number) => {
    setSelected(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  };

  const handleSave = async () => {
    if (!title.trim()) return toast({ title: "Kampanya başlığı gerekli", variant: "destructive" });
    if (selected.size === 0) return toast({ title: "En az bir ürün seçin", variant: "destructive" });
    setSaving(true);
    try {
      const res = await fetch(`${API}/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), itemIds: Array.from(selected) }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Kampanya başlatıldı! 🎉" });
      onClose();
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Aktif kampanyayı sonlandırmak istediğinize emin misiniz?")) return;
    setDeleting(true);
    try {
      await fetch(`${API}/campaigns/active`, { method: "DELETE" });
      toast({ title: "Kampanya sonlandırıldı" });
      onClose();
    } catch {
      toast({ title: "İşlem başarısız", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  const filtered = menuItems.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.category.toLowerCase().includes(search.toLowerCase())
  );

  const grouped = filtered.reduce<Record<string, MenuItem[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="bg-card w-full max-w-lg rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-gradient-to-r from-primary/5 to-orange-500/5">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold">Kampanya Yönetimi</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-black/5 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="p-5 border-b border-border space-y-4">
              {/* Active campaign badge */}
              {campaign && (
                <div className="flex items-center justify-between p-3 bg-primary/8 border border-primary/20 rounded-xl">
                  <div>
                    <span className="text-xs font-bold text-primary uppercase tracking-wide">Aktif Kampanya</span>
                    <p className="font-bold text-sm text-foreground mt-0.5">{campaign.title}</p>
                  </div>
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="flex items-center gap-1 px-3 py-1.5 bg-destructive/10 hover:bg-destructive/20 text-destructive text-xs font-bold rounded-lg transition-colors"
                  >
                    {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    Sonlandır
                  </button>
                </div>
              )}

              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-sm font-semibold text-foreground">Kampanya Başlığı</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Örn: Hafta Sonu Özel Fırsatları"
                  className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                />
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Ürün ara..."
                  className="w-full pl-9 pr-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                />
              </div>
            </div>

            {/* Item list */}
            <div className="overflow-y-auto flex-1 p-4 space-y-4">
              {Object.entries(grouped).map(([cat, items]) => (
                <div key={cat}>
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2 px-1">{cat}</p>
                  <div className="space-y-1.5">
                    {items.map(item => {
                      const isSelected = selected.has(item.id);
                      const img = imageServingUrl(item.imageUrl);
                      const effectivePrice = item.discountPrice && item.discountPrice < item.price ? item.discountPrice : item.price;
                      return (
                        <button
                          key={item.id}
                          onClick={() => toggle(item.id)}
                          className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border bg-secondary/20 hover:border-primary/40"
                          }`}
                        >
                          {isSelected
                            ? <CheckSquare className="w-5 h-5 text-primary flex-shrink-0" />
                            : <Square className="w-5 h-5 text-muted-foreground/40 flex-shrink-0" />
                          }
                          {img ? (
                            <img src={img} alt={item.name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-secondary flex-shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm text-foreground truncate">{item.name}</p>
                            <p className="text-xs text-muted-foreground">{item.category}</p>
                          </div>
                          <span className="font-bold text-sm text-primary tabular-nums flex-shrink-0">
                            {formatCurrency(effectivePrice)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-border bg-secondary/20 flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground font-medium">
                {selected.size} ürün seçildi
              </span>
              <div className="flex gap-3">
                <button onClick={onClose} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors text-sm">
                  İptal
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || selected.size === 0 || !title.trim()}
                  className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-60 text-sm"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tag className="w-4 h-4" />}
                  Kampanyayı Başlat
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
