import { useState, useRef, useEffect } from "react";
import { useRestaurant } from "@/context/RestaurantContext";
import {
  useListMenuItems,
  useCreateMenuItem,
  useUpdateMenuItem,
  useDeleteMenuItem,
  getListMenuItemsQueryKey,
} from "@/hooks/use-menu-items";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { Plus, Edit2, Trash2, Eye, EyeOff, X, ChevronDown, ChevronRight, Tag, ImagePlus, Loader2, Percent, Settings2, FolderOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { motion, AnimatePresence } from "framer-motion";

const API = "/api";

const menuItemSchema = z.object({
  name: z.string().min(2, "Ürün adı en az 2 karakter olmalıdır"),
  description: z.string().optional().default(""),
  price: z.coerce.number().positive("Geçerli bir fiyat girin"),
  discountPrice: z.coerce.number().positive().optional().or(z.literal("")),
  campaignLabel: z.string().optional().default(""),
  category: z.string().min(2, "Kategori adı gerekli"),
  available: z.boolean().default(true),
});

type FormValues = z.infer<typeof menuItemSchema>;

type MenuCategory = { id: number; name: string; displayOrder: number };

const CATEGORY_COLORS: Record<string, string> = {};
const PALETTE = [
  "bg-orange-500/10 text-orange-600 border-orange-500/20",
  "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  "bg-violet-500/10 text-violet-600 border-violet-500/20",
  "bg-amber-500/10 text-amber-600 border-amber-500/20",
  "bg-rose-500/10 text-rose-600 border-rose-500/20",
  "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
];

function getCategoryColor(cat: string, index: number) {
  if (!CATEGORY_COLORS[cat]) {
    CATEGORY_COLORS[cat] = PALETTE[index % PALETTE.length];
  }
  return CATEGORY_COLORS[cat];
}

function imageServingUrl(objectPath: string | null | undefined): string | null {
  if (!objectPath) return null;
  if (objectPath.startsWith("http")) return objectPath;
  return `${API}/storage${objectPath}`;
}

async function uploadImage(file: File): Promise<string> {
  const metaRes = await fetch(`${API}/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type || "image/jpeg" }),
  });
  if (!metaRes.ok) throw new Error("URL alınamadı");
  const { uploadURL, objectPath } = await metaRes.json();
  const putRes = await fetch(uploadURL, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "image/jpeg" },
  });
  if (!putRes.ok) throw new Error("Yükleme başarısız");
  return objectPath as string;
}

export default function Menu() {
  const { restaurantId } = useRestaurant();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  const [collapsedInactive, setCollapsedInactive] = useState<Set<string>>(new Set());
  const [categoryToggleLoading, setCategoryToggleLoading] = useState<Set<string>>(new Set());
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: menuItems = [], isLoading } = useListMenuItems({ restaurantId });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListMenuItemsQueryKey({ restaurantId }) });

  const { mutate: createItem, isPending: isCreating } = useCreateMenuItem({
    mutation: {
      onSuccess: () => { invalidate(); closeAndReset(); toast({ title: "Ürün eklendi" }); },
      onError: (err: any) => {
        toast({ title: "Ürün eklenemedi", description: err?.message ?? "Sunucu hatası", variant: "destructive" });
      }
    }
  });
  
  const { mutate: updateItem, isPending: isUpdating } = useUpdateMenuItem({
    mutation: {
      onSuccess: () => { invalidate(); closeAndReset(); toast({ title: "Ürün güncellendi" }); },
      onError: (err: any) => {
        toast({ title: "Ürün güncellenemedi", description: err?.message ?? "Sunucu hatası", variant: "destructive" });
      }
    }
  });

  const { mutate: deleteItem } = useDeleteMenuItem({
    mutation: {
      onSuccess: () => { invalidate(); toast({ title: "Ürün silindi" }); },
      onError: (err: any) => {
        toast({ title: "Ürün silinemedi", description: err?.message ?? "Sunucu hatası", variant: "destructive" });
      }
    }
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: { name: "", description: "", price: undefined, discountPrice: "", campaignLabel: "", category: "", available: true }
  });

  const closeAndReset = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setCurrentImageUrl(null);
    setPreviewSrc(null);
    form.reset({ name: "", description: "", price: undefined, discountPrice: "", campaignLabel: "", category: "", available: true });
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    setCurrentImageUrl(item.imageUrl ?? null);
    setPreviewSrc(imageServingUrl(item.imageUrl));
    form.reset({
      name: item.name,
      description: item.description || "",
      price: item.price,
      discountPrice: item.discountPrice ?? "",
      campaignLabel: item.campaignLabel ?? "",
      category: item.category,
      available: item.available,
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("Bu ürünü silmek istediğinize emin misiniz?")) {
      deleteItem({ id });
    }
  };

  const handleToggleAvailable = (item: any) => {
    updateItem({ 
      id: item.id, 
      data: { ...item, restaurantId, available: !item.available } 
    });
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCats(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleInactive = (cat: string) => {
    setCollapsedInactive(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const toggleCategoryAvailability = async (category: string, currentItems: any[]) => {
    const allActive = currentItems.every(i => i.available);
    const targetAvailable = !allActive;
    setCategoryToggleLoading(prev => new Set(prev).add(category));
    try {
      const res = await fetch(`${API}/menu-items/category-availability`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, category, available: targetAvailable }),
      });
      if (!res.ok) throw new Error();
      await queryClient.invalidateQueries({ queryKey: getListMenuItemsQueryKey({ restaurantId }) });
      toast({ title: targetAvailable ? `"${category}" ürünleri aktif edildi` : `"${category}" ürünleri pasif edildi` });
    } catch {
      toast({ title: "Hata", description: "Durum güncellenemedi.", variant: "destructive" });
    } finally {
      setCategoryToggleLoading(prev => { const n = new Set(prev); n.delete(category); return n; });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    setPreviewSrc(localUrl);
    setIsUploading(true);
    try {
      const objectPath = await uploadImage(file);
      setCurrentImageUrl(objectPath);
      toast({ title: "Fotoğraf yüklendi" });
    } catch {
      setPreviewSrc(null);
      toast({ title: "Fotoğraf yüklenemedi", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = (data: FormValues) => {
    const payload = {
      ...data,
      restaurantId,
      imageUrl: currentImageUrl ?? undefined,
      discountPrice: data.discountPrice === "" || data.discountPrice == null ? null : Number(data.discountPrice),
      campaignLabel: data.campaignLabel?.trim() || null,
    };
    if (editingId) {
      updateItem({ id: editingId, data: payload as any });
    } else {
      createItem({ data: payload as any });
    }
  };

  type MenuOption = { id: number; name: string; isActive: boolean };
  const [options, setOptions] = useState<MenuOption[]>([]);
  const [newOptionName, setNewOptionName] = useState("");
  const [optionSaving, setOptionSaving] = useState(false);

  const [dbCategories, setDbCategories] = useState<MenuCategory[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);

  const API = import.meta.env.VITE_API_URL ?? "";

  const fetchOptions = () => {
    fetch(`${API}/api/menu-options?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => setOptions(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const fetchCategories = () => {
    fetch(`${API}/api/menu-categories?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(d => setDbCategories(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const addCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    setCategorySaving(true);
    try {
      const r = await fetch(`${API}/api/menu-categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, name, displayOrder: dbCategories.length }),
      });
      if (!r.ok) throw new Error();
      setNewCategoryName("");
      fetchCategories();
      toast({ title: "Kategori eklendi" });
    } catch { toast({ title: "Kategori eklenemedi", variant: "destructive" }); }
    finally { setCategorySaving(false); }
  };

  const deleteCategory = async (id: number, name: string) => {
    if (!confirm(`"${name}" kategorisini silmek istediğinizden emin misiniz?`)) return;
    try {
      await fetch(`${API}/api/menu-categories/${id}`, { method: "DELETE" });
      fetchCategories();
      toast({ title: "Kategori silindi" });
    } catch { toast({ title: "Kategori silinemedi", variant: "destructive" }); }
  };

  useEffect(() => { fetchOptions(); fetchCategories(); }, [restaurantId]);

  const addOption = async () => {
    const name = newOptionName.trim();
    if (!name) return;
    setOptionSaving(true);
    try {
      const r = await fetch(`${API}/api/menu-options`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, name }),
      });
      if (!r.ok) throw new Error();
      setNewOptionName("");
      fetchOptions();
      toast({ title: "Opsiyon eklendi" });
    } catch { toast({ title: "Eklenemedi", variant: "destructive" }); }
    finally { setOptionSaving(false); }
  };

  const toggleOption = async (opt: MenuOption) => {
    await fetch(`${API}/api/menu-options/${opt.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !opt.isActive }),
    });
    fetchOptions();
  };

  const deleteOption = async (id: number) => {
    if (!confirm("Bu opsiyonu silmek istediğinizden emin misiniz?")) return;
    await fetch(`${API}/api/menu-options/${id}`, { method: "DELETE" });
    fetchOptions();
    toast({ title: "Opsiyon silindi" });
  };

  const dbCategoryNames = dbCategories.map(c => c.name);
  const categories = Array.from(new Set(menuItems.map(item => item.category))).sort((a, b) => {
    const ai = dbCategoryNames.indexOf(a);
    const bi = dbCategoryNames.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b, "tr");
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return (
    <div className="space-y-8 relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Menü Yönetimi</h1>
          <p className="text-muted-foreground mt-1">
            {categories.length} kategori · {menuItems.length} ürün
          </p>
        </div>
        <button
          onClick={() => { closeAndReset(); setIsModalOpen(true); }}
          className="px-6 py-3 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Yeni Ürün Ekle
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 bg-secondary/50 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : menuItems.length === 0 ? (
        <div className="py-24 text-center border-2 border-dashed border-border rounded-2xl bg-secondary/20">
          <Tag className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
          <h3 className="text-lg font-bold text-foreground">Henüz ürün yok</h3>
          <p className="text-muted-foreground mt-1 text-sm">Menüye ürün eklemek için "Yeni Ürün Ekle" butonuna tıklayın.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {categories.map((category, catIdx) => {
            const items = menuItems.filter(i => i.category === category);
            const activeItems = items.filter(i => i.available);
            const inactiveItems = items.filter(i => !i.available);
            const isCollapsed = collapsedCats.has(category);
            const isInactiveCollapsed = collapsedInactive.has(category);
            const colorClass = getCategoryColor(category, catIdx);
            const activeCount = activeItems.length;

            const allActive = items.every(i => i.available);
            const isCatLoading = categoryToggleLoading.has(category);

            return (
              <div
                key={category}
                className="bg-card border border-border/60 rounded-2xl overflow-hidden shadow-subtle"
              >
                {/* Category Header */}
                <div className="flex items-center justify-between pr-3">
                  <button
                    onClick={() => toggleCategory(category)}
                    className="flex-1 flex items-center gap-3 px-5 py-4 hover:bg-secondary/30 transition-colors text-left"
                  >
                    {isCollapsed
                      ? <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    }
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${colorClass}`}>
                      {category}
                    </span>
                    <span className="text-sm text-muted-foreground font-medium">
                      {items.length} ürün
                    </span>
                    {activeCount < items.length && (
                      <span className="text-xs text-muted-foreground/60">
                        · {items.length - activeCount} pasif
                      </span>
                    )}
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); toggleCategoryAvailability(category, items); }}
                    disabled={isCatLoading}
                    className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-50 flex-shrink-0 shadow-sm active:scale-95 ${
                      allActive
                        ? "bg-red-500 hover:bg-red-600 text-white"
                        : "bg-emerald-500 hover:bg-emerald-600 text-white"
                    }`}
                    title={allActive ? "Tüm ürünleri pasif yap" : "Tüm ürünleri aktif yap"}
                  >
                    {isCatLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : allActive ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    {allActive ? "Kapat" : "Aç"}
                  </button>
                </div>

                {/* Items Table */}
                <AnimatePresence initial={false}>
                  {!isCollapsed && (
                    <motion.div
                      key="content"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeInOut" }}
                      style={{ overflow: "hidden" }}
                    >
                      <div className="border-t border-border/50">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-secondary/30">
                              <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-2.5 w-12">Foto</th>
                              <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-2.5">Ürün Adı</th>
                              <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-2.5 hidden md:table-cell">Açıklama</th>
                              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-2.5">Fiyat</th>
                              <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-2.5">Durum</th>
                              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-2.5">İşlemler</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/40">
                            {activeItems.map(item => {
                              const imgUrl = imageServingUrl(item.imageUrl);
                              return (
                                <tr
                                  key={item.id}
                                  className="group transition-colors hover:bg-secondary/20"
                                >
                                  <td className="px-5 py-2.5">
                                    {imgUrl ? (
                                      <img
                                        src={imgUrl}
                                        alt={item.name}
                                        className="w-10 h-10 rounded-xl object-cover border border-border/50"
                                      />
                                    ) : (
                                      <div className="w-10 h-10 rounded-xl bg-secondary/70 flex items-center justify-center border border-dashed border-border">
                                        <ImagePlus className="w-4 h-4 text-muted-foreground/40" />
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5">
                                    <span className="font-semibold text-sm text-foreground">{item.name}</span>
                                  </td>
                                  <td className="px-4 py-2.5 hidden md:table-cell">
                                    <span className="text-xs text-muted-foreground line-clamp-1 max-w-xs">
                                      {item.description || <span className="italic opacity-50">Açıklama yok</span>}
                                    </span>
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    {(item as any).discountPrice && (item as any).discountPrice < item.price ? (
                                      <div className="flex flex-col items-end">
                                        <span className="font-black text-sm text-primary tabular-nums">{formatCurrency((item as any).discountPrice)}</span>
                                        <span className="text-xs text-muted-foreground line-through tabular-nums">{formatCurrency(item.price)}</span>
                                      </div>
                                    ) : (
                                      <span className="font-black text-sm text-primary tabular-nums">{formatCurrency(item.price)}</span>
                                    )}
                                  </td>
                                  <td className="px-4 py-2.5 text-center">
                                    <button
                                      onClick={() => handleToggleAvailable(item)}
                                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full transition-all ${
                                        item.available
                                          ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20"
                                          : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                                      }`}
                                    >
                                      {item.available
                                        ? <><Eye className="w-3 h-3" /> Aktif</>
                                        : <><EyeOff className="w-3 h-3" /> Pasif</>
                                      }
                                    </button>
                                  </td>
                                  <td className="px-5 py-2.5 text-right">
                                    <div className="flex items-center justify-end gap-1">
                                      <button
                                        onClick={() => handleEdit(item)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                                        title="Düzenle"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        onClick={() => handleDelete(item.id)}
                                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                        title="Sil"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Pasif Ürünler */}
                      {inactiveItems.length > 0 && (
                        <div className="border-t border-dashed border-border/60">
                          <button
                            onClick={() => toggleInactive(category)}
                            className="w-full flex items-center gap-2 px-5 py-2.5 text-left hover:bg-secondary/20 transition-colors"
                          >
                            {isInactiveCollapsed
                              ? <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 flex-shrink-0" />
                              : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/60 flex-shrink-0" />
                            }
                            <EyeOff className="w-3 h-3 text-muted-foreground/50" />
                            <span className="text-xs font-semibold text-muted-foreground/70">
                              Pasif Ürünler ({inactiveItems.length})
                            </span>
                          </button>
                          {!isInactiveCollapsed && (
                            <table className="w-full opacity-60">
                              <tbody className="divide-y divide-border/30">
                                {inactiveItems.map(item => {
                                  const imgUrl = imageServingUrl(item.imageUrl);
                                  return (
                                    <tr key={item.id} className="group transition-colors hover:bg-secondary/10">
                                      <td className="px-5 py-2">
                                        {imgUrl ? (
                                          <img src={imgUrl} alt={item.name} className="w-8 h-8 rounded-lg object-cover border border-border/40 grayscale" />
                                        ) : (
                                          <div className="w-8 h-8 rounded-lg bg-secondary/50 flex items-center justify-center border border-dashed border-border/40">
                                            <ImagePlus className="w-3.5 h-3.5 text-muted-foreground/30" />
                                          </div>
                                        )}
                                      </td>
                                      <td className="px-3 py-2">
                                        <span className="font-medium text-sm text-muted-foreground line-through">{item.name}</span>
                                      </td>
                                      <td className="px-4 py-2 hidden md:table-cell">
                                        <span className="text-xs text-muted-foreground/60 line-clamp-1 max-w-xs">{item.description}</span>
                                      </td>
                                      <td className="px-4 py-2 text-right">
                                        <span className="font-semibold text-sm text-muted-foreground tabular-nums">{formatCurrency(item.price)}</span>
                                      </td>
                                      <td className="px-4 py-2 text-center">
                                        <button
                                          onClick={() => handleToggleAvailable(item)}
                                          className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-secondary text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-600 transition-all"
                                        >
                                          <EyeOff className="w-3 h-3" /> Pasif
                                        </button>
                                      </td>
                                      <td className="px-5 py-2 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                          <button
                                            onClick={() => handleEdit(item)}
                                            className="p-1.5 rounded-lg text-muted-foreground/60 hover:text-primary hover:bg-primary/10 transition-colors"
                                            title="Düzenle"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            onClick={() => handleDelete(item.id)}
                                            className="p-1.5 rounded-lg text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors"
                                            title="Sil"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {/* Kategori Yönetimi */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-secondary/30">
          <FolderOpen className="w-5 h-5 text-primary" />
          <div>
            <h2 className="font-bold text-foreground">Kategori Yönetimi</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Yeni ürün eklerken kullanılacak kategorileri buradan tanımlayın</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={e => setNewCategoryName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } }}
              placeholder="Örn: Et, Tavuk, İçecekler..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              onClick={addCategory}
              disabled={categorySaving || !newCategoryName.trim()}
              className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {categorySaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Ekle
            </button>
          </div>
          {dbCategories.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4 italic">Henüz kategori eklenmedi.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {dbCategories.map(cat => (
                <div key={cat.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border bg-secondary border-border text-sm font-medium">
                  <span className="text-foreground">{cat.name}</span>
                  <button
                    onClick={() => deleteCategory(cat.id, cat.name)}
                    className="ml-1 text-muted-foreground hover:text-destructive transition-colors"
                    title="Kategoriyi sil"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">💡 Kategori silinirse mevcut ürünler etkilenmez. Ürünlerin kategorisi değişmez.</p>
        </div>
      </div>

      {/* Opsiyonlar Bölümü */}
      <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-secondary/30">
          <Settings2 className="w-5 h-5 text-primary" />
          <div>
            <h2 className="font-bold text-foreground">Opsiyonlar</h2>
            <p className="text-xs text-muted-foreground mt-0.5">Bol soslu, az soslu, acılı, sade gibi seçenekler — garson panelinde ürün eklerken görünür</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={newOptionName}
              onChange={e => setNewOptionName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addOption(); } }}
              placeholder="Örn: Bol soslu, Az soslu, Acılı, Soğansız..."
              className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              onClick={addOption}
              disabled={optionSaving || !newOptionName.trim()}
              className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold text-sm transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {optionSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Ekle
            </button>
          </div>
          {options.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4 italic">Henüz opsiyon eklenmedi.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {options.map(opt => (
                <div key={opt.id} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-medium transition-all ${opt.isActive ? "bg-primary/10 border-primary/30 text-primary" : "bg-secondary border-border text-muted-foreground line-through opacity-60"}`}>
                  <button onClick={() => toggleOption(opt)} className="hover:opacity-70 transition-opacity" title={opt.isActive ? "Devre dışı bırak" : "Etkinleştir"}>
                    {opt.name}
                  </button>
                  <button onClick={() => deleteOption(opt.id)} className="ml-1 text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">💡 İsme tıklayarak aktif/pasif yapabilirsiniz. Aktif opsiyonlar garson panelinde görünür.</p>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={closeAndReset} />
          
          <div className="bg-card w-full max-w-lg rounded-3xl shadow-2xl border border-border relative z-10 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-secondary/30">
              <h2 className="text-xl font-bold">{editingId ? "Ürünü Düzenle" : "Yeni Ürün Ekle"}</h2>
              <button onClick={closeAndReset} className="p-2 hover:bg-black/5 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="menu-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                {/* Image Upload */}
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-foreground">Ürün Fotoğrafı</label>
                  <div className="flex items-center gap-4">
                    {previewSrc ? (
                      <div className="relative">
                        <img
                          src={previewSrc}
                          alt="Önizleme"
                          className="w-20 h-20 rounded-2xl object-cover border border-border shadow-sm"
                        />
                        {isUploading && (
                          <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center">
                            <Loader2 className="w-5 h-5 text-white animate-spin" />
                          </div>
                        )}
                        {!isUploading && (
                          <button
                            type="button"
                            onClick={() => { setPreviewSrc(null); setCurrentImageUrl(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                            className="absolute -top-2 -right-2 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center shadow-md"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="w-20 h-20 rounded-2xl border-2 border-dashed border-border bg-secondary/40 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-all"
                      >
                        <ImagePlus className="w-6 h-6 text-muted-foreground/50" />
                        <span className="text-xs text-muted-foreground/50 mt-1">Ekle</span>
                      </div>
                    )}
                    <div className="flex-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        className="px-4 py-2.5 border border-border rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:border-primary/50 transition-all disabled:opacity-50 flex items-center gap-2"
                      >
                        {isUploading ? <><Loader2 className="w-4 h-4 animate-spin" /> Yükleniyor...</> : <><ImagePlus className="w-4 h-4" /> Fotoğraf Seç</>}
                      </button>
                      <p className="text-xs text-muted-foreground mt-1.5">JPG, PNG veya WEBP · Maks. 5MB</p>
                    </div>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Kategori <span className="text-destructive">*</span></label>
                  {dbCategories.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {dbCategories.map(cat => {
                        const selected = form.watch("category") === cat.name;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => form.setValue("category", cat.name, { shouldValidate: true })}
                            className={`px-3 py-2.5 rounded-xl text-sm font-semibold border-2 transition-all text-center ${
                              selected
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-secondary/50 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                            }`}
                          >
                            {cat.name}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic py-2">
                      Henüz kategori eklenmedi. Aşağıdaki "Kategori Yönetimi" bölümünden kategori ekleyin.
                    </p>
                  )}
                  <div className="mt-2">
                    <input
                      type="text"
                      value={form.watch("category")}
                      onChange={e => form.setValue("category", e.target.value, { shouldValidate: true })}
                      placeholder="Ya da kategori adı yazın..."
                      className="w-full px-4 py-2.5 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm"
                    />
                  </div>
                  {form.formState.errors.category && <p className="text-xs text-destructive">{form.formState.errors.category.message}</p>}
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Ürün Adı <span className="text-destructive">*</span></label>
                  <input 
                    {...form.register("name")} 
                    placeholder="Örn: Et Döner Dürüm"
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm"
                  />
                  {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Fiyat (₺) <span className="text-destructive">*</span></label>
                  <input 
                    type="number" step="0.01"
                    {...form.register("price")} 
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm font-bold"
                  />
                  {form.formState.errors.price && <p className="text-xs text-destructive">{form.formState.errors.price.message}</p>}
                </div>

                {/* Discount Section */}
                <div className="space-y-3 p-4 bg-orange-500/5 border border-orange-500/20 rounded-xl">
                  <div className="flex items-center gap-2">
                    <Percent className="w-4 h-4 text-orange-500" />
                    <span className="text-sm font-bold text-orange-600">İndirim / Kampanya</span>
                    <span className="text-xs text-muted-foreground">(İsteğe bağlı)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground">İndirimli Fiyat (₺)</label>
                      <input
                        type="number" step="0.01"
                        {...form.register("discountPrice")}
                        placeholder="0.00"
                        className="w-full px-3 py-2.5 bg-white border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/50 focus:border-orange-400 transition-all text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-muted-foreground">Kampanya Etiketi</label>
                      <input
                        {...form.register("campaignLabel")}
                        placeholder="Örn: Özel Teklif"
                        className="w-full px-3 py-2.5 bg-white border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/50 focus:border-orange-400 transition-all text-sm"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    İndirimli fiyat girilirse müşteri uygulamasına push bildirim gider ve ürün indirimli gösterilir.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Açıklama (İsteğe bağlı)</label>
                  <textarea 
                    {...form.register("description")} 
                    placeholder="İçindekiler, detaylar..."
                    rows={3}
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm resize-none"
                  />
                </div>

                <label className="flex items-center gap-3 p-4 border border-border rounded-xl cursor-pointer hover:bg-secondary/30 transition-colors">
                  <input 
                    type="checkbox" 
                    {...form.register("available")} 
                    className="w-5 h-5 rounded text-primary focus:ring-primary accent-primary"
                  />
                  <div>
                    <p className="font-semibold text-sm">Satışa Açık</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Müşteriler menüde bu ürünü görebilir ve sipariş verebilir.</p>
                  </div>
                </label>
              </form>
            </div>
            
            <div className="p-6 border-t border-border bg-secondary/30 flex justify-end gap-3">
              <button 
                type="button" 
                onClick={closeAndReset}
                className="px-6 py-2.5 font-bold text-muted-foreground hover:text-foreground transition-colors"
              >
                İptal
              </button>
              <button 
                type="submit" 
                form="menu-form"
                disabled={isCreating || isUpdating || isUploading}
                className="px-8 py-2.5 bg-primary hover:bg-primary/90 text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-70 flex items-center gap-2"
              >
                {(isCreating || isUpdating) ? "Kaydediliyor..." : "Kaydet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
