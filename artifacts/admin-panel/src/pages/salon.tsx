import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UtensilsCrossed, Plus, Minus, X, Printer, Trash2,
  ShoppingBag, Loader2, AlertCircle, Banknote, CreditCard, CheckCircle, ChefHat, FileText, Pencil,
  History, CalendarDays, LayoutGrid, Search, Bell, BellRing
} from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { loadPrinterSettings, ZoneId, ZONE_LABELS, loadZoneConfig, saveZoneConfig, MasaZoneConfig, ZONE_CONFIG_KEY } from "./settings";
import { useRestaurant } from "@/context/RestaurantContext";

const MASA_DUZEN_STORAGE_KEY = "cd_masa_duzen_enabled";

type DbHistoryOrder = {
  id: number;
  tableNumber: number | null;
  waiterName: string | null;
  items: { menuItemId: number; name: string; price: number; quantity: number }[];
  totalPrice: string;
  paymentMethod: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

type ApiOrderItem = { menuItemId: number; name: string; price: number; quantity: number; note?: string };
type ApiTable = { id: number; tableNumber: number; salonZone?: string | null; items: ApiOrderItem[]; totalPrice: number; status: string; waiterName?: string | null };

function useApiTables(restaurantId: number) {
  const [apiTables, setApiTables] = useState<ApiTable[]>([]);
  const fetch_ = useCallback(async () => {
    try {
      const r = await fetch(`/api/salon/tables?restaurantId=${restaurantId}`);
      const data = await r.json();
      setApiTables(Array.isArray(data) ? data : []);
    } catch {}
  }, [restaurantId]);
  useEffect(() => {
    fetch_();
    const id = setInterval(fetch_, 8000);
    return () => clearInterval(id);
  }, [fetch_]);
  return { apiTables, refetchApiTables: fetch_ };
}

const STORAGE_KEY = "cd_salon_tables";
export const CLOSED_ORDERS_KEY = "cd_salon_closed_orders";
export const ZONE_IDS: ZoneId[] = ["salon", "ustKat", "bahce"];
const ZONE_STORAGE_KEYS: Record<ZoneId, string> = {
  salon:  STORAGE_KEY,
  ustKat: "cd_ustkat_tables",
  bahce:  "cd_bahce_tables",
};
function loadTablesForZone(zone: ZoneId): TablesState {
  try {
    const raw = localStorage.getItem(ZONE_STORAGE_KEYS[zone]);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}
function saveTablesForZone(zone: ZoneId, state: TablesState) {
  localStorage.setItem(ZONE_STORAGE_KEYS[zone], JSON.stringify(state));
}

export const ITEM_OPTIONS_KEY = "cd_item_options";
export const DEFAULT_ITEM_OPTIONS = [
  "Az Acılı", "Acısız", "Çok Acılı",
  "Az Tuzlu", "Tuzsuz",
  "Soğansız", "Sarımsaklı",
  "Ekstra Sos", "Sossuz",
  "Yarım Porsiyon", "Ekmeksiz",
];
export function loadItemOptions(): string[] {
  try {
    const raw = localStorage.getItem(ITEM_OPTIONS_KEY);
    if (!raw) return DEFAULT_ITEM_OPTIONS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ITEM_OPTIONS;
  } catch { return DEFAULT_ITEM_OPTIONS; }
}
export function saveItemOptions(opts: string[]): void {
  localStorage.setItem(ITEM_OPTIONS_KEY, JSON.stringify(opts));
}

export type TableItem = { id: number; name: string; qty: number; price: number; options?: string[] };
type TableData = { items: TableItem[] };
type TablesState = Record<number, TableData>;

export type ClosedSalonOrder = {
  id: string;
  tableNum: number;
  items: TableItem[];
  total: number;
  paymentMethod: "cash" | "card";
  closedAt: string;
};

function loadTables(): TablesState { return loadTablesForZone("salon"); }

export function loadClosedSalonOrders(): ClosedSalonOrder[] {
  try {
    const raw = localStorage.getItem(CLOSED_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveClosedSalonOrders(orders: ClosedSalonOrder[]) {
  localStorage.setItem(CLOSED_ORDERS_KEY, JSON.stringify(orders));
}

function tableTotal(data: TableData): number {
  return data.items.reduce((s, i) => s + i.price * i.qty, 0);
}

function tableItemCount(data: TableData): number {
  return data.items.reduce((s, i) => s + i.qty, 0);
}

export default function Salon() {
  const { restaurantId } = useRestaurant();
  const [activeZone, setActiveZone] = useState<ZoneId>("salon");
  const [zoneConfig, setZoneConfig] = useState<MasaZoneConfig>(loadZoneConfig);

  useEffect(() => {
    const handler = () => setZoneConfig(loadZoneConfig());
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const enabledZones = ZONE_IDS.filter(z => zoneConfig[z].enabled);
  const tableCount = zoneConfig[activeZone].count;

  const [tables, setTables] = useState<TablesState>(() => loadTables());
  const [activeTable, setActiveTable] = useState<number | null>(null);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [salonMenuSearch, setSalonMenuSearch] = useState("");
  const [salonActiveCategory, setSalonActiveCategory] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState<number | null>(null);
  const [checkoutTable, setCheckoutTable] = useState<number | null>(null);
  const [checkoutPayment, setCheckoutPayment] = useState<"cash" | "card">("cash");
  const [salonSplitCount, setSalonSplitCount] = useState<number | null>(null);
  const [garsonTable, setGarsonTable] = useState<ApiTable | null>(null);
  const [garsonCheckoutPayment, setGarsonCheckoutPayment] = useState<"cash" | "card">("cash");
  const [garsonCheckoutLoading, setGarsonCheckoutLoading] = useState(false);
  const [garsonEditTable, setGarsonEditTable] = useState<ApiTable | null>(null);
  const [garsonEditPayment, setGarsonEditPayment] = useState<"cash" | "card">("cash");
  const [garsonEditCheckoutLoading, setGarsonEditCheckoutLoading] = useState(false);
  const [garsonEditUpdating, setGarsonEditUpdating] = useState(false);
  const { apiTables, refetchApiTables } = useApiTables(restaurantId);
  const { toast } = useToast();

  // ─── Garson Çağır ─────────────────────────────────────────────────────────
  const [garsonCagirOpen, setGarsonCagirOpen] = useState(false);
  const [garsonCagirTable, setGarsonCagirTable] = useState<number | null>(null);
  const [garsonCagirLoading, setGarsonCagirLoading] = useState(false);

  const garsonCagir = async () => {
    if (garsonCagirTable === null) return;
    setGarsonCagirLoading(true);
    try {
      const message = `Masa ${garsonCagirTable} siparişi hazır! Lütfen teslim edin.`;
      const r = await fetch("/api/garson-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, tableNumber: garsonCagirTable, message }),
      });
      if (!r.ok) throw new Error();
      toast({ title: "Bildirim gönderildi", description: `Masa ${garsonCagirTable} için tüm garsonlara bildirim gönderildi.` });
      setGarsonCagirOpen(false);
      setGarsonCagirTable(null);
    } catch {
      toast({ title: "Hata", description: "Bildirim gönderilemedi", variant: "destructive" });
    } finally {
      setGarsonCagirLoading(false);
    }
  };

  // Tüm dolu masalar (local + API, salon zone için birleşik)
  const allOccupiedTables = useMemo(() => {
    const result: { tableNum: number; source: "local" | "api"; label: string }[] = [];
    // Local tables (all zones)
    for (const zoneId of ZONE_IDS) {
      const zTables = zoneId === activeZone ? tables : loadTablesForZone(zoneId);
      Object.keys(zTables).forEach(numStr => {
        const num = Number(numStr);
        const data = zTables[num];
        if (data && data.items.length > 0) {
          const label = ZONE_LABELS[zoneId] !== "Salon" ? `${ZONE_LABELS[zoneId]} - Masa ${num}` : `Masa ${num}`;
          if (!result.find(r => r.tableNum === num && r.source === "local")) {
            result.push({ tableNum: num, source: "local", label });
          }
        }
      });
    }
    // API tables (garson açtığı) — only if not already in local
    apiTables.forEach(t => {
      const alreadyLocal = result.find(r => r.tableNum === t.tableNumber && r.source === "local");
      if (!alreadyLocal) {
        result.push({ tableNum: t.tableNumber, source: "api", label: `Masa ${t.tableNumber}${t.waiterName ? ` (${t.waiterName})` : ""}` });
      }
    });
    return result.sort((a, b) => a.tableNum - b.tableNum);
  }, [tables, apiTables, activeZone]);

  // ─── Ürün Opsiyonları ────────────────────────────────────────────────────
  const [optionItemId, setOptionItemId] = useState<number | null>(null);
  const [currentItemOptions, setCurrentItemOptions] = useState<string[]>(() => loadItemOptions());

  const [inlineNewOption, setInlineNewOption] = useState("");

  const openOptionPanel = (itemId: number) => {
    setCurrentItemOptions(loadItemOptions());
    setInlineNewOption("");
    setOptionItemId(optionItemId === itemId ? null : itemId);
  };

  const addInlineOption = () => {
    const trimmed = inlineNewOption.trim();
    if (!trimmed) return;
    const updated = loadItemOptions();
    const next = updated.includes(trimmed) ? updated : [...updated, trimmed];
    saveItemOptions(next);
    setCurrentItemOptions(next);
    setInlineNewOption("");
  };

  const deleteInlineOption = (opt: string) => {
    const updated = loadItemOptions();
    const next = updated.filter(o => o !== opt);
    const final = next.length > 0 ? next : updated;
    saveItemOptions(final);
    setCurrentItemOptions(final);
  };

  const toggleItemOption = (tableNum: number, itemId: number, option: string) => {
    setTables(prev => {
      const data = prev[tableNum];
      if (!data) return prev;
      const newItems = data.items.map(i => {
        if (i.id !== itemId) return i;
        const current = i.options ?? [];
        const next = current.includes(option)
          ? current.filter(o => o !== option)
          : [...current, option];
        return { ...i, options: next.length > 0 ? next : undefined };
      });
      const newState = { ...prev, [tableNum]: { items: newItems } };
      saveTablesForZone(activeZone, newState);
      syncLocalToApi(tableNum, newItems);
      return newState;
    });
  };

  // ─── Geçmiş & Masa Düzeni ─────────────────────────────────────────────────
  const [activeView, setActiveView] = useState<"tables" | "history">("tables");
  const [historyDate, setHistoryDate] = useState<string>(() => {
    const now = new Date();
    const ist = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  });
  const [dbHistory, setDbHistory] = useState<DbHistoryOrder[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [localHistoryVersion, setLocalHistoryVersion] = useState(0);
  const [masaDuzenEnabled, setMasaDuzenEnabled] = useState(() => localStorage.getItem(MASA_DUZEN_STORAGE_KEY) === "1");

  const localHistory = useMemo(() => {
    const all = loadClosedSalonOrders();
    return all.filter(o => {
      const d = new Date(o.closedAt);
      const ist = new Date(d.getTime() + 3 * 60 * 60 * 1000);
      return ist.toISOString().slice(0, 10) === historyDate;
    });
  }, [historyDate, localHistoryVersion]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/salon/history?restaurantId=${restaurantId}&date=${historyDate}`);
      const data = await res.json();
      setDbHistory(Array.isArray(data) ? data : []);
    } catch {} finally {
      setHistoryLoading(false);
    }
  }, [restaurantId, historyDate]);

  useEffect(() => {
    if (activeView === "history") {
      setMasaDuzenEnabled(localStorage.getItem(MASA_DUZEN_STORAGE_KEY) === "1");
      fetchHistory();
    }
  }, [activeView, fetchHistory]);

  const deleteLocalHistoryOrder = (id: string) => {
    const all = loadClosedSalonOrders();
    saveClosedSalonOrders(all.filter(o => o.id !== id));
    setLocalHistoryVersion(v => v + 1);
    toast({ title: "Kayıt silindi" });
  };

  const deleteDbHistoryOrder = async (id: number) => {
    try {
      const res = await fetch(`/api/salon/history/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast({ title: "Kayıt silindi" });
      fetchHistory();
    } catch {
      toast({ title: "Hata", description: "Silinemedi", variant: "destructive" });
    }
  };

  const removeDbHistoryItem = async (orderId: number, itemIndex: number) => {
    try {
      const res = await fetch(`/api/salon/history/${orderId}/items`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeItemIndex: itemIndex }),
      });
      if (!res.ok) throw new Error();
      toast({ title: "Ürün silindi", description: "Toplam güncellendi" });
      fetchHistory();
    } catch {
      toast({ title: "Hata", description: "Ürün silinemedi", variant: "destructive" });
    }
  };

  const removeLocalHistoryItem = (orderId: string, itemIndex: number) => {
    const all = loadClosedSalonOrders();
    const order = all.find(o => o.id === orderId);
    if (!order) return;
    const updatedItems = order.items.filter((_, idx) => idx !== itemIndex);
    const updatedTotal = updatedItems.reduce((s, i) => s + i.price * i.qty, 0);
    const updatedOrder = { ...order, items: updatedItems, total: updatedTotal };
    saveClosedSalonOrders(all.map(o => o.id === orderId ? updatedOrder : o));
    setLocalHistoryVersion(v => v + 1);
    toast({ title: "Ürün silindi", description: "Toplam güncellendi" });
  };

  // garsonEditTable'ı API'den gelen güncel veriye senkronize et
  useEffect(() => {
    if (!garsonEditTable) return;
    const updated = apiTables.find(t => t.tableNumber === garsonEditTable.tableNumber);
    if (updated) setGarsonEditTable(updated);
    else setGarsonEditTable(null); // Masa kapandıysa modalı kapat
  }, [apiTables]); // eslint-disable-line

  // Zone değişince o zone'un masalarını yükle
  useEffect(() => {
    setTables(loadTablesForZone(activeZone));
    setActiveTable(null);
  }, [activeZone]);

  // Masa kapanınca böl seçimini sıfırla
  useEffect(() => { setSalonSplitCount(null); }, [activeTable]);
  useEffect(() => { setSalonSplitCount(null); }, [garsonTable]);
  useEffect(() => { setSalonSplitCount(null); }, [garsonEditTable]);

  const updateTables = useCallback((next: TablesState) => {
    setTables(next);
    saveTablesForZone(activeZone, next);
  }, [activeZone]);

  // ─── Garson → Admin merge: API'de garson ürün eklediyse local state'e yansıt ──
  const skipMergeRef = useRef(false);
  useEffect(() => {
    if (skipMergeRef.current) return;
    const localKeys = Object.keys(tables).map(Number);
    if (localKeys.length === 0) return;
    let changed = false;
    const newTables = { ...tables };
    for (const tableNum of localKeys) {
      const localData = newTables[tableNum];
      if (!localData || localData.items.length === 0) continue;
      const apiTable = apiTables.find(
        t => t.tableNumber === tableNum && (t.salonZone ?? "salon") === activeZone
      );
      if (!apiTable || !Array.isArray(apiTable.items)) continue;
      // API'de olup local'de olmayan ürünler = garson ekledi
      const newFromApi = apiTable.items.filter(
        (ai: ApiOrderItem) => !localData.items.some(li => li.id === ai.menuItemId)
      );
      if (newFromApi.length > 0) {
        newTables[tableNum] = {
          items: [
            ...localData.items,
            ...newFromApi.map((ai: ApiOrderItem) => ({
              id: ai.menuItemId,
              name: ai.name,
              price: ai.price,
              qty: ai.quantity,
            })),
          ],
        };
        changed = true;
      }
    }
    if (changed) {
      skipMergeRef.current = true;
      updateTables(newTables);
      skipMergeRef.current = false;
    }
  }, [apiTables]); // eslint-disable-line

  // ─── API sync: admin lokal masaları garson paneline yansıt ────────────────
  const syncTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  const syncLocalToApi = useCallback((tableNum: number, items: TableItem[], zone?: ZoneId) => {
    const syncZone = zone ?? activeZone;
    const key = `${syncZone}-${tableNum}`;
    if (syncTimers.current[key as any]) clearTimeout(syncTimers.current[key as any]);
    (syncTimers.current as any)[key] = setTimeout(async () => {
      if (items.length === 0) {
        // ürün kalmadıysa masayı API'den de sil
        await fetch(`/api/salon/tables/${tableNum}?restaurantId=${restaurantId}&zone=${syncZone}`, { method: "DELETE" }).catch(() => {});
      } else {
        const apiItems = items.map(it => ({
          menuItemId: it.id,
          name: it.name,
          quantity: it.qty,
          price: it.price,
          ...(it.options?.length ? { options: it.options } : {}),
        }));
        await fetch(`/api/salon/tables/${tableNum}/order`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurantId, items: apiItems, salonZone: syncZone, mode: "replace" }),
        }).catch(() => {});
      }
      refetchApiTables();
    }, 600);
  }, [activeZone, restaurantId, refetchApiTables]);

  const fetchMenu = useCallback(async () => {
    if (menuItems.length > 0) return;
    setMenuLoading(true);
    try {
      const data = await fetch(`/api/menu-items?restaurantId=${restaurantId}`).then(r => r.json());
      setMenuItems(Array.isArray(data) ? data : []);
    } catch {}
    setMenuLoading(false);
  }, [menuItems.length, restaurantId]);

  const garsonCheckout = async (payment: "cash" | "card") => {
    if (!garsonTable) return;
    setGarsonCheckoutLoading(true);
    try {
      const r = await fetch(`/api/salon/tables/${garsonTable.tableNumber}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurantId, paymentMethod: payment }),
      });
      if (!r.ok) throw new Error();
      toast({ title: `Masa ${garsonTable.tableNumber} hesabı alındı`, description: `${formatCurrency(garsonTable.totalPrice)} · ${payment === "cash" ? "Nakit" : "Kredi Kartı"}` });
      setGarsonTable(null);
      refetchApiTables();
    } catch {
      toast({ title: "Hata", description: "Hesap alınamadı", variant: "destructive" });
    } finally {
      setGarsonCheckoutLoading(false);
    }
  };

  const garsonClearTable = async () => {
    if (!garsonTable) return;
    try {
      await fetch(`/api/salon/tables/${garsonTable.tableNumber}?restaurantId=${restaurantId}`, { method: "DELETE" });
      toast({ title: `Masa ${garsonTable.tableNumber} iptal edildi` });
      setGarsonTable(null);
      refetchApiTables();
    } catch {
      toast({ title: "Hata", description: "İptal edilemedi", variant: "destructive" });
    }
  };

  const openGarsonEdit = (apiT: ApiTable) => {
    setGarsonEditTable(apiT);
    setGarsonEditPayment("cash");
    fetchMenu();
  };

  const garsonEditChangeQty = async (menuItemId: number, newQty: number) => {
    if (!garsonEditTable) return;
    setGarsonEditUpdating(true);
    try {
      await fetch(`/api/salon/tables/${garsonEditTable.tableNumber}/item`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurantId, menuItemId, quantity: newQty }),
      });
      await refetchApiTables();
      // Modalı da güncelle
      const updated = apiTables.find(t => t.tableNumber === garsonEditTable.tableNumber);
      if (updated) setGarsonEditTable(updated);
    } catch {
      toast({ title: "Hata", description: "Miktar güncellenemedi", variant: "destructive" });
    } finally {
      setGarsonEditUpdating(false);
    }
  };

  const garsonEditAddItem = async (item: any) => {
    if (!garsonEditTable) return;
    const price = item.discountedPrice ?? item.price;
    setGarsonEditUpdating(true);
    try {
      await fetch(`/api/salon/tables/${garsonEditTable.tableNumber}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurantId, items: [{ menuItemId: item.id, name: item.name, price, quantity: 1 }] }),
      });
      await refetchApiTables();
    } catch {
      toast({ title: "Hata", description: "Ürün eklenemedi", variant: "destructive" });
    } finally {
      setGarsonEditUpdating(false);
    }
  };

  const garsonEditCheckout = async (payment: "cash" | "card") => {
    if (!garsonEditTable) return;
    setGarsonEditCheckoutLoading(true);
    try {
      const r = await fetch(`/api/salon/tables/${garsonEditTable.tableNumber}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurantId, paymentMethod: payment }),
      });
      if (!r.ok) throw new Error();
      toast({ title: `Masa ${garsonEditTable.tableNumber} hesabı alındı`, description: `${formatCurrency(garsonEditTable.totalPrice)} · ${payment === "cash" ? "Nakit" : "Kredi Kartı"}` });
      setGarsonEditTable(null);
      refetchApiTables();
    } catch {
      toast({ title: "Hata", description: "Hesap alınamadı", variant: "destructive" });
    } finally {
      setGarsonEditCheckoutLoading(false);
    }
  };

  const openTable = (num: number) => {
    // Önce lokalde açık mı bak (admin'in kendi açtığı masa)
    const localData = tables[num];
    if (localData && localData.items.length > 0) {
      setActiveTable(num);
      fetchMenu();
      return;
    }
    // Garson API'sinde açık mı bak (zone + tableNumber ile eşleştir)
    const apiT = apiTables.find(t => t.tableNumber === num && (t.salonZone ?? "salon") === activeZone);
    if (apiT) {
      setGarsonCheckoutPayment("cash");
      setGarsonTable(apiT);
      return;
    }
    setActiveTable(num);
    fetchMenu();
  };

  const addItem = (tableNum: number, item: any) => {
    const price = item.discountedPrice ?? item.price;
    const prev = tables[tableNum] ?? { items: [] };
    const existing = prev.items.findIndex(i => i.id === item.id);
    let nextItems: TableItem[];
    if (existing >= 0) {
      nextItems = prev.items.map((it, idx) =>
        idx === existing ? { ...it, qty: it.qty + 1 } : it
      );
    } else {
      nextItems = [...prev.items, { id: item.id, name: item.name, qty: 1, price }];
    }
    updateTables({ ...tables, [tableNum]: { items: nextItems } });
    syncLocalToApi(tableNum, nextItems);
  };

  const changeQty = (tableNum: number, itemId: number, delta: number) => {
    const prev = tables[tableNum] ?? { items: [] };
    const nextItems = prev.items
      .map(it => it.id === itemId ? { ...it, qty: it.qty + delta } : it)
      .filter(it => it.qty > 0);
    const next = { ...tables, [tableNum]: { items: nextItems } };
    if (nextItems.length === 0) {
      const { [tableNum]: _, ...rest } = next;
      updateTables(rest);
    } else {
      updateTables(next);
    }
    syncLocalToApi(tableNum, nextItems);
  };

  const clearTable = (tableNum: number) => {
    const { [tableNum]: _, ...rest } = tables;
    updateTables(rest);
    syncLocalToApi(tableNum, []); // masayı API'den de sil
    setConfirmClear(null);
    if (activeTable === tableNum) setActiveTable(null);
    toast({ title: `Masa ${tableNum} temizlendi` });
  };

  const openCheckout = (tableNum: number) => {
    setCheckoutPayment("cash");
    setCheckoutTable(tableNum);
  };

  const confirmCheckout = async (paymentMethod: "cash" | "card") => {
    const tableNum = checkoutTable;
    if (tableNum === null) return;
    const data = tables[tableNum];
    if (!data || data.items.length === 0) return;
    const total = tableTotal(data);
    const order: ClosedSalonOrder = {
      id: `${Date.now()}-${tableNum}`,
      tableNum,
      items: [...data.items],
      total,
      paymentMethod,
      closedAt: new Date().toISOString(),
    };
    saveClosedSalonOrders([...loadClosedSalonOrders(), order]);
    const { [tableNum]: _, ...rest } = tables;
    updateTables(rest);
    setCheckoutTable(null);
    setActiveTable(null);
    // API'de açık masa varsa onu da kapat (garson panelinden silinsin)
    fetch(`/api/salon/tables/${tableNum}/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantId, paymentMethod, salonZone: activeZone }),
    }).then(() => refetchApiTables()).catch(() => {});
    toast({
      title: `Masa ${tableNum} hesabı alındı`,
      description: `${formatCurrency(total)} · ${paymentMethod === "cash" ? "Nakit" : "Kredi Kartı"}`,
    });
  };

  const printAdisyon = (tableNum: number) => {
    const data = tables[tableNum];
    if (!data || data.items.length === 0) {
      toast({ title: "Boş masa", description: "Yazdırmak için ürün ekleyin.", variant: "destructive" });
      return;
    }
    const ps = loadPrinterSettings();
    const fs = { small: 13, medium: 15, large: 17 }[ps.fontSize] ?? 15;
    const now = new Date();
    const dateStr = now.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const fmt = (n: number) => n.toFixed(2).replace(".", ",") + " TL";
    const num = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
    const total = tableTotal(data);

    const rows = data.items.map(it => `<tr>
      <td style="width:40%">${it.name}${it.options && it.options.length > 0 ? ` / <span style="font-size:${fs}px;font-weight:700;color:#000">${it.options.join(", ")}</span>` : ""}</td>
      <td style="text-align:center;width:10%">${it.qty}</td>
      <td style="text-align:right;width:25%">${num(it.price)}</td>
      <td style="text-align:right;width:25%">${num(it.price * it.qty)}</td>
    </tr>`).join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Adisyon - Masa ${tableNum}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${ps.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word}
  .center{text-align:center}
  .title{font-size:${fs + 8}px;font-weight:900;letter-spacing:2px}
  .subtitle{font-size:${fs}px;font-weight:700;letter-spacing:1px;margin-top:2px}
  .header-addr{font-size:${fs - 1}px;margin-top:2px}
  .header-phone{font-size:${fs}px;font-weight:700;margin-top:3px}
  .divider{border-top:1px dashed #000;margin:6px 0}
  .info{font-size:${fs - 1}px;margin:3px 0}
  .masa{font-size:${fs + 4}px;font-weight:900;margin:4px 0}
  table{width:100%;border-collapse:collapse;margin:4px 0;table-layout:fixed}
  td{padding:3px 0;font-size:${fs}px;vertical-align:top;word-break:break-word}
  thead td{white-space:nowrap;word-break:normal;overflow:hidden}
  .total-row td{font-size:${fs + 2}px;font-weight:900;padding-top:6px}
  @media print{@page{margin:0;size:${ps.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<div class="center">
  <div class="title">${ps.title}</div>
  <div class="subtitle">${ps.subtitle}</div>
  <div class="header-addr">${ps.address1}</div>
  <div class="header-addr">${ps.address2}</div>
  <div class="header-phone">${ps.phone}</div>
</div>
<div class="divider"></div>
<div class="center"><div class="masa">MASA ${tableNum}</div></div>
<div class="info">Tarih: ${dateStr} ${timeStr}</div>
<div class="divider"></div>
<table>
  <thead><tr>
    <td style="width:38%;white-space:nowrap"><b>Ürün</b></td>
    <td style="text-align:center;width:15%;white-space:nowrap"><b>Adet</b></td>
    <td style="text-align:right;width:24%;white-space:nowrap"><b>Fiyat</b></td>
    <td style="text-align:right;width:23%;white-space:nowrap"><b>Toplam</b></td>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="divider"></div>
<table><tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${fmt(total)}</td></tr></table>
<div class="divider"></div>
<div class="center" style="font-size:${fs - 1}px;margin-top:4px">${ps.footer}</div>
</body></html>`;

    const old = document.getElementById("__cd-print-frame");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__cd-print-frame";
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:none;opacity:0;";
    document.body.appendChild(iframe);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    iframe.src = url;
    iframe.onload = () => {
      try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
      URL.revokeObjectURL(url);
      setTimeout(() => iframe.remove(), 3000);
    };
  };

  // Garson masası adisyonu yazdır (API verisiyle)
  const printApiAdisyon = (apiT: ApiTable) => {
    if (apiT.items.length === 0) {
      toast({ title: "Boş masa", description: "Yazdırmak için ürün gerekiyor.", variant: "destructive" });
      return;
    }
    const ps = loadPrinterSettings();
    const fs = { small: 13, medium: 15, large: 17 }[ps.fontSize] ?? 15;
    const now = new Date();
    const dateStr = now.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const fmt = (n: number) => n.toFixed(2).replace(".", ",") + " TL";
    const num = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");

    const rows = apiT.items.map(it => `<tr>
      <td style="width:40%">${it.name}${it.note ? ` / <span style="font-size:${fs}px;font-weight:700;color:#000">${it.note}</span>` : ""}</td>
      <td style="text-align:center;width:10%">${it.quantity}</td>
      <td style="text-align:right;width:25%">${num(it.price)}</td>
      <td style="text-align:right;width:25%">${num(it.price * it.quantity)}</td>
    </tr>`).join("");

    const waiterLine = apiT.waiterName ? `<div class="info">Garson: ${apiT.waiterName}</div>` : "";

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Adisyon - Masa ${apiT.tableNumber}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${ps.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word}
  .center{text-align:center}
  .title{font-size:${fs + 8}px;font-weight:900;letter-spacing:2px}
  .subtitle{font-size:${fs}px;font-weight:700;letter-spacing:1px;margin-top:2px}
  .header-addr{font-size:${fs - 1}px;margin-top:2px}
  .header-phone{font-size:${fs}px;font-weight:700;margin-top:3px}
  .divider{border-top:1px dashed #000;margin:6px 0}
  .info{font-size:${fs - 1}px;margin:3px 0}
  .masa{font-size:${fs + 4}px;font-weight:900;margin:4px 0}
  table{width:100%;border-collapse:collapse;margin:4px 0;table-layout:fixed}
  td{padding:3px 0;font-size:${fs}px;vertical-align:top;word-break:break-word}
  thead td{white-space:nowrap;word-break:normal;overflow:hidden}
  .total-row td{font-size:${fs + 2}px;font-weight:900;padding-top:6px}
  @media print{@page{margin:0;size:${ps.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<div class="center">
  <div class="title">${ps.title}</div>
  ${ps.showDetailsAdminMasa !== false ? `
  <div class="subtitle">${ps.subtitle}</div>
  <div class="header-addr">${ps.address1}</div>
  <div class="header-addr">${ps.address2}</div>
  <div class="header-phone">${ps.phone}</div>
  ` : ""}
</div>
<div class="divider"></div>
<div class="center"><div class="masa">MASA ${apiT.tableNumber}</div></div>
<div class="info">Tarih: ${dateStr} ${timeStr}</div>
${waiterLine}
<div class="divider"></div>
<table>
  <thead><tr>
    <td style="width:38%;white-space:nowrap"><b>Ürün</b></td>
    <td style="text-align:center;width:15%;white-space:nowrap"><b>Adet</b></td>
    <td style="text-align:right;width:24%;white-space:nowrap"><b>Fiyat</b></td>
    <td style="text-align:right;width:23%;white-space:nowrap"><b>Toplam</b></td>
  </tr></thead>
  <tbody>${rows}</tbody>
</table>
<div class="divider"></div>
<table><tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${fmt(apiT.totalPrice)}</td></tr></table>
<div class="divider"></div>
<div class="center" style="font-size:${fs - 1}px;margin-top:4px">${ps.footer}</div>
</body></html>`;

    const old = document.getElementById("__cd-print-frame-api");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__cd-print-frame-api";
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:none;opacity:0;";
    document.body.appendChild(iframe);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    iframe.src = blobUrl;
    iframe.onload = () => {
      try { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); } catch {}
      URL.revokeObjectURL(blobUrl);
      setTimeout(() => iframe.remove(), 3000);
    };
  };

  const activeData = activeTable !== null ? (tables[activeTable] ?? { items: [] }) : null;
  const categories = [...new Set(menuItems.map((m: any) => m.category))];

  return (
    <div className="space-y-6">
      {/* Header + Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Salon</h1>
          <p className="text-muted-foreground mt-1">Masalara tıklayarak sipariş ekleyin ve adisyon çıkarın</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Garson Çağır Butonu */}
          <button
            onClick={() => { setGarsonCagirTable(null); setGarsonCagirOpen(true); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition-all shadow-sm shadow-amber-500/30"
          >
            <BellRing className="w-4 h-4" />
            Garson Çağır
          </button>
          <div className="flex items-center gap-1 bg-secondary/60 rounded-xl p-1">
            <button
              onClick={() => setActiveView("tables")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeView === "tables" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <UtensilsCrossed className="w-4 h-4" />
              Masalar
            </button>
            <button
              onClick={() => setActiveView("history")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeView === "history" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <History className="w-4 h-4" />
              Geçmiş Kayıtlar
            </button>
          </div>
        </div>
      </div>

      {/* ─── Geçmiş Kayıtlar View ─────────────────────────────────────────── */}
      {activeView === "history" && (
        <div className="space-y-4">
          {/* Masa Düzeni Badge */}
          {masaDuzenEnabled && (
            <div className="flex items-center gap-2 px-4 py-2.5 bg-violet-100 dark:bg-violet-900/30 border border-violet-200 dark:border-violet-800/40 rounded-xl">
              <LayoutGrid className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span className="text-sm font-semibold text-violet-700 dark:text-violet-300">Masa Düzeni Modu Aktif — Kayıtları silebilirsiniz</span>
            </div>
          )}

          {/* Date Picker */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5 flex-shrink-0">
              <CalendarDays className="w-4 h-4 text-muted-foreground" />
              <input
                type="date"
                value={historyDate}
                onChange={e => setHistoryDate(e.target.value)}
                className="bg-transparent text-sm font-semibold text-foreground focus:outline-none cursor-pointer"
              />
            </div>
            <button
              onClick={fetchHistory}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary/10 hover:bg-primary/20 text-primary rounded-xl text-sm font-semibold transition-colors"
            >
              {historyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <History className="w-4 h-4" />}
              Yenile
            </button>
          </div>

          {historyLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (localHistory.length === 0 && dbHistory.length === 0) ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <History className="w-12 h-12 text-muted-foreground opacity-30" />
              <p className="text-muted-foreground font-medium">Bu tarihte kapatılmış masa kaydı yok</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* DB Orders (Garson kayıtları) */}
              {dbHistory.map(order => (
                <div key={`db-${order.id}`} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-green-500/5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-green-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                        <ChefHat className="w-4 h-4 text-green-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">Masa {order.tableNumber}</span>
                          {order.waiterName && <span className="text-xs text-green-600 font-semibold bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full">{order.waiterName}</span>}
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">Garson</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {order.deliveredAt ? new Date(order.deliveredAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "—"}
                          {" · "}
                          <span className={`font-semibold ${order.paymentMethod === "cash" ? "text-emerald-600" : order.paymentMethod === "card" ? "text-blue-600" : "text-muted-foreground"}`}>
                            {order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "card" ? "Kart" : order.paymentMethod}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-foreground">{formatCurrency(parseFloat(String(order.totalPrice)))}</span>
                      {masaDuzenEnabled && (
                        <button
                          onClick={() => { if (confirm(`Masa ${order.tableNumber} kaydını kalıcı olarak silmek istediğinize emin misiniz?`)) deleteDbHistoryOrder(order.id); }}
                          className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Kaydı Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-5 py-2 space-y-0.5">
                    {order.items.map((item, idx) => (
                      <div key={idx} className={`flex items-center justify-between gap-2 py-1.5 rounded-lg px-2 group transition-colors ${masaDuzenEnabled ? "hover:bg-destructive/5" : ""}`}>
                        <span className="text-sm text-foreground flex-1">{item.quantity}× {item.name}</span>
                        <span className="text-sm text-muted-foreground font-medium">{formatCurrency(item.price * item.quantity)}</span>
                        {masaDuzenEnabled && (
                          <button
                            onClick={() => { if (confirm(`"${item.name}" silinsin mi?`)) removeDbHistoryItem(order.id, idx); }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all flex-shrink-0"
                            title="Ürünü Sil"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* Local Orders (Admin kayıtları) */}
              {localHistory.map(order => (
                <div key={`local-${order.id}`} className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-primary/5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                        <UtensilsCrossed className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground">Masa {order.tableNum}</span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">Admin</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(order.closedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                          {" · "}
                          <span className={`font-semibold ${order.paymentMethod === "cash" ? "text-emerald-600" : "text-blue-600"}`}>
                            {order.paymentMethod === "cash" ? "Nakit" : "Kart"}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-foreground">{formatCurrency(order.total)}</span>
                      {masaDuzenEnabled && (
                        <button
                          onClick={() => { if (confirm(`Masa ${order.tableNum} kaydını silmek istediğinize emin misiniz?`)) deleteLocalHistoryOrder(order.id); }}
                          className="p-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          title="Kaydı Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="px-5 py-2 space-y-0.5">
                    {order.items.map((item, idx) => (
                      <div key={idx} className={`flex items-center justify-between gap-2 py-1.5 rounded-lg px-2 group transition-colors ${masaDuzenEnabled ? "hover:bg-destructive/5" : ""}`}>
                        <span className="text-sm text-foreground flex-1">{item.qty}× {item.name}</span>
                        <span className="text-sm text-muted-foreground font-medium">{formatCurrency(item.price * item.qty)}</span>
                        {masaDuzenEnabled && (
                          <button
                            onClick={() => { if (confirm(`"${item.name}" silinsin mi?`)) removeLocalHistoryItem(order.id, idx); }}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all flex-shrink-0"
                            title="Ürünü Sil"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Masalar View ─────────────────────────────────────────────────── */}
      {activeView === "tables" && (
      <>
      {/* Zone Sekmeleri — sadece birden fazla bölge aktifse */}
      {enabledZones.length > 1 && (
        <div className="flex items-center gap-2">
          {enabledZones.map(zoneId => (
            <button
              key={zoneId}
              onClick={() => setActiveZone(zoneId)}
              className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all border ${
                activeZone === zoneId
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {ZONE_LABELS[zoneId]}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-5 lg:grid-cols-5 gap-3">
        {Array.from({ length: tableCount }, (_, i) => i + 1).map(num => {
          const localData = tables[num];
          const localOccupied = localData && localData.items.length > 0;
          const apiData = activeZone === "salon" ? apiTables.find(t => t.tableNumber === num) : undefined;
          const occupied = localOccupied || !!apiData;
          const isGarson = !!apiData && !localOccupied;
          const total = isGarson ? (apiData?.totalPrice ?? 0) : (localOccupied ? tableTotal(localData) : 0);
          const itemCount = isGarson
            ? (apiData?.items.reduce((s, i) => s + i.quantity, 0) ?? 0)
            : (localOccupied ? tableItemCount(localData) : 0);
          return (
            <motion.button
              key={num}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => openTable(num)}
              className={`relative flex flex-col items-center justify-center rounded-2xl border-2 p-4 gap-2 transition-all shadow-sm cursor-pointer text-center ${
                occupied
                  ? "bg-red-500/10 border-red-400/50 shadow-red-500/10 shadow-md"
                  : "bg-blue-500/10 border-blue-400/40 hover:border-blue-400/70 hover:bg-blue-500/15"
              }`}
            >
              <UtensilsCrossed className={`w-6 h-6 ${occupied ? "text-red-500" : "text-blue-500"}`} />
              <div>
                <p className={`text-base font-bold leading-tight ${occupied ? "text-red-600" : "text-blue-600"}`}>
                  Masa {num}
                </p>
                {occupied ? (
                  <>
                    <p className="text-xs text-red-400/80">{itemCount} ürün</p>
                    <p className="text-sm font-bold mt-0.5 text-red-600">{formatCurrency(total)}</p>
                    {isGarson && <p className="text-[10px] text-red-500 font-semibold mt-0.5">{apiData?.waiterName || "GARSON"}</p>}
                  </>
                ) : (
                  <p className="text-xs text-blue-500/70">Boş</p>
                )}
              </div>
              {occupied && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-red-500" />
              )}
              {/* Garson masası aksiyon ikonları */}
              {isGarson && apiData && (
                <div className="absolute bottom-2 right-2 flex items-center gap-1">
                  <button
                    onClick={e => { e.stopPropagation(); printApiAdisyon(apiData); }}
                    className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/40 flex items-center justify-center transition-colors"
                    title="Adisyon Yazdır"
                  >
                    <Printer className="w-3 h-3 text-green-100" />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); openGarsonEdit(apiData); }}
                    className="w-6 h-6 rounded-full bg-white/20 hover:bg-white/40 flex items-center justify-center transition-colors"
                    title="Siparişi Düzenle"
                  >
                    <Pencil className="w-3 h-3 text-green-100" />
                  </button>
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Table modal */}
      <AnimatePresence>
        {activeTable !== null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveTable(null)}
              className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="fixed inset-0 z-[71] flex items-center justify-center p-4"
              style={{ pointerEvents: "none" }}
            >
              <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden"
                style={{ maxWidth: 860, maxHeight: "90vh", pointerEvents: "auto" }}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border flex-shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                      <UtensilsCrossed className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">Masa {activeTable}</h3>
                      {activeData && activeData.items.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {tableItemCount(activeData)} ürün · {formatCurrency(tableTotal(activeData))}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeData && activeData.items.length > 0 && (
                      <>
                        <button
                          onClick={() => openCheckout(activeTable)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition-colors shadow-sm"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Hesap Al
                        </button>
                        <button
                          onClick={() => printAdisyon(activeTable)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Adisyon
                        </button>
                        <button
                          onClick={() => setConfirmClear(activeTable)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Temizle
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setActiveTable(null)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors ml-1"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                {/* Body: two columns */}
                <div className="flex flex-1 min-h-0">
                  {/* Left: current order */}
                  <div className="w-56 flex-shrink-0 border-r border-border flex flex-col">
                    <div className="px-4 pt-3 pb-2 flex-shrink-0">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Sipariş</p>
                    </div>
                    <div className="flex-1 overflow-y-auto px-3 pb-3">
                      {(!activeData || activeData.items.length === 0) ? (
                        <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
                          <ShoppingBag className="w-8 h-8 text-muted-foreground opacity-30" />
                          <p className="text-xs text-muted-foreground">Sağdan ürün ekleyin</p>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          {activeData.items.map(item => (
                            <div key={item.id}>
                              <div className="flex items-center gap-2 px-2 py-2 rounded-xl bg-secondary/40 border border-border/50">
                                <div
                                  className="flex-1 min-w-0 cursor-pointer select-none"
                                  onClick={() => openOptionPanel(item.id)}
                                >
                                  <p className="text-xs font-semibold text-foreground truncate leading-tight">{item.name}</p>
                                  {item.options && item.options.length > 0 ? (
                                    <div className="flex flex-wrap gap-0.5 mt-0.5">
                                      {item.options.map(o => (
                                        <span key={o} className="text-[9px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-1 py-0.5 rounded">{o}</span>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-[10px] text-muted-foreground/50 italic">opsiyon seç...</p>
                                  )}
                                  <p className="text-[10px] text-muted-foreground font-medium">{formatCurrency(item.price * item.qty)}</p>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <button
                                    onClick={() => changeQty(activeTable, item.id, -1)}
                                    className="w-5 h-5 rounded-full bg-secondary border border-border flex items-center justify-center hover:bg-destructive/10 transition-colors"
                                  >
                                    <Minus className="w-2.5 h-2.5" />
                                  </button>
                                  <span className="w-4 text-center text-xs font-bold text-primary">{item.qty}</span>
                                  <button
                                    onClick={() => changeQty(activeTable, item.id, 1)}
                                    className="w-5 h-5 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center hover:bg-primary/20 transition-colors"
                                  >
                                    <Plus className="w-2.5 h-2.5 text-primary" />
                                  </button>
                                </div>
                              </div>
                              {optionItemId === item.id && (
                                <div className="mx-1 mb-1 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg p-2">
                                  <p className="text-[9px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-1.5">Opsiyonlar</p>
                                  <div className="flex flex-wrap gap-1">
                                    {currentItemOptions.map(opt => {
                                      const selected = item.options?.includes(opt) ?? false;
                                      return (
                                        <div
                                          key={opt}
                                          className={`flex items-center gap-0.5 text-[10px] font-semibold rounded-lg border transition-all ${selected ? "bg-amber-500 border-amber-500 text-white" : "bg-background border-border text-foreground hover:border-amber-300"}`}
                                        >
                                          <button
                                            onClick={() => toggleItemOption(activeTable!, item.id, opt)}
                                            className="px-2 py-1"
                                          >
                                            {opt}
                                          </button>
                                          <button
                                            onClick={e => { e.stopPropagation(); deleteInlineOption(opt); }}
                                            className={`pr-1.5 pl-0 py-1 opacity-50 hover:opacity-100 transition-opacity ${selected ? "text-white" : "text-muted-foreground hover:text-red-500"}`}
                                          >
                                            ×
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  <div className="mt-2 flex items-center gap-1.5">
                                    <button
                                      onClick={() => setOptionItemId(null)}
                                      className="text-[9px] font-semibold text-muted-foreground hover:text-foreground shrink-0"
                                    >
                                      Kapat
                                    </button>
                                    <div className="flex-1 flex items-center gap-1 min-w-0">
                                      <input
                                        type="text"
                                        value={inlineNewOption}
                                        onChange={e => setInlineNewOption(e.target.value)}
                                        onKeyDown={e => e.key === "Enter" && addInlineOption()}
                                        placeholder="Opsiyon ekle…"
                                        className="flex-1 min-w-0 h-6 px-2 text-[9px] rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-amber-950/40 text-foreground focus:outline-none focus:ring-1 focus:ring-amber-400"
                                        maxLength={30}
                                      />
                                      <button
                                        onClick={addInlineOption}
                                        disabled={!inlineNewOption.trim()}
                                        className="h-6 px-2 text-[9px] font-bold rounded-md bg-amber-500 hover:bg-amber-600 text-white transition-colors disabled:opacity-40 shrink-0"
                                      >
                                        + Ekle
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Total */}
                    {activeData && activeData.items.length > 0 && (
                      <div className="flex-shrink-0 px-4 py-3 border-t border-border">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-bold text-foreground">Toplam</span>
                          <span className="text-base font-bold text-primary">{formatCurrency(tableTotal(activeData))}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: menu */}
                  <div className="flex-1 flex flex-col min-h-0">
                    {/* Search + kategori */}
                    <div className="px-3 pt-3 pb-2 flex-shrink-0 space-y-2 border-b border-border/60">
                      {/* Arama */}
                      <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-xl border border-border bg-secondary/40 focus-within:border-primary/50 focus-within:bg-background transition-all">
                        <Search className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <input
                          type="text"
                          value={salonMenuSearch}
                          onChange={e => setSalonMenuSearch(e.target.value)}
                          placeholder="Ürün ara…"
                          className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground/60 outline-none min-w-0"
                        />
                        {salonMenuSearch && (
                          <button onClick={() => setSalonMenuSearch("")} className="text-muted-foreground hover:text-foreground">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {/* Kategoriler */}
                      <div className="flex gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                        <button
                          onClick={() => setSalonActiveCategory(null)}
                          className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${!salonActiveCategory ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                        >
                          Tümü
                        </button>
                        {categories.map(cat => (
                          <button
                            key={cat}
                            onClick={() => setSalonActiveCategory(salonActiveCategory === cat ? null : cat)}
                            className={`flex-shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${salonActiveCategory === cat ? "bg-primary text-white border-primary" : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-3 pb-3 pt-2">
                      {menuLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">Menü yükleniyor...</p>
                        </div>
                      ) : menuItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-2">
                          <AlertCircle className="w-8 h-8 text-muted-foreground opacity-40" />
                          <p className="text-sm text-muted-foreground">Menü bulunamadı</p>
                        </div>
                      ) : salonMenuSearch.trim() ? (
                        /* Arama sonuçları — düz liste */
                        (() => {
                          const q = salonMenuSearch.toLowerCase();
                          const results = menuItems.filter((m: any) => m.isAvailable !== false && m.name.toLowerCase().includes(q));
                          return results.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
                              <Search className="w-7 h-7 opacity-30" />
                              <p className="text-xs">Sonuç bulunamadı</p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-1.5">
                              {results.map((item: any) => {
                                const inOrder = activeData?.items.find(i => i.id === item.id);
                                const price = item.discountedPrice ?? item.price;
                                return (
                                  <button
                                    key={item.id}
                                    onClick={() => addItem(activeTable, item)}
                                    className={`relative flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all active:scale-95 ${inOrder ? "bg-primary/8 border-primary/30 shadow-sm" : "border-border hover:border-primary/30 hover:bg-secondary/50"}`}
                                  >
                                    {inOrder && (
                                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">{inOrder.qty}</span>
                                    )}
                                    <div className="flex-1 min-w-0 pr-5">
                                      <p className="text-[10px] text-muted-foreground truncate">{item.category}</p>
                                      <p className="text-sm font-semibold text-foreground leading-tight truncate">{item.name}</p>
                                      <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(price)}</p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()
                      ) : (
                        /* Kategorili liste */
                        (salonActiveCategory ? [salonActiveCategory] : categories).map(cat => (
                          <div key={cat} className="mb-4">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-1 mb-1.5 sticky top-0 bg-card py-1">{cat}</p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {menuItems.filter((m: any) => m.category === cat && m.isAvailable !== false).map((item: any) => {
                                const inOrder = activeData?.items.find(i => i.id === item.id);
                                const price = item.discountedPrice ?? item.price;
                                return (
                                  <button
                                    key={item.id}
                                    onClick={() => addItem(activeTable, item)}
                                    className={`relative flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all active:scale-95 ${
                                      inOrder
                                        ? "bg-primary/8 border-primary/30 shadow-sm"
                                        : "border-border hover:border-primary/30 hover:bg-secondary/50"
                                    }`}
                                  >
                                    {inOrder && (
                                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
                                        {inOrder.qty}
                                      </span>
                                    )}
                                    <div className="flex-1 min-w-0 pr-5">
                                      <p className="text-sm font-semibold text-foreground leading-tight truncate">{item.name}</p>
                                      <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(price)}</p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Garson Sipariş Düzenleme Modalı */}
      <AnimatePresence>
        {garsonEditTable !== null && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGarsonEditTable(null)}
              className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="fixed inset-0 z-[71] flex items-center justify-center p-4"
              style={{ pointerEvents: "none" }}
            >
              <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full flex flex-col overflow-hidden"
                style={{ maxWidth: 860, maxHeight: "90vh", pointerEvents: "auto" }}
              >
                {/* Başlık */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border flex-shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-green-500/10 flex items-center justify-center">
                      <Pencil className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground">Masa {garsonEditTable.tableNumber} — Düzenle</h3>
                      {garsonEditTable.waiterName && (
                        <p className="text-xs text-green-600 font-semibold">Garson: {garsonEditTable.waiterName}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {garsonEditUpdating && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                    {garsonEditTable.items.length > 0 && (
                      <button
                        onClick={() => printApiAdisyon(garsonEditTable)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/10 hover:bg-green-500/20 text-green-700 dark:text-green-400 transition-colors text-xs font-semibold"
                        title="Adisyon Yazdır"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Adisyon
                      </button>
                    )}
                    <button
                      onClick={() => setGarsonEditTable(null)}
                      className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors ml-1"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                {/* Gövde: iki kolon */}
                <div className="flex flex-1 min-h-0">
                  {/* Sol: mevcut sipariş */}
                  <div className="w-56 flex-shrink-0 border-r border-border flex flex-col">
                    <div className="px-4 pt-3 pb-2 flex-shrink-0">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Sipariş</p>
                    </div>
                    <div className="flex-1 overflow-y-auto px-3 pb-3">
                      {garsonEditTable.items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 gap-2 text-center">
                          <ShoppingBag className="w-8 h-8 text-muted-foreground opacity-30" />
                          <p className="text-xs text-muted-foreground">Sağdan ürün ekleyin</p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {garsonEditTable.items.map(item => (
                            <div key={item.menuItemId} className="flex items-center gap-2 px-2 py-2 rounded-xl bg-secondary/40 border border-border/50">
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate leading-tight">{item.name}</p>
                                {item.note && <p className="text-[10px] text-amber-600 truncate">{item.note}</p>}
                                <p className="text-[10px] text-muted-foreground">{formatCurrency(item.price * item.quantity)}</p>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  onClick={() => garsonEditChangeQty(item.menuItemId, item.quantity - 1)}
                                  disabled={garsonEditUpdating}
                                  className="w-5 h-5 rounded-full bg-secondary border border-border flex items-center justify-center hover:bg-destructive/10 transition-colors disabled:opacity-40"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span className="w-4 text-center text-xs font-bold text-primary">{item.quantity}</span>
                                <button
                                  onClick={() => garsonEditChangeQty(item.menuItemId, item.quantity + 1)}
                                  disabled={garsonEditUpdating}
                                  className="w-5 h-5 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center hover:bg-primary/20 transition-colors disabled:opacity-40"
                                >
                                  <Plus className="w-2.5 h-2.5 text-primary" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {garsonEditTable.items.length > 0 && (
                      <div className="flex-shrink-0 px-4 py-3 border-t border-border">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-bold text-foreground">Toplam</span>
                          <span className="text-base font-bold text-green-600">{formatCurrency(garsonEditTable.totalPrice)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sağ: menü */}
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="px-4 pt-3 pb-1 flex-shrink-0">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Menü — Tıklayarak ekle</p>
                    </div>
                    <div className="flex-1 overflow-y-auto px-3 pb-3">
                      {menuLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">Menü yükleniyor...</p>
                        </div>
                      ) : menuItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-2">
                          <AlertCircle className="w-8 h-8 text-muted-foreground opacity-40" />
                          <p className="text-sm text-muted-foreground">Menü bulunamadı</p>
                        </div>
                      ) : (
                        [...new Set(menuItems.map((m: any) => m.category))].map(cat => (
                          <div key={String(cat)} className="mb-4">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-1 mb-1.5 sticky top-0 bg-card py-1">{String(cat)}</p>
                            <div className="grid grid-cols-2 gap-1.5">
                              {menuItems.filter((m: any) => m.category === cat && m.isAvailable !== false).map((item: any) => {
                                const inOrder = garsonEditTable.items.find(i => i.menuItemId === item.id);
                                const price = item.discountedPrice ?? item.price;
                                return (
                                  <button
                                    key={item.id}
                                    onClick={() => garsonEditAddItem(item)}
                                    disabled={garsonEditUpdating}
                                    className={`relative flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all active:scale-95 disabled:opacity-60 ${
                                      inOrder
                                        ? "bg-green-500/8 border-green-500/30 shadow-sm"
                                        : "border-border hover:border-green-500/30 hover:bg-secondary/50"
                                    }`}
                                  >
                                    {inOrder && (
                                      <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-green-500 text-white text-[10px] font-bold flex items-center justify-center">
                                        {inOrder.quantity}
                                      </span>
                                    )}
                                    <div className="flex-1 min-w-0 pr-5">
                                      <p className="text-sm font-semibold text-foreground leading-tight truncate">{item.name}</p>
                                      <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(price)}</p>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Alt: Hesap Al */}
                {garsonEditTable.items.length > 0 && (
                  <div className="flex-shrink-0 border-t border-border px-5 py-4 space-y-3">
                    {/* Hesabı Böl */}
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Hesabı Böl</p>
                      <div className="flex flex-wrap gap-1 mb-2">
                        {[2,3,4,5,6,7,8,9,10].map(n => (
                          <button
                            key={n}
                            onClick={() => setSalonSplitCount(prev => prev === n ? null : n)}
                            className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                              salonSplitCount === n
                                ? "bg-emerald-600 text-white shadow-md scale-105"
                                : "bg-secondary border border-border text-foreground hover:border-emerald-400 hover:text-emerald-700"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      {salonSplitCount !== null && (
                        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{salonSplitCount} kişi · kişi başı</span>
                          <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(Math.ceil(garsonEditTable.totalPrice / salonSplitCount))}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex gap-2 flex-1">
                        <button
                          onClick={() => setGarsonEditPayment("cash")}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 text-sm font-bold transition-colors ${garsonEditPayment === "cash" ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400" : "border-border hover:border-emerald-300 text-muted-foreground"}`}
                        >
                          <Banknote className="w-4 h-4" /> Nakit
                        </button>
                        <button
                          onClick={() => setGarsonEditPayment("card")}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 text-sm font-bold transition-colors ${garsonEditPayment === "card" ? "border-blue-400 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400" : "border-border hover:border-blue-300 text-muted-foreground"}`}
                        >
                          <CreditCard className="w-4 h-4" /> Kart
                        </button>
                      </div>
                      <button
                        onClick={() => garsonEditCheckout(garsonEditPayment)}
                        disabled={garsonEditCheckoutLoading || garsonEditUpdating}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-sm hover:bg-emerald-600 disabled:opacity-60 transition-colors shadow-sm"
                      >
                        <CheckCircle className="w-4 h-4" />
                        {garsonEditCheckoutLoading ? "İşleniyor..." : `Hesap Al · ${formatCurrency(garsonEditTable.totalPrice)}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Garson Sipariş Modalı */}
      <AnimatePresence>
        {garsonTable !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm flex flex-col overflow-hidden"
              style={{ maxHeight: "85vh" }}
            >
              {/* Başlık */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-border flex-shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-green-500/10 flex items-center justify-center">
                    <ChefHat className="w-4 h-4 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground">Masa {garsonTable.tableNumber}</h3>
                    <p className="text-xs text-green-600 font-semibold">
                      {garsonTable.waiterName ? `Garson: ${garsonTable.waiterName}` : "Garson Siparişi"}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setGarsonTable(null)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* İçerik */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
                {garsonTable.items.map((item, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 py-2 border-b border-border/50 last:border-0">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-primary">{item.quantity}×</span>
                        <span className="text-sm font-semibold text-foreground truncate">{item.name}</span>
                      </div>
                      {item.note && (
                        <p className="mt-0.5 text-xs text-amber-600 flex items-center gap-1 pl-5">
                          <FileText className="w-3 h-3 flex-shrink-0" />
                          {item.note}
                        </p>
                      )}
                    </div>
                    <span className="text-sm font-bold text-foreground flex-shrink-0">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
                <div className="pt-2 flex justify-between items-center font-bold">
                  <span className="text-sm">Toplam</span>
                  <span className="text-base text-green-600">{formatCurrency(garsonTable.totalPrice)}</span>
                </div>

                {/* Hesabı Böl */}
                <div className="pt-3 border-t border-border/50">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Hesabı Böl</p>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[2,3,4,5,6,7,8,9,10].map(n => (
                      <button
                        key={n}
                        onClick={() => setSalonSplitCount(prev => prev === n ? null : n)}
                        className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
                          salonSplitCount === n
                            ? "bg-emerald-600 text-white shadow-md scale-105"
                            : "bg-secondary border border-border text-foreground hover:border-emerald-400 hover:text-emerald-700"
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  {salonSplitCount !== null && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 flex items-center justify-between">
                      <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">{salonSplitCount} kişi · kişi başı</span>
                      <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(Math.ceil(garsonTable.totalPrice / salonSplitCount))}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Ödeme */}
              <div className="px-5 py-4 border-t border-border space-y-3 flex-shrink-0">
                <p className="text-sm font-semibold text-foreground">Ödeme yöntemi seçin:</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setGarsonCheckoutPayment("cash")}
                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 font-bold text-sm transition-all active:scale-95 ${garsonCheckoutPayment === "cash" ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400" : "border-border text-muted-foreground hover:border-emerald-300"}`}
                  >
                    <Banknote className="w-5 h-5" />
                    Nakit
                  </button>
                  <button
                    onClick={() => setGarsonCheckoutPayment("card")}
                    className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 font-bold text-sm transition-all active:scale-95 ${garsonCheckoutPayment === "card" ? "border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400" : "border-border text-muted-foreground hover:border-blue-300"}`}
                  >
                    <CreditCard className="w-5 h-5" />
                    Kredi Kartı
                  </button>
                </div>
                <button
                  onClick={() => garsonCheckout(garsonCheckoutPayment)}
                  disabled={garsonCheckoutLoading}
                  className="w-full py-3 rounded-xl bg-emerald-500 text-white font-bold text-sm hover:bg-emerald-600 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                >
                  <CheckCircle className="w-4 h-4" />
                  {garsonCheckoutLoading ? "İşleniyor..." : `Hesap Al · ${formatCurrency(garsonTable.totalPrice)}`}
                </button>
                <button
                  onClick={garsonClearTable}
                  className="w-full py-2.5 rounded-xl border border-destructive/30 text-destructive text-sm font-semibold hover:bg-destructive/5 transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Masayı İptal Et
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Checkout Modal */}
      <AnimatePresence>
        {checkoutTable !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Hesap Al</h3>
                  <p className="text-sm text-muted-foreground">Masa {checkoutTable}</p>
                </div>
              </div>

              {(() => {
                const data = tables[checkoutTable];
                const total = data ? tableTotal(data) : 0;
                return (
                  <>
                    <div className="my-4 p-4 bg-secondary/40 rounded-xl space-y-1.5">
                      {data?.items.map(item => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-foreground">{item.qty}× {item.name}</span>
                          <span className="text-muted-foreground font-medium">{formatCurrency(item.price * item.qty)}</span>
                        </div>
                      ))}
                      <div className="border-t border-border pt-2 mt-2 flex justify-between font-bold text-base">
                        <span className="text-foreground">Toplam</span>
                        <span className="text-emerald-600">{formatCurrency(total)}</span>
                      </div>
                    </div>

                    {/* Hesabı Böl */}
                    <div className="mb-4">
                      <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Hesabı Böl</p>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {[2,3,4,5,6,7,8,9,10].map(n => (
                          <button
                            key={n}
                            onClick={() => setSalonSplitCount(prev => prev === n ? null : n)}
                            className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
                              salonSplitCount === n
                                ? "bg-emerald-600 text-white shadow-md scale-105"
                                : "bg-secondary border border-border text-foreground hover:border-emerald-400 hover:text-emerald-700"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      {salonSplitCount !== null && (
                        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 flex items-center justify-between">
                          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">{salonSplitCount} kişi · kişi başı</span>
                          <span className="text-lg font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(Math.ceil(total / salonSplitCount))}</span>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}

              <p className="text-sm font-semibold text-foreground mb-3">Ödeme yöntemi seçin:</p>
              <div className="grid grid-cols-2 gap-3 mb-5">
                <button
                  onClick={() => confirmCheckout("cash")}
                  className="flex flex-col items-center gap-2 py-4 rounded-xl border-2 border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-all active:scale-95"
                >
                  <Banknote className="w-7 h-7" />
                  <span className="text-sm">Nakit</span>
                </button>
                <button
                  onClick={() => confirmCheckout("card")}
                  className="flex flex-col items-center gap-2 py-4 rounded-xl border-2 border-blue-400 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 font-bold hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all active:scale-95"
                >
                  <CreditCard className="w-7 h-7" />
                  <span className="text-sm">Kredi Kartı</span>
                </button>
              </div>

              <button
                onClick={() => setCheckoutTable(null)}
                className="w-full py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                İptal
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirm clear modal */}
      <AnimatePresence>
        {confirmClear !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              className="bg-card border border-border rounded-2xl shadow-2xl p-6 w-full max-w-sm"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-destructive" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">Masayı Temizle</h3>
                  <p className="text-sm text-muted-foreground">Masa {confirmClear}</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-5">
                Bu masadaki tüm siparişler silinecek. Devam etmek istiyor musunuz?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmClear(null)}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => clearTable(confirmClear)}
                  className="flex-1 py-2.5 rounded-xl bg-destructive text-white text-sm font-bold hover:bg-red-600 transition-colors"
                >
                  Temizle
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </>
      )}

      {/* ─── Garson Çağır Modal ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {garsonCagirOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setGarsonCagirOpen(false); setGarsonCagirTable(null); }}
              className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", stiffness: 350, damping: 28 }}
              className="fixed inset-0 z-[91] flex items-center justify-center p-4"
              style={{ pointerEvents: "none" }}
            >
              <div
                className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
                style={{ pointerEvents: "auto" }}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-amber-500/10">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center">
                      <BellRing className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-base">Garson Çağır</h3>
                      <p className="text-xs text-muted-foreground">Tüm garsonlara "sipariş hazır" bildirimi gönderilir</p>
                    </div>
                  </div>
                  <button onClick={() => { setGarsonCagirOpen(false); setGarsonCagirTable(null); }} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors">
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-4">
                  <p className="text-sm text-muted-foreground">Siparişi hazır olan masayı seçin:</p>

                  {allOccupiedTables.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 gap-2 text-center">
                      <UtensilsCrossed className="w-8 h-8 text-muted-foreground opacity-30" />
                      <p className="text-sm text-muted-foreground">Şu an açık masa yok</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                      {allOccupiedTables.map(({ tableNum, label }) => (
                        <button
                          key={`${tableNum}-${label}`}
                          onClick={() => setGarsonCagirTable(garsonCagirTable === tableNum ? null : tableNum)}
                          className={`flex flex-col items-center justify-center py-3 px-2 rounded-xl border-2 font-semibold text-sm transition-all ${
                            garsonCagirTable === tableNum
                              ? "bg-amber-500 border-amber-500 text-white shadow-md shadow-amber-500/30"
                              : "bg-secondary/40 border-border text-foreground hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                          }`}
                        >
                          <UtensilsCrossed className="w-4 h-4 mb-1 opacity-70" />
                          <span className="text-xs leading-tight text-center">{label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {garsonCagirTable !== null && (
                    <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5">
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5" />
                        Masa {garsonCagirTable} için tüm garsonlara bildirim gönderilecek
                      </p>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex gap-2 px-5 pb-5">
                  <button
                    onClick={() => { setGarsonCagirOpen(false); setGarsonCagirTable(null); }}
                    className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
                  >
                    İptal
                  </button>
                  <button
                    onClick={garsonCagir}
                    disabled={garsonCagirTable === null || garsonCagirLoading}
                    className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    {garsonCagirLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <BellRing className="w-4 h-4" />
                    )}
                    Garson Çağır
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
