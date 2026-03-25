import { useState, useEffect, useCallback } from "react";
import {
  UtensilsCrossed, RefreshCw, X, Banknote, CreditCard,
  CheckCircle, ChefHat, FileText, Trash2
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const RESTAURANT_ID = 3;
const TABLE_COUNT = 20;
const API = "/api";

export const CLOSED_ORDERS_KEY = "cd_salon_closed_orders";

export type TableItem = { id: number; name: string; qty: number; price: number };
export type ClosedSalonOrder = {
  id: string;
  tableNum: number;
  items: TableItem[];
  total: number;
  paymentMethod: "cash" | "card";
  closedAt: string;
};

export function loadClosedSalonOrders(): ClosedSalonOrder[] {
  try {
    const raw = localStorage.getItem(CLOSED_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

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
  createdAt: string;
};

function formatCurrencyInt(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(n);
}

export default function Salon() {
  const [activeTables, setActiveTables] = useState<TableOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTable, setSelectedTable] = useState<TableOrder | null>(null);
  const [checkoutPayment, setCheckoutPayment] = useState<"cash" | "card">("cash");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const { toast } = useToast();

  const fetchTables = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${API}/salon/tables?restaurantId=${RESTAURANT_ID}`);
      const data = await r.json();
      const tables = Array.isArray(data) ? data : [];
      setActiveTables(tables);
      // Seçili masanın verisini güncelle
      if (selectedTable) {
        const updated = tables.find((t: TableOrder) => t.tableNumber === selectedTable.tableNumber);
        setSelectedTable(updated ?? null);
      }
    } catch {
      if (!silent) toast({ title: "Hata", description: "Masalar yüklenemedi", variant: "destructive" });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selectedTable, toast]);

  useEffect(() => {
    fetchTables();
    const interval = setInterval(() => fetchTables(true), 8000);
    return () => clearInterval(interval);
  }, [fetchTables]);

  async function handleCheckout() {
    if (!selectedTable) return;
    setCheckoutLoading(true);
    try {
      const r = await fetch(`${API}/salon/tables/${selectedTable.tableNumber}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: RESTAURANT_ID, paymentMethod: checkoutPayment }),
      });
      if (!r.ok) throw new Error();
      toast({ title: `Masa ${selectedTable.tableNumber} kapatıldı`, description: `${formatCurrency(selectedTable.totalPrice)} · ${checkoutPayment === "cash" ? "Nakit" : "Kart"}` });
      setSelectedTable(null);
      await fetchTables(true);
    } catch {
      toast({ title: "Hata", description: "Hesap alınamadı", variant: "destructive" });
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function handleClearTable() {
    if (!selectedTable) return;
    try {
      await fetch(`${API}/salon/tables/${selectedTable.tableNumber}?restaurantId=${RESTAURANT_ID}`, { method: "DELETE" });
      toast({ title: `Masa ${selectedTable.tableNumber} iptal edildi` });
      setSelectedTable(null);
      setClearConfirm(false);
      await fetchTables(true);
    } catch {
      toast({ title: "Hata", description: "Masa iptal edilemedi", variant: "destructive" });
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">

      {/* Sol: Masa grid */}
      <div className="flex flex-col w-72 flex-shrink-0 border-r border-border overflow-hidden">
        {/* Başlık */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="w-5 h-5 text-primary" />
            <h1 className="font-bold text-base">Salon Masaları</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              <span className="font-semibold text-green-600">{activeTables.length}</span>/{TABLE_COUNT} dolu
            </span>
            <button
              onClick={() => fetchTables()}
              className="p-1.5 rounded-lg hover:bg-secondary transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: TABLE_COUNT }, (_, i) => i + 1).map(num => {
              const order = activeTables.find(t => t.tableNumber === num);
              const isActive = !!order;
              const isSelected = selectedTable?.tableNumber === num;

              return (
                <button
                  key={num}
                  onClick={() => {
                    if (isActive) setSelectedTable(order!);
                    else setSelectedTable(null);
                  }}
                  className={`
                    relative flex flex-col items-center justify-center rounded-xl p-2 aspect-square text-center
                    transition-all font-semibold hover:scale-105 active:scale-95 shadow-sm text-sm
                    ${isSelected
                      ? "ring-2 ring-primary scale-105 shadow-lg"
                      : ""}
                    ${isActive
                      ? "bg-green-500 text-white shadow-green-100 dark:shadow-green-900/30"
                      : "bg-card border border-border text-foreground hover:border-primary/30"}
                  `}
                >
                  <span className="font-display font-bold leading-none">{num}</span>
                  {isActive && (
                    <span className="text-[9px] font-normal opacity-90 mt-0.5 leading-tight">
                      {formatCurrencyInt(order?.totalPrice ?? 0)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Renk açıklama */}
          <div className="mt-4 flex items-center gap-4 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <span>Dolu</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-card border border-border" />
              <span>Boş</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sağ: Masa detayı */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedTable === null ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 text-muted-foreground">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center">
              <UtensilsCrossed className="w-8 h-8 opacity-30" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Masa Seçin</p>
              <p className="text-sm mt-1">Soldaki listeden dolu bir masaya tıklayın.</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Masa başlık */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-card">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                  <span className="text-green-600 font-display font-bold">{selectedTable.tableNumber}</span>
                </div>
                <div>
                  <h2 className="font-bold text-base">Masa {selectedTable.tableNumber}</h2>
                  <p className="text-xs text-muted-foreground">
                    Toplam: <span className="font-semibold text-primary">{formatCurrency(selectedTable.totalPrice)}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setClearConfirm(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  İptal
                </button>
                <button
                  onClick={() => setSelectedTable(null)}
                  className="p-1.5 rounded-lg hover:bg-secondary transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
            </div>

            {/* Sipariş kalemleri */}
            <div className="flex-1 overflow-y-auto p-6">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <ChefHat className="w-3.5 h-3.5" />
                Sipariş İçeriği
              </p>
              <div className="space-y-2">
                {selectedTable.items.map((item, i) => (
                  <div key={i} className="rounded-xl border border-border bg-card px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center flex-shrink-0">
                          {item.quantity}
                        </span>
                        <span className="font-medium text-sm">{item.name}</span>
                      </div>
                      <span className="font-bold text-sm text-primary">
                        {formatCurrencyInt(item.price * item.quantity)}
                      </span>
                    </div>
                    {item.note && (
                      <p className="mt-1.5 text-xs text-amber-600 flex items-center gap-1 pl-8">
                        <FileText className="w-3 h-3 flex-shrink-0" />
                        {item.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Toplam */}
              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                <span className="text-sm text-muted-foreground font-medium">Toplam Tutar</span>
                <span className="text-xl font-display font-bold text-primary">{formatCurrency(selectedTable.totalPrice)}</span>
              </div>
            </div>

            {/* Hesap Al */}
            <div className="px-6 py-4 border-t border-border bg-card space-y-3">
              <p className="text-sm font-semibold">Ödeme Yöntemi</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setCheckoutPayment("cash")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-colors text-sm font-semibold ${checkoutPayment === "cash" ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400" : "border-border hover:border-border/70"}`}
                >
                  <Banknote className="w-4 h-4" />
                  Nakit
                </button>
                <button
                  onClick={() => setCheckoutPayment("card")}
                  className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 transition-colors text-sm font-semibold ${checkoutPayment === "card" ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400" : "border-border hover:border-border/70"}`}
                >
                  <CreditCard className="w-4 h-4" />
                  Kart
                </button>
              </div>
              <button
                onClick={handleCheckout}
                disabled={checkoutLoading}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-green-600 text-white font-bold text-sm hover:bg-green-700 disabled:opacity-60 transition-colors"
              >
                <CheckCircle className="w-4 h-4" />
                {checkoutLoading ? "İşleniyor..." : `Hesap Al · ${formatCurrency(selectedTable.totalPrice)}`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* İptal Onayı */}
      {clearConfirm && selectedTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-card rounded-2xl shadow-xl p-6 w-72 border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center flex-shrink-0">
                <Trash2 className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold">Masa {selectedTable.tableNumber} İptal</h3>
                <p className="text-xs text-muted-foreground">Tüm sipariş silinecek!</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setClearConfirm(false)}
                className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium hover:bg-secondary transition-colors"
              >
                Vazgeç
              </button>
              <button
                onClick={handleClearTable}
                className="flex-1 py-2.5 rounded-xl bg-destructive text-white text-sm font-bold hover:bg-destructive/90 transition-colors"
              >
                İptal Et
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
