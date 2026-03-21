import { useState } from "react";
import { 
  useListMenuItems, 
  useCreateMenuItem, 
  useUpdateMenuItem, 
  useDeleteMenuItem, 
  getListMenuItemsQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/format";
import { Plus, Edit2, Trash2, Eye, EyeOff, X, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

const menuItemSchema = z.object({
  name: z.string().min(2, "Ürün adı en az 2 karakter olmalıdır"),
  description: z.string().optional().default(""),
  price: z.coerce.number().positive("Geçerli bir fiyat girin"),
  category: z.string().min(2, "Kategori adı gerekli"),
  available: z.boolean().default(true),
});

type FormValues = z.infer<typeof menuItemSchema>;

export default function Menu() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: menuItems = [], isLoading } = useListMenuItems({ restaurantId: 3 });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListMenuItemsQueryKey({ restaurantId: 3 }) });

  const { mutate: createItem, isPending: isCreating } = useCreateMenuItem({
    mutation: { onSuccess: () => { invalidate(); closeAndReset(); toast({ title: "Ürün eklendi" }); } }
  });
  
  const { mutate: updateItem, isPending: isUpdating } = useUpdateMenuItem({
    mutation: { onSuccess: () => { invalidate(); closeAndReset(); toast({ title: "Ürün güncellendi" }); } }
  });

  const { mutate: deleteItem } = useDeleteMenuItem({
    mutation: { onSuccess: () => { invalidate(); toast({ title: "Ürün silindi" }); } }
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: { name: "", description: "", price: 0, category: "", available: true }
  });

  const closeAndReset = () => {
    setIsModalOpen(false);
    setEditingId(null);
    form.reset({ name: "", description: "", price: 0, category: "", available: true });
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    form.reset({
      name: item.name,
      description: item.description || "",
      price: item.price,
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
      data: { ...item, restaurantId: 3, available: !item.available } 
    });
  };

  const onSubmit = (data: FormValues) => {
    const payload = { ...data, restaurantId: 3 };
    if (editingId) {
      updateItem({ id: editingId, data: payload });
    } else {
      createItem({ data: payload });
    }
  };

  // Group items by category
  const categories = Array.from(new Set(menuItems.map(item => item.category)));

  return (
    <div className="space-y-8 relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Menü Yönetimi</h1>
          <p className="text-muted-foreground mt-1">Ürün ekleyin, fiyatları güncelleyin ve menüyü düzenleyin.</p>
        </div>
        <button
          onClick={() => { closeAndReset(); setIsModalOpen(true); }}
          className="px-6 py-3 bg-primary hover:bg-primary-border text-primary-foreground rounded-xl font-bold shadow-lg shadow-primary/25 transition-all flex items-center gap-2 active:scale-95"
        >
          <Plus className="w-5 h-5" />
          Yeni Ürün Ekle
        </button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => <div key={i} className="h-40 bg-secondary/50 animate-pulse rounded-2xl" />)}
        </div>
      ) : (
        <div className="space-y-12">
          {categories.map(category => (
            <div key={category} className="space-y-4">
              <h2 className="text-xl font-bold border-b border-border pb-2 flex items-center gap-3">
                {category}
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-secondary text-muted-foreground">
                  {menuItems.filter(i => i.category === category).length} Ürün
                </span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {menuItems.filter(item => item.category === category).map(item => (
                  <div 
                    key={item.id} 
                    className={`bg-card border rounded-2xl overflow-hidden shadow-subtle group transition-all duration-300 hover:shadow-lg ${
                      item.available ? "border-border/60 hover:border-primary/30" : "border-border/40 opacity-75 grayscale-[0.2]"
                    }`}
                  >
                    <div className="p-5">
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-bold text-lg text-foreground leading-tight pr-4">{item.name}</h3>
                        <span className="text-lg font-black text-primary flex-shrink-0">{formatCurrency(item.price)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2 min-h-[40px]">{item.description}</p>
                    </div>
                    
                    <div className="bg-secondary/40 border-t border-border/50 px-4 py-3 flex justify-between items-center">
                      <button 
                        onClick={() => handleToggleAvailable(item)}
                        className={`text-xs font-semibold flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors ${
                          item.available ? "text-emerald-600 hover:bg-emerald-500/10" : "text-muted-foreground hover:bg-secondary"
                        }`}
                      >
                        {item.available ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        {item.available ? "Aktif" : "Pasif"}
                      </button>
                      
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => handleEdit(item)}
                          className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                          title="Düzenle"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(item.id)}
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                          title="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Overlay */}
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
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-foreground">Kategori <span className="text-destructive">*</span></label>
                  <input 
                    {...form.register("category")} 
                    placeholder="Örn: Dürümler, İçecekler"
                    className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm"
                  />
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
                disabled={isCreating || isUpdating}
                className="px-8 py-2.5 bg-primary hover:bg-primary-border text-white rounded-xl font-bold shadow-md shadow-primary/20 transition-all disabled:opacity-70 flex items-center gap-2"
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
