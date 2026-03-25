import { useState, useEffect, useCallback, useRef } from "react";
import {
  UtensilsCrossed, Plus, Minus, Trash2, Printer,
  CreditCard, Banknote, CheckCircle, X, ChefHat,
  RefreshCw, ShoppingBag, AlertCircle
} from "lucide-react";
import { formatCurrency, formatCurrencyInt } from "@/lib/format";

const RESTAURANT_ID = 3;
const TABLE_COUNT = 20;
const API = "/api";

type MenuItem = {
  id: number;
  name: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  available: boolean;
  imageUrl?: string | null;
};

type OrderItem = {
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  note?: string;
};

type TableOrder = {
  id: number;
  tableNumber: number;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  note?: string | null;
  createdAt: string;
};

function tableTotal(items: OrderItem[]): number {
  return items.reduce((s, i) => s + i.price * i.quantity, 0);
}

export default function Home() {
  const [activeTables, setActiveTables] = useState<TableOrder[]>([]);
  const [selectedTable, setSelectedTable] = useState<number | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("Tümü");
  const [pendingItems, setPendingItems] = useState<OrderItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPayment, setCheckoutPayment] = useState<"cash" | "card">("cash");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const ticketRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchTables = useCallback(async () => {
    setTablesLoading(true);
    try {
      const r = await fetch(`${API}/salon/tables?restaurantId=${RESTAURANT_ID}`);
      const data = await r.json();
      setActiveTables(Array.isArray(data) ? data : []);
    } catch {
      showToast("Masalar yüklenemedi", "err");
    } finally {
      setTablesLoading(false);
    }
  }, [showToast]);

  const fetchMenu = useCallback(async () => {
    if (menuItems.length > 0) return;
    setMenuLoading(true);
    try {
      const r = await fetch(`${API}/menu-items?restaurantId=${RESTAURANT_ID}`);
      const data = await r.json();
      setMenuItems(Array.isArray(data) ? data.filter((m: MenuItem) => m.available) : []);
    } catch {
      showToast("Menü yüklenemedi", "err");
    } finally {
      setMenuLoading(false);
    }
  }, [menuItems.length, showToast]);

  useEffect(() => {
    fetchTables();
    fetchMenu();
    const interval = setInterval(fetchTables, 15000);
    return () => clearInterval(interval);
  }, [fetchTables, fetchMenu]);

  const currentTableOrder = activeTables.find(t => t.tableNumber === selectedTable);
  const currentItems: OrderItem[] = currentTableOrder?.items ?? [];

  const categories = ["Tümü", ...Array.from(new Set(menuItems.map(m => m.category)))];
  const filteredMenu = selectedCategory === "Tümü"
    ? menuItems
    : menuItems.filter(m => m.category === selectedCategory);

  function addToPending(item: MenuItem) {
    const price = item.discountPrice ?? item.price;
    setPendingItems(prev => {
      const idx = prev.findIndex(i => i.menuItemId === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { menuItemId: item.id, name: item.name, price, quantity: 1 }];
    });
  }

  function changePendingQty(menuItemId: number, delta: number) {
    setPendingItems(prev => {
      const next = prev.map(i =>
        i.menuItemId === menuItemId ? { ...i, quantity: i.quantity + delta } : i
      ).filter(i => i.quantity > 0);
      return next;
    });
  }

  async function updateItemQty(menuItemId: number, quantity: number) {
    if (!selectedTable) return;
    try {
      await fetch(`${API}/salon/tables/${selectedTable}/item`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: RESTAURANT_ID, menuItemId, quantity }),
      });
      await fetchTables();
    } catch {
      showToast("Güncelleme başarısız", "err");
    }
  }

  async function submitOrder() {
    if (!selectedTable || pendingItems.length === 0) return;
    setSubmitting(true);
    try {
      const r = await fetch(`${API}/salon/tables/${selectedTable}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: RESTAURANT_ID,
          items: pendingItems,
          note: noteText || undefined,
        }),
      });
      if (!r.ok) throw new Error();
      setPendingItems([]);
      setNoteText("");
      await fetchTables();
      showToast(`Masa ${selectedTable} siparişi eklendi`);
    } catch {
      showToast("Sipariş gönderilemedi", "err");
    } finally {
      setSubmitting(false);
    }
  }

  function printKitchen() {
    window.print();
  }

  async function handleCheckout() {
    if (!selectedTable) return;
    setCheckoutLoading(true);
    try {
      const r = await fetch(`${API}/salon/tables/${selectedTable}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: RESTAURANT_ID, paymentMethod: checkoutPayment }),
      });
      if (!r.ok) throw new Error();
      setCheckoutOpen(false);
      setSelectedTable(null);
      setPendingItems([]);
      await fetchTables();
      showToast(`Masa ${selectedTable} kapatıldı`);
    } catch {
      showToast("Hesap alınamadı", "err");
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function handleClearTable() {
    if (!selectedTable) return;
    try {
      await fetch(`${API}/salon/tables/${selectedTable}?restaurantId=${RESTAURANT_ID}`, { method: "DELETE" });
      setSelectedTable(null);
      setPendingItems([]);
      setClearConfirm(false);
      await fetchTables();
      showToast(`Masa ${selectedTable} iptal edildi`);
    } catch {
      showToast("Masa iptal edilemedi", "err");
    }
  }

  const allOrderItems = [
    ...currentItems,
    ...pendingItems.filter(p => !currentItems.find(c => c.menuItemId === p.menuItemId)),
    ...pendingItems
      .filter(p => currentItems.find(c => c.menuItemId === p.menuItemId))
      .map(p => {
        const cur = currentItems.find(c => c.menuItemId === p.menuItemId)!;
        return { ...cur, quantity: cur.quantity + p.quantity, _pending: true };
      }),
  ].filter(Boolean);

  const pendingTotal = pendingItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const tableTotal_ = tableTotal(currentItems);
  const grandTotal = tableTotal_ + pendingTotal;

  const now = new Date();
  const nowStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("tr-TR");

  return (
    <div className="flex h-screen overflow-hidden bg-background font-sans">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded-lg text-white text-sm font-medium shadow-lg transition-all ${toast.type === "ok" ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      {/* Gizli Mutfak Fişi */}
      <div id="kitchen-ticket" ref={ticketRef} style={{ display: "none" }} className="p-4 text-sm font-mono">
        <div className="text-center font-bold text-lg mb-1">MUTFAK FİŞİ</div>
        <div className="text-center mb-1">Masa {selectedTable}</div>
        <div className="text-center text-xs mb-2">{dateStr} {nowStr}</div>
        <div className="border-t border-dashed border-black pt-2">
          {pendingItems.length > 0 ? pendingItems.map(it => (
            <div key={it.menuItemId} className="flex justify-between">
              <span>{it.quantity}x {it.name}</span>
            </div>
          )) : currentItems.map(it => (
            <div key={it.menuItemId} className="flex justify-between">
              <span>{it.quantity}x {it.name}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-dashed border-black mt-2 pt-1 text-center text-xs">ÇD Döner</div>
      </div>

      {/* Sol Panel - Masalar */}
      <div className="w-56 flex-shrink-0 flex flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border overflow-hidden">
        {/* Header */}
        <div className="px-4 py-4 border-b border-sidebar-border">
          <div className="flex items-center gap-2 mb-1">
            <UtensilsCrossed className="w-5 h-5 text-primary" />
            <span className="font-display font-bold text-lg">ÇD-GO</span>
          </div>
          <p className="text-xs text-sidebar-foreground/60">Garson Paneli</p>
        </div>

        {/* Masa grid */}
        <div className="flex-1 overflow-y-auto p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-sidebar-foreground/50 uppercase tracking-wider">Masalar</span>
            <button
              onClick={fetchTables}
              className="p-1 rounded hover:bg-sidebar-accent transition-colors"
            >
              <RefreshCw className={`w-3 h-3 text-sidebar-foreground/50 ${tablesLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: TABLE_COUNT }, (_, i) => i + 1).map(num => {
              const isActive = activeTables.some(t => t.tableNumber === num);
              const isSelected = selectedTable === num;
              const order = activeTables.find(t => t.tableNumber === num);
              return (
                <button
                  key={num}
                  onClick={() => {
                    setSelectedTable(num);
                    setPendingItems([]);
                  }}
                  className={`
                    relative rounded-lg p-2 text-center transition-all text-sm font-semibold
                    ${isSelected
                      ? "bg-primary text-white shadow-lg scale-105"
                      : isActive
                        ? "bg-orange-500/20 text-orange-300 border border-orange-500/40 hover:bg-orange-500/30"
                        : "bg-sidebar-accent text-sidebar-foreground/70 hover:bg-sidebar-accent/80"}
                  `}
                >
                  <div>{num}</div>
                  {isActive && (
                    <div className="text-[8px] font-normal opacity-80 leading-tight mt-0.5 truncate">
                      {formatCurrencyInt(order?.totalPrice ?? 0)}
                    </div>
                  )}
                  {isActive && !isSelected && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 bg-orange-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="px-3 py-2 border-t border-sidebar-border text-[10px] text-sidebar-foreground/40 space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-orange-400 flex-shrink-0" />
            <span>Dolu masa</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded bg-sidebar-accent flex-shrink-0" />
            <span>Boş masa</span>
          </div>
          <div className="mt-1 font-medium text-sidebar-foreground/50">
            {activeTables.length}/{TABLE_COUNT} masa dolu
          </div>
        </div>
      </div>

      {/* Sağ Panel */}
      {selectedTable === null ? (
        <div className="flex-1 flex flex-col items-center justify-center bg-background text-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <UtensilsCrossed className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">Masa Seçin</h2>
            <p className="text-muted-foreground text-sm mt-1">Soldaki listeden bir masa seçin.</p>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex overflow-hidden">

          {/* Menü Paneli */}
          <div className="flex-1 flex flex-col overflow-hidden border-r border-border bg-background">
            {/* Masa başlık */}
            <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-card">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="text-primary font-bold text-sm">{selectedTable}</span>
                </div>
                <div>
                  <h2 className="font-bold text-base">Masa {selectedTable}</h2>
                  <p className="text-xs text-muted-foreground">
                    {currentTableOrder ? `Aktif · ${formatCurrencyInt(tableTotal_)}` : "Boş"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {currentTableOrder && (
                  <>
                    <button
                      onClick={printKitchen}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-border hover:bg-secondary transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Yazdır
                    </button>
                    <button
                      onClick={() => setClearConfirm(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      İptal
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Kategori filtreleri */}
            <div className="px-4 py-2 border-b border-border bg-card flex gap-2 overflow-x-auto flex-shrink-0">
              {menuLoading ? (
                <div className="text-xs text-muted-foreground animate-pulse">Menü yükleniyor...</div>
              ) : (
                categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${selectedCategory === cat
                      ? "bg-primary text-white"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/70"}`}
                  >
                    {cat}
                  </button>
                ))
              )}
            </div>

            {/* Menü ürünleri */}
            <div className="flex-1 overflow-y-auto p-3">
              {menuLoading ? (
                <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Yükleniyor...
                </div>
              ) : filteredMenu.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                  <AlertCircle className="w-6 h-6" />
                  <p className="text-sm">Bu kategoride ürün yok</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-2">
                  {filteredMenu.map(item => {
                    const price = item.discountPrice ?? item.price;
                    const pendingQty = pendingItems.find(p => p.menuItemId === item.id)?.quantity ?? 0;
                    return (
                      <button
                        key={item.id}
                        onClick={() => addToPending(item)}
                        className="relative text-left p-3 rounded-xl border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all group"
                      >
                        {pendingQty > 0 && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-primary text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                            {pendingQty}
                          </span>
                        )}
                        <p className="font-medium text-sm leading-tight text-foreground group-hover:text-primary transition-colors">{item.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.category}</p>
                        <p className="text-sm font-bold text-primary mt-1">{formatCurrencyInt(price)}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sipariş Özeti Paneli */}
          <div className="w-72 xl:w-80 flex flex-col bg-card border-l border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-primary" />
              <h3 className="font-bold text-sm">Sipariş</h3>
            </div>

            {/* Mevcut sipariş */}
            <div className="flex-1 overflow-y-auto">
              {currentItems.length > 0 && (
                <div className="p-3">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2 font-medium">Masadaki Sipariş</p>
                  <div className="space-y-1.5">
                    {currentItems.map(it => (
                      <div key={it.menuItemId} className="flex items-center gap-2 rounded-lg bg-secondary/50 px-2.5 py-1.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{it.name}</p>
                          <p className="text-[10px] text-muted-foreground">{formatCurrencyInt(it.price)} × {it.quantity}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateItemQty(it.menuItemId, it.quantity - 1)}
                            className="w-5 h-5 rounded-full bg-border hover:bg-destructive/20 text-destructive flex items-center justify-center transition-colors"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold">{it.quantity}</span>
                          <button
                            onClick={() => updateItemQty(it.menuItemId, it.quantity + 1)}
                            className="w-5 h-5 rounded-full bg-border hover:bg-primary/20 text-primary flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bekleyen (henüz gönderilmemiş) */}
              {pendingItems.length > 0 && (
                <div className="p-3">
                  <p className="text-[10px] text-orange-500 uppercase tracking-wider mb-2 font-medium">Eklenecek</p>
                  <div className="space-y-1.5">
                    {pendingItems.map(it => (
                      <div key={it.menuItemId} className="flex items-center gap-2 rounded-lg bg-orange-500/10 border border-orange-500/20 px-2.5 py-1.5">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium truncate">{it.name}</p>
                          <p className="text-[10px] text-muted-foreground">{formatCurrencyInt(it.price)} × {it.quantity}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => changePendingQty(it.menuItemId, -1)}
                            className="w-5 h-5 rounded-full bg-orange-500/20 hover:bg-orange-500/40 text-orange-600 flex items-center justify-center transition-colors"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-bold">{it.quantity}</span>
                          <button
                            onClick={() => changePendingQty(it.menuItemId, 1)}
                            className="w-5 h-5 rounded-full bg-orange-500/20 hover:bg-orange-500/40 text-orange-600 flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {currentItems.length === 0 && pendingItems.length === 0 && (
                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                  <ShoppingBag className="w-6 h-6 opacity-30" />
                  <p className="text-xs">Menüden ürün ekleyin</p>
                </div>
              )}
            </div>

            {/* Notlar */}
            {noteOpen && (
              <div className="px-3 pb-2">
                <textarea
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                  placeholder="Sipariş notu..."
                  rows={2}
                  className="w-full text-xs border border-border rounded-lg px-2 py-1.5 resize-none focus:outline-none focus:ring-1 focus:ring-primary bg-background"
                />
              </div>
            )}

            {/* Alt - toplam ve butonlar */}
            <div className="border-t border-border p-3 space-y-2">
              {grandTotal > 0 && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Toplam</span>
                  <span className="font-bold text-base text-primary">{formatCurrency(grandTotal)}</span>
                </div>
              )}

              {pendingItems.length > 0 && (
                <>
                  <button
                    onClick={() => setNoteOpen(v => !v)}
                    className="w-full py-1.5 rounded-lg text-xs text-muted-foreground hover:bg-secondary border border-border transition-colors"
                  >
                    {noteOpen ? "Notu Kapat" : "+ Not Ekle"}
                  </button>
                  <button
                    onClick={submitOrder}
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors"
                  >
                    <ChefHat className="w-4 h-4" />
                    {submitting ? "Gönderiliyor..." : "Mutfağa Gönder"}
                  </button>
                </>
              )}

              {currentTableOrder && pendingItems.length === 0 && (
                <button
                  onClick={() => setCheckoutOpen(true)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-green-600 text-white text-sm font-bold hover:bg-green-700 transition-colors"
                >
                  <CheckCircle className="w-4 h-4" />
                  Hesap Al
                </button>
              )}

              {currentTableOrder && pendingItems.length > 0 && (
                <p className="text-center text-[10px] text-muted-foreground">
                  Önce siparişi gönderin, sonra hesap alın
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hesap Alma Modalı */}
      {checkoutOpen && selectedTable && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="bg-card rounded-2xl shadow-xl p-6 w-80 border border-border">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">Hesap Al — Masa {selectedTable}</h3>
              <button onClick={() => setCheckoutOpen(false)} className="p-1 hover:bg-secondary rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between mb-4 py-3 border-y border-border">
              <span className="text-muted-foreground">Toplam Tutar</span>
              <span className="font-bold text-xl text-primary">{formatCurrency(tableTotal_)}</span>
            </div>
            <p className="text-sm text-muted-foreground mb-3 font-medium">Ödeme Yöntemi</p>
            <div className="grid grid-cols-2 gap-2 mb-5">
              <button
                onClick={() => setCheckoutPayment("cash")}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 transition-colors font-medium text-sm ${checkoutPayment === "cash" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-border/80"}`}
              >
                <Banknote className="w-5 h-5" />
                Nakit
              </button>
              <button
                onClick={() => setCheckoutPayment("card")}
                className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 transition-colors font-medium text-sm ${checkoutPayment === "card" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-border/80"}`}
              >
                <CreditCard className="w-5 h-5" />
                Kart
              </button>
            </div>
            <button
              onClick={handleCheckout}
              disabled={checkoutLoading}
              className="w-full py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700 disabled:opacity-60 transition-colors"
            >
              {checkoutLoading ? "İşleniyor..." : "Masayı Kapat"}
            </button>
          </div>
        </div>
      )}

      {/* İptal Onayı */}
      {clearConfirm && selectedTable && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50">
          <div className="bg-card rounded-2xl shadow-xl p-6 w-72 border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold">Masa {selectedTable} İptal</h3>
                <p className="text-xs text-muted-foreground">Tüm sipariş silinecek!</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setClearConfirm(false)} className="flex-1 py-2 rounded-xl border border-border text-sm font-medium hover:bg-secondary transition-colors">
                Vazgeç
              </button>
              <button onClick={handleClearTable} className="flex-1 py-2 rounded-xl bg-destructive text-white text-sm font-bold hover:bg-destructive/90 transition-colors">
                İptal Et
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
