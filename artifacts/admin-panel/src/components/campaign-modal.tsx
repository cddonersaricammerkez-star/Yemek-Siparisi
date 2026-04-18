import { useState, useEffect, useRef } from "react";
import { X, Tag, Search, CheckSquare, Square, Loader2, Trash2, Plus, PlusCircle, ImagePlus, Image, Pencil, ToggleLeft, ToggleRight, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";
import { useRestaurant } from "@/context/RestaurantContext";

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

interface CustomItem {
  _key: string;
  name: string;
  price: string;
  category: string;
  imageUrl: string | null;
  imagePreview: string | null;
  uploading: boolean;
}

interface SelectedMenuEntry {
  id: number;
  campaignPrice: string;
}

interface CampaignSummary {
  id: number;
  title: string;
  isActive: boolean;
  itemCount: number;
  createdAt: string;
}

interface Props {
  onClose: () => void;
}

function imageServingUrl(url: string | null | undefined) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${API}/storage${url}`;
}

async function uploadImage(file: File): Promise<string> {
  const metaRes = await fetch(`${API}/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
  });
  if (!metaRes.ok) throw new Error("URL alınamadı");
  const { uploadURL, objectPath } = await metaRes.json();
  const putRes = await fetch(uploadURL, { method: "PUT", body: file, headers: { "Content-Type": file.type || "image/jpeg" } });
  if (!putRes.ok) throw new Error("Yükleme başarısız");
  return objectPath as string;
}

export function CampaignModal({ onClose }: Props) {
  const { restaurantId } = useRestaurant();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Editor state
  const [view, setView] = useState<"list" | "editor">("list");
  const [editingId, setEditingId] = useState<number | null>(null); // null = create new
  const [title, setTitle] = useState("");
  const [selected, setSelected] = useState<Map<number, SelectedMenuEntry>>(new Map());
  const [customItems, setCustomItems] = useState<CustomItem[]>([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const { toast } = useToast();

  const loadData = async () => {
    try {
      const [items, camps] = await Promise.all([
        fetch(`${API}/menu-items?restaurantId=${restaurantId}`).then(r => r.json()),
        fetch(`${API}/campaigns`).then(r => r.json()),
      ]);
      setMenuItems((items || []).filter((i: MenuItem) => i.available));
      setCampaigns(camps || []);
    } catch {
      toast({ title: "Veriler yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setSelected(new Map());
    setCustomItems([]);
    setSearch("");
    setView("editor");
  };

  const openEdit = async (id: number) => {
    setLoadingEdit(true);
    try {
      const raw = await fetch(`${API}/campaigns/${id}/raw`).then(r => r.json());
      if (!raw) return;
      setEditingId(id);
      setTitle(raw.title);
      const newSelected = new Map<number, SelectedMenuEntry>();
      const newCustom: CustomItem[] = [];
      for (const item of (raw.items as any[])) {
        if (item.type === "menu") {
          newSelected.set(item.id, { id: item.id, campaignPrice: item.campaignPrice != null ? String(item.campaignPrice) : "" });
        } else {
          newCustom.push({
            _key: crypto.randomUUID(),
            name: item.name || "",
            price: item.price != null ? String(item.price) : "",
            category: item.category || "Özel",
            imageUrl: item.imageUrl || null,
            imagePreview: item.imageUrl ? imageServingUrl(item.imageUrl) : null,
            uploading: false,
          });
        }
      }
      setSelected(newSelected);
      setCustomItems(newCustom);
      setSearch("");
      setView("editor");
    } catch {
      toast({ title: "Kampanya verileri yüklenemedi", variant: "destructive" });
    } finally {
      setLoadingEdit(false);
    }
  };

  const handleToggle = async (camp: CampaignSummary) => {
    setTogglingId(camp.id);
    try {
      await fetch(`${API}/campaigns/${camp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !camp.isActive }),
      });
      setCampaigns(prev => prev.map(c => c.id === camp.id ? { ...c, isActive: !c.isActive } : c));
    } catch {
      toast({ title: "Durum değiştirilemedi", variant: "destructive" });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Bu kampanyayı silmek istediğinize emin misiniz?")) return;
    setDeletingId(id);
    try {
      await fetch(`${API}/campaigns/${id}`, { method: "DELETE" });
      setCampaigns(prev => prev.filter(c => c.id !== id));
      toast({ title: "Kampanya silindi" });
    } catch {
      toast({ title: "Silme başarısız", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  const toggleMenu = (item: MenuItem) => {
    setSelected(prev => {
      const map = new Map(prev);
      if (map.has(item.id)) {
        map.delete(item.id);
      } else {
        const defaultPrice = item.discountPrice && item.discountPrice < item.price ? String(item.discountPrice) : String(item.price);
        map.set(item.id, { id: item.id, campaignPrice: defaultPrice });
      }
      return map;
    });
  };

  const updateMenuPrice = (id: number, val: string) => {
    setSelected(prev => {
      const map = new Map(prev);
      const entry = map.get(id);
      if (entry) map.set(id, { ...entry, campaignPrice: val });
      return map;
    });
  };

  const addCustomItem = () => {
    setCustomItems(prev => [...prev, { _key: crypto.randomUUID(), name: "", price: "", category: "Özel", imageUrl: null, imagePreview: null, uploading: false }]);
  };

  const updateCustomItem = (key: string, field: keyof Omit<CustomItem, "_key" | "imageUrl" | "imagePreview" | "uploading">, val: string) => {
    setCustomItems(prev => prev.map(c => c._key === key ? { ...c, [field]: val } : c));
  };

  const removeCustomItem = (key: string) => {
    setCustomItems(prev => prev.filter(c => c._key !== key));
  };

  const handleCustomImageChange = async (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const preview = URL.createObjectURL(file);
    setCustomItems(prev => prev.map(c => c._key === key ? { ...c, imagePreview: preview, uploading: true } : c));
    try {
      const objectPath = await uploadImage(file);
      setCustomItems(prev => prev.map(c => c._key === key ? { ...c, imageUrl: objectPath, uploading: false } : c));
    } catch {
      toast({ title: "Resim yüklenemedi", variant: "destructive" });
      setCustomItems(prev => prev.map(c => c._key === key ? { ...c, imagePreview: null, uploading: false } : c));
    }
  };

  const handleSave = async () => {
    if (!title.trim()) return toast({ title: "Kampanya başlığı gerekli", variant: "destructive" });

    const menuEntries = Array.from(selected.values()).map(e => ({
      type: "menu" as const,
      id: e.id,
      campaignPrice: parseFloat(e.campaignPrice) || undefined,
    }));

    const validCustom = customItems.filter(c => c.name.trim() && parseFloat(c.price) > 0);
    const customEntries = validCustom.map(c => ({
      type: "custom" as const,
      name: c.name.trim(),
      price: parseFloat(c.price),
      category: c.category.trim() || "Özel",
      imageUrl: c.imageUrl || undefined,
    }));

    const allItems = [...menuEntries, ...customEntries];
    if (allItems.length === 0) return toast({ title: "En az bir ürün ekleyin", variant: "destructive" });

    setSaving(true);
    try {
      if (editingId !== null) {
        await fetch(`${API}/campaigns/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), items: allItems }),
        });
        toast({ title: "Kampanya güncellendi! ✅" });
      } else {
        await fetch(`${API}/campaigns`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim(), items: allItems, isActive: true }),
        });
        toast({ title: "Yeni kampanya oluşturuldu! 🎉" });
      }
      setView("list");
      setLoading(true);
      await loadData();
    } catch {
      toast({ title: "Kayıt başarısız", variant: "destructive" });
    } finally {
      setSaving(false);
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

  const totalSelected = selected.size + customItems.filter(c => c.name.trim() && parseFloat(c.price) > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="bg-card w-full max-w-2xl rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center gap-3 bg-gradient-to-r from-primary/5 to-orange-500/5 flex-shrink-0">
          {view === "editor" && (
            <button onClick={() => setView("list")} className="p-1.5 hover:bg-black/5 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-muted-foreground" />
            </button>
          )}
          <Tag className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-bold flex-1">
            {view === "list" ? "Kampanya Yönetimi" : editingId !== null ? "Kampanyayı Düzenle" : "Yeni Kampanya"}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-black/5 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : view === "list" ? (
          /* ─── LIST VIEW ─── */
          <>
            <div className="overflow-y-auto flex-1 p-5 space-y-3">
              {campaigns.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted-foreground">
                  <Tag className="w-10 h-10 opacity-30" />
                  <p className="text-sm font-medium">Henüz kampanya oluşturulmadı</p>
                </div>
              ) : (
                campaigns.map(camp => (
                  <div key={camp.id} className={`rounded-2xl border-2 p-4 flex items-center gap-3 transition-all ${camp.isActive ? "border-primary/30 bg-primary/5" : "border-border bg-secondary/20"}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${camp.isActive ? "bg-green-500/15 text-green-700" : "bg-gray-400/20 text-gray-500"}`}>
                          {camp.isActive ? "Aktif" : "Pasif"}
                        </span>
                      </div>
                      <p className="font-bold text-sm text-foreground truncate">{camp.title}</p>
                      <p className="text-xs text-muted-foreground">{camp.itemCount} ürün</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => handleToggle(camp)}
                        disabled={togglingId === camp.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                          camp.isActive
                            ? "bg-green-500/10 border-green-500/30 text-green-700 hover:bg-red-500/10 hover:border-red-400/30 hover:text-red-600"
                            : "bg-secondary border-border text-muted-foreground hover:bg-green-500/10 hover:border-green-500/30 hover:text-green-700"
                        }`}
                        title={camp.isActive ? "Yayından kaldır" : "Yayına al"}
                      >
                        {togglingId === camp.id
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : camp.isActive
                            ? <ToggleRight className="w-4 h-4" />
                            : <ToggleLeft className="w-4 h-4" />
                        }
                        <span>{togglingId === camp.id ? "..." : camp.isActive ? "Yayında" : "Yayında Değil"}</span>
                      </button>
                      <button
                        onClick={() => openEdit(camp.id)}
                        disabled={loadingEdit}
                        className="p-2 text-amber-600 hover:bg-amber-500/10 rounded-lg transition-colors"
                        title="Düzenle"
                      >
                        {loadingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pencil className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleDelete(camp.id)}
                        disabled={deletingId === camp.id}
                        className="p-2 text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                        title="Sil"
                      >
                        {deletingId === camp.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="p-5 border-t border-border bg-secondary/20 flex items-center justify-between gap-3 flex-shrink-0">
              <span className="text-sm text-muted-foreground">{campaigns.filter(c => c.isActive).length} aktif / {campaigns.length} toplam kampanya</span>
              <div className="flex gap-3">
                <button onClick={onClose} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors text-sm">
                  Kapat
                </button>
                <button
                  onClick={openCreate}
                  className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Yeni Kampanya
                </button>
              </div>
            </div>
          </>
        ) : (
          /* ─── EDITOR VIEW ─── */
          <>
            <div className="p-5 border-b border-border space-y-3 flex-shrink-0">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Kampanya Başlığı</label>
                <input
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Örn: Hafta Sonu Özel Fırsatları"
                  className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                />
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Menü ürünü ara..."
                  className="w-full pl-9 pr-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary"
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-4 space-y-6">
              {/* Custom items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Menüde Olmayan Özel Ürünler</p>
                  <button onClick={addCustomItem} className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary/80 transition-colors">
                    <PlusCircle className="w-3.5 h-3.5" />
                    Ürün Ekle
                  </button>
                </div>
                {customItems.length === 0 ? (
                  <button onClick={addCustomItem} className="w-full py-3 border-2 border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary/40 hover:text-primary transition-all flex items-center justify-center gap-2">
                    <Plus className="w-4 h-4" />
                    Menüde olmayan özel ürün ekle
                  </button>
                ) : (
                  <div className="space-y-3">
                    {customItems.map(c => (
                      <div key={c._key} className="border-2 border-primary/20 bg-primary/5 rounded-2xl overflow-hidden">
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" ref={el => { fileInputRefs.current[c._key] = el; }} onChange={e => handleCustomImageChange(c._key, e)} />
                        <button type="button" onClick={() => fileInputRefs.current[c._key]?.click()} disabled={c.uploading} className="relative w-full aspect-video bg-secondary/60 hover:bg-secondary/80 transition-colors flex flex-col items-center justify-center gap-2 group">
                          {c.uploading ? (
                            <><Loader2 className="w-7 h-7 animate-spin text-primary" /><span className="text-xs text-muted-foreground font-medium">Yükleniyor…</span></>
                          ) : c.imagePreview ? (
                            <>
                              <img src={c.imagePreview} alt="önizleme" className="absolute inset-0 w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1">
                                <ImagePlus className="w-6 h-6 text-white" />
                                <span className="text-xs text-white font-semibold">Resmi değiştir</span>
                              </div>
                            </>
                          ) : (
                            <><ImagePlus className="w-7 h-7 text-muted-foreground" /><span className="text-xs text-muted-foreground font-medium">Resim ekle (opsiyonel)</span></>
                          )}
                        </button>
                        <div className="p-3 grid grid-cols-2 gap-2">
                          <input value={c.name} onChange={e => updateCustomItem(c._key, "name", e.target.value)} placeholder="Ürün adı *" className="col-span-2 px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
                          <input value={c.price} onChange={e => updateCustomItem(c._key, "price", e.target.value)} placeholder="Fiyat ₺ *" type="number" min="0" className="px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
                          <input value={c.category} onChange={e => updateCustomItem(c._key, "category", e.target.value)} placeholder="Kategori" className="px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50" />
                          <button onClick={() => removeCustomItem(c._key)} className="col-span-2 flex items-center justify-center gap-1 py-1.5 text-destructive hover:bg-destructive/10 rounded-lg transition-colors text-xs font-semibold">
                            <X className="w-3.5 h-3.5" />
                            Ürünü Kaldır
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Menu items */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Mevcut Menü Ürünleri</p>
                {Object.entries(grouped).map(([cat, items]) => (
                  <div key={cat} className="mb-4">
                    <p className="text-xs font-semibold text-muted-foreground mb-1.5 px-1">{cat}</p>
                    <div className="space-y-1.5">
                      {items.map(item => {
                        const isSelected = selected.has(item.id);
                        const entry = selected.get(item.id);
                        const img = imageServingUrl(item.imageUrl);
                        const originalPrice = item.discountPrice && item.discountPrice < item.price ? item.discountPrice : item.price;
                        return (
                          <div key={item.id} className={`rounded-xl border-2 transition-all overflow-hidden ${isSelected ? "border-primary bg-primary/5" : "border-border bg-secondary/20"}`}>
                            <button onClick={() => toggleMenu(item)} className="w-full flex items-center gap-3 p-3 text-left hover:bg-primary/5 transition-colors">
                              {isSelected ? <CheckSquare className="w-5 h-5 text-primary flex-shrink-0" /> : <Square className="w-5 h-5 text-muted-foreground/40 flex-shrink-0" />}
                              {img ? (
                                <img src={img} alt={item.name} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-secondary flex-shrink-0 flex items-center justify-center">
                                  <Image className="w-4 h-4 text-muted-foreground/40" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-sm text-foreground truncate">{item.name}</p>
                                <p className="text-xs text-muted-foreground">{item.category}</p>
                              </div>
                              <span className="font-bold text-sm text-muted-foreground tabular-nums flex-shrink-0 line-through">
                                {formatCurrency(originalPrice)}
                              </span>
                            </button>
                            {isSelected && (
                              <div className="px-4 pb-3 flex items-center gap-3">
                                <span className="text-xs font-semibold text-primary">Kampanya Fiyatı:</span>
                                <div className="flex items-center gap-1">
                                  <span className="text-xs text-muted-foreground">₺</span>
                                  <input
                                    value={entry?.campaignPrice ?? ""}
                                    onChange={e => updateMenuPrice(item.id, e.target.value)}
                                    onClick={e => e.stopPropagation()}
                                    type="number" min="0" placeholder="Yeni fiyat"
                                    className="w-28 px-3 py-1.5 bg-background border-2 border-primary/30 rounded-lg text-sm font-bold text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                                  />
                                </div>
                                {entry && parseFloat(entry.campaignPrice) < originalPrice && (
                                  <span className="text-xs font-bold text-green-600">
                                    %{Math.round((1 - parseFloat(entry.campaignPrice) / originalPrice) * 100)} indirim
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-border bg-secondary/20 flex items-center justify-between gap-3 flex-shrink-0">
              <span className="text-sm text-muted-foreground font-medium">{totalSelected} ürün seçildi</span>
              <div className="flex gap-3">
                <button onClick={() => setView("list")} className="px-5 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors text-sm">
                  Geri
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || totalSelected === 0 || !title.trim()}
                  className="flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-60 text-sm"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingId !== null ? <Pencil className="w-4 h-4" /> : <Tag className="w-4 h-4" />}
                  {editingId !== null ? "Güncelle" : "Kampanya Oluştur"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
