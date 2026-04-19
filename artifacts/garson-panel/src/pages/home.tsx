import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UtensilsCrossed, Plus, Minus, Trash2, Printer,
  CreditCard, Banknote, CheckCircle, X, ChefHat,
  RefreshCw, ShoppingBag, AlertCircle, StickyNote,
  ArrowLeft, FileText, LogOut, Search, Check, BellRing
} from "lucide-react";
import { formatCurrency, formatCurrencyInt } from "@/lib/format";

const API = "/api";
const GARSON_NAME_KEY = "garson_panel_waiter_name";
const GARSON_RESTAURANT_KEY = "garson_panel_restaurant_id";
const ZONE_CONFIG_KEY = "cd_masa_zone_config";

type ZoneId = "salon" | "ustKat" | "bahce";
type ZoneConfig = { enabled: boolean; count: number };
type ZoneMap = Record<ZoneId, ZoneConfig>;
const ZONE_IDS: ZoneId[] = ["salon", "ustKat", "bahce"];
const ZONE_LABELS: Record<ZoneId, string> = { salon: "Salon", ustKat: "Üst Kat", bahce: "Bahçe" };
const DEFAULT_ZONE_CONFIG: ZoneMap = {
  salon: { enabled: true, count: 20 },
  ustKat: { enabled: false, count: 10 },
  bahce: { enabled: false, count: 10 },
};
function loadZoneConfig(): ZoneMap {
  try {
    const raw = localStorage.getItem(ZONE_CONFIG_KEY);
    if (!raw) return DEFAULT_ZONE_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      salon: { ...DEFAULT_ZONE_CONFIG.salon, ...parsed.salon },
      ustKat: { ...DEFAULT_ZONE_CONFIG.ustKat, ...parsed.ustKat },
      bahce: { ...DEFAULT_ZONE_CONFIG.bahce, ...parsed.bahce },
    };
  } catch { return DEFAULT_ZONE_CONFIG; }
}

type MenuItem = {
  id: number;
  name: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  available: boolean;
};

type MenuOption = { id: number; name: string; isActive: boolean };

type OrderItem = {
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  note?: string;
  options?: string[];
};

type TableOrder = {
  id: number;
  tableNumber: number;
  salonZone?: string | null;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  createdAt: string;
};

type GarsonNotif = {
  id: number;
  restaurantId: number;
  tableNumber: number | null;
  message: string;
  sentAt: string;
};

type OverlayState =
  | { mode: "closed" }
  | { mode: "open_prompt"; tableNum: number }
  | { mode: "ordering"; tableNum: number }
  | { mode: "success"; tableNum: number; itemsSent: OrderItem[] };

function tableTotal(items: OrderItem[]): number {
  return items.reduce((s, i) => s + i.price * i.quantity, 0);
}

export default function Home() {
  const [waiterName, setWaiterName] = useState<string>(() => localStorage.getItem(GARSON_NAME_KEY) ?? "");
  const [loginInput, setLoginInput] = useState("");
  const [restaurantId, setRestaurantIdState] = useState<number>(() => {
    const saved = localStorage.getItem(GARSON_RESTAURANT_KEY);
    const parsed = saved ? parseInt(saved, 10) : NaN;
    return isNaN(parsed) ? 3 : parsed;
  });
  const [restaurants, setRestaurants] = useState<{ id: number; name: string }[]>([]);
  const [zoneConfig, setZoneConfig] = useState<ZoneMap>(loadZoneConfig);
  const [activeZone, setActiveZone] = useState<ZoneId>("salon");
  const enabledZones = ZONE_IDS.filter(z => zoneConfig[z].enabled);
  const tableCount = zoneConfig[activeZone].count;
  const [activeTables, setActiveTables] = useState<TableOrder[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("Tümü");
  const [showHesap, setShowHesap] = useState(false);
  const [splitCount, setSplitCount] = useState<number | null>(null);
  const [pendingItems, setPendingItems] = useState<OrderItem[]>([]);
  const [overlay, setOverlay] = useState<OverlayState>({ mode: "closed" });
  const [itemModal, setItemModal] = useState<{ item: MenuItem; qty: number; note: string; selectedOptions: string[] } | null>(null);
  const [menuOptions, setMenuOptions] = useState<MenuOption[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [optionSearch, setOptionSearch] = useState("");
  const printItemsRef = useRef<OrderItem[]>([]);
  const printTableRef = useRef<number | null>(null);
  // Garsonun açtığı masa DB'ye kaydedildiyse true — sadece o zaman admin kapatınca auto-close yapıyoruz
  const tableCommittedRef = useRef(false);

  function setRestaurantId(id: number) {
    localStorage.setItem(GARSON_RESTAURANT_KEY, String(id));
    setRestaurantIdState(id);
  }

  useEffect(() => {
    fetch(`${API}/restaurants`).then(r => r.json()).then(d => {
      if (Array.isArray(d) && d.length > 0) setRestaurants(d);
    }).catch(() => {});
  }, []);

  function handleLogin() {
    const name = loginInput.trim();
    if (!name) return;
    localStorage.setItem(GARSON_NAME_KEY, name);
    setWaiterName(name);
  }

  function handleLogout() {
    localStorage.removeItem(GARSON_NAME_KEY);
    setWaiterName("");
    setLoginInput("");
    setOverlay({ mode: "closed" });
    setPendingItems([]);
  }

  // ─── Garson Bildirimleri ──────────────────────────────────────────────────
  const playNotifSound = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-6, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.connect(ctx.destination);
      // Çift bip: kısa-kısa, yüksek ve keskin
      [[0, 1046], [0.22, 1046], [0.44, 1318]].forEach(([t, freq]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + t);
        gain.gain.setValueAtTime(0, ctx.currentTime + t);
        gain.gain.linearRampToValueAtTime(0.75, ctx.currentTime + t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.18);
        osc.connect(gain);
        gain.connect(compressor);
        osc.start(ctx.currentTime + t);
        osc.stop(ctx.currentTime + t + 0.2);
      });
      setTimeout(() => ctx.close(), 2500);
    } catch {}
  }, []);

  const [activeNotif, setActiveNotif] = useState<GarsonNotif | null>(null);
  const notifQueueRef = useRef<GarsonNotif[]>([]);
  const notifShownIdsRef = useRef<Set<number>>(new Set());

  const dismissNotif = useCallback(async (notif: GarsonNotif) => {
    try {
      await fetch(`${API}/garson-notifications/${notif.id}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ waiterName }),
      });
    } catch {}
    notifQueueRef.current = notifQueueRef.current.filter(n => n.id !== notif.id);
    setActiveNotif(notifQueueRef.current[0] ?? null);
  }, [waiterName]);

  useEffect(() => {
    if (!waiterName) return;
    const fetchNotifs = async () => {
      try {
        const r = await fetch(
          `${API}/garson-notifications/unread?waiterName=${encodeURIComponent(waiterName)}&restaurantId=${restaurantId}`
        );
        const data = await r.json();
        if (!Array.isArray(data)) return;
        const newNotifs = data.filter((n: GarsonNotif) => !notifShownIdsRef.current.has(n.id));
        if (newNotifs.length > 0) {
          newNotifs.forEach((n: GarsonNotif) => notifShownIdsRef.current.add(n.id));
          notifQueueRef.current = [...notifQueueRef.current, ...newNotifs];
          setActiveNotif(prev => prev ?? notifQueueRef.current[0] ?? null);
          playNotifSound();
        }
      } catch {}
    };
    fetchNotifs();
    const id = setInterval(fetchNotifs, 5000);
    return () => clearInterval(id);
  }, [waiterName, restaurantId]);

  const showToast = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchTables = useCallback(async (silent = false) => {
    if (!silent) setTablesLoading(true);
    try {
      const r = await fetch(`${API}/salon/tables?restaurantId=${restaurantId}`);
      const data = await r.json();
      setActiveTables(Array.isArray(data) ? data : []);
    } catch {
      if (!silent) showToast("Masalar yüklenemedi", "err");
    } finally {
      if (!silent) setTablesLoading(false);
    }
  }, [showToast, restaurantId]);

  const fetchMenu = useCallback(async () => {
    if (menuItems.length > 0) return;
    setMenuLoading(true);
    try {
      const r = await fetch(`${API}/menu-items?restaurantId=${restaurantId}`);
      const data = await r.json();
      setMenuItems(Array.isArray(data) ? data.filter((m: MenuItem) => m.available) : []);
    } catch {
      showToast("Menü yüklenemedi", "err");
    } finally {
      setMenuLoading(false);
    }
  }, [menuItems.length, showToast, restaurantId]);

  const fetchOptions = useCallback(async () => {
    try {
      const r = await fetch(`${API}/menu-options?restaurantId=${restaurantId}`);
      const data = await r.json();
      setMenuOptions(Array.isArray(data) ? data.filter((o: MenuOption) => o.isActive) : []);
    } catch { /* ignore */ }
  }, [restaurantId]);

  useEffect(() => {
    fetchTables();
    fetchMenu();
    fetchOptions();
    // Overlay açıkken 3s, kapalıyken 8s polling
    const interval = setInterval(() => fetchTables(true), overlay.mode !== "closed" ? 3000 : 8000);
    return () => clearInterval(interval);
  }, [fetchTables, fetchMenu, fetchOptions, overlay.mode]);

  // Admin masayı kapatınca overlay'i kapat — sadece sipariş DB'ye kaydedildikten sonra izle
  useEffect(() => {
    if (overlay.mode === "ordering" && tableCommittedRef.current) {
      const stillActive = activeTables.some(t => t.tableNumber === overlay.tableNum && (t.salonZone ?? "salon") === activeZone);
      if (!stillActive) {
        setOverlay({ mode: "closed" });
        setPendingItems([]);
        tableCommittedRef.current = false;
      }
    }
  }, [activeTables]); // overlay bağımlılığı YOK — sadece activeTables değişince çalışır

  function handleTableClick(num: number) {
    const isActive = activeTables.some(t => t.tableNumber === num && (t.salonZone ?? "salon") === activeZone);
    setSelectedCategory("Tümü");
    setMenuSearch("");
    setOptionSearch("");
    setPendingItems([]);
    tableCommittedRef.current = isActive;
    if (isActive) {
      // Güncel ürün listesi için hemen taze veri çek
      fetchTables(true);
      setOverlay({ mode: "ordering", tableNum: num });
    } else {
      setOverlay({ mode: "open_prompt", tableNum: num });
    }
  }

  function handleOpenTable() {
    setOverlay(prev => {
      if (prev.mode !== "open_prompt") return prev;
      return { mode: "ordering", tableNum: prev.tableNum };
    });
  }

  function handleItemClick(item: MenuItem) {
    // İçecek kategorisiyse modal açma, direkt sepete ekle
    if (item.category.toLocaleLowerCase("tr-TR").includes("içecek")) {
      const price = item.discountPrice ?? item.price;
      setPendingItems(prev => {
        const existingIdx = prev.findIndex(
          p => p.menuItemId === item.id && !p.note && (!p.options || p.options.length === 0)
        );
        if (existingIdx >= 0) {
          const next = [...prev];
          next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + 1 };
          return next;
        }
        return [...prev, { menuItemId: item.id, name: item.name, price, quantity: 1 }];
      });
      return;
    }
    setOptionSearch("");
    setItemModal({ item, qty: 1, note: "", selectedOptions: [] });
  }

  function toggleModalOption(optName: string) {
    setItemModal(prev => {
      if (!prev) return prev;
      const already = prev.selectedOptions.includes(optName);
      return {
        ...prev,
        selectedOptions: already ? prev.selectedOptions.filter(o => o !== optName) : [...prev.selectedOptions, optName]
      };
    });
  }

  function confirmAddItem() {
    if (!itemModal) return;
    const { item, qty, note, selectedOptions } = itemModal;
    const price = item.discountPrice ?? item.price;
    setPendingItems(prev => {
      const existingIdx = prev.findIndex(
        p => p.menuItemId === item.id && (p.note ?? "") === (note ?? "") && JSON.stringify(p.options ?? []) === JSON.stringify(selectedOptions)
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + qty };
        return next;
      }
      return [...prev, { menuItemId: item.id, name: item.name, price, quantity: qty, note: note || undefined, options: selectedOptions.length > 0 ? selectedOptions : undefined }];
    });
    setItemModal(null);
  }

  function changePendingQty(idx: number, delta: number) {
    setPendingItems(prev => {
      const next = [...prev];
      const newQty = next[idx].quantity + delta;
      if (newQty <= 0) next.splice(idx, 1);
      else next[idx] = { ...next[idx], quantity: newQty };
      return next;
    });
  }

  function printKitchenTicket(tableNum: number, items: OrderItem[]) {
    try {
      const PRINTER_KEY = "cdDoner_printerSettings";
      const raw = localStorage.getItem(PRINTER_KEY);
      const ps = raw ? { printerEnabled: true, paperWidth: "80mm", fontSize: "medium", ...JSON.parse(raw) } : { printerEnabled: true, paperWidth: "80mm", fontSize: "medium" };
      if (!ps.printerEnabled) return;
      const fs = ({ small: 13, medium: 15, large: 17 } as Record<string,number>)[ps.fontSize] ?? 15;
      const now = new Date();
      const dateStr = now.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
      const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

      const rows = items.map(it => {
        const noteHtml = it.note ? `<div style="font-size:${fs - 1}px;color:#444;padding-left:8px;font-style:italic">${it.note}</div>` : "";
        const optsHtml = it.options && it.options.length > 0 ? `<div style="font-size:${fs - 1}px;color:#444;padding-left:8px;font-style:italic">${it.options.join(", ")}</div>` : "";
        return `<div style="margin-bottom:6px"><span style="font-weight:900;font-size:${fs + 1}px">${it.quantity}×</span> ${it.name}${noteHtml}${optsHtml}</div>`;
      }).join("");

      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Mutfak Fişi</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${ps.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word}
  .center{text-align:center}
  .divider{border-top:2px dashed #000;margin:6px 0}
  @media print{@page{margin:0;size:${ps.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<div class="center" style="font-size:${fs + 6}px;font-weight:900;letter-spacing:2px">MUTFAK FİŞİ</div>
<div class="center" style="font-size:${fs + 3}px;font-weight:900;margin-top:3px">MASA ${tableNum}</div>
${waiterName ? `<div class="center" style="font-size:${fs - 1}px;margin-top:2px">Garson: ${waiterName}</div>` : ""}
<div class="center" style="font-size:${fs - 1}px;margin-top:2px">${dateStr} ${timeStr}</div>
<div class="divider"></div>
${rows}
<div class="divider"></div>
<div class="center" style="font-size:${fs - 1}px">ÇD Döner</div>
</body></html>`;

      const old = document.getElementById("__cd-garson-print");
      if (old) old.remove();
      const iframe = document.createElement("iframe");
      iframe.id = "__cd-garson-print";
      Object.assign(iframe.style, { position: "fixed", top: "-9999px", left: "-9999px", width: ps.paperWidth, height: "1px", border: "none", opacity: "0" });
      document.body.appendChild(iframe);
      iframe.onload = () => {
        setTimeout(() => {
          iframe.contentWindow?.print();
          setTimeout(() => iframe.remove(), 3000);
        }, 200);
      };
      const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
      if (doc) { doc.open(); doc.write(html); doc.close(); }
    } catch { /* print hatası sessizce geç */ }
  }

  async function submitOrder() {
    if (overlay.mode !== "ordering" || pendingItems.length === 0) return;
    const tableNum = overlay.tableNum;
    setSubmitting(true);
    printItemsRef.current = [...pendingItems];
    printTableRef.current = tableNum;
    try {
      const r = await fetch(`${API}/salon/tables/${tableNum}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: restaurantId, items: pendingItems, waiterName: waiterName || undefined, salonZone: activeZone }),
      });
      if (!r.ok) throw new Error();
      const sentItems = [...pendingItems];
      // Sipariş başarılı → hemen yazdır
      setTimeout(() => printKitchenTicket(tableNum, sentItems), 300);
      setPendingItems([]);
      tableCommittedRef.current = true; // Sipariş DB'ye kaydedildi, artık admin kapanışını izle
      await fetchTables(true);
      setOverlay({ mode: "success", tableNum, itemsSent: sentItems });
    } catch {
      showToast("Sipariş gönderilemedi", "err");
    } finally {
      setSubmitting(false);
    }
  }

  function exitOverlay() {
    setOverlay({ mode: "closed" });
    setPendingItems([]);
    setSelectedCategory("Tümü");
    setShowHesap(false);
    setSplitCount(null);
  }

  const overlayTableNum =
    overlay.mode !== "closed" ? overlay.tableNum : null;
  const currentTableOrder = activeTables.find(
    t => t.tableNumber === overlayTableNum && (t.salonZone ?? "salon") === activeZone
  );
  const currentItems: OrderItem[] = currentTableOrder?.items ?? [];
  const categories = ["Tümü", ...Array.from(new Set(menuItems.map(m => m.category)))];
  const filteredMenu = menuItems.filter(m => {
    const matchCat = selectedCategory === "Tümü" || m.category === selectedCategory;
    const q = menuSearch.toLowerCase().trim();
    const matchSearch = q === "" || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const pendingTotal = pendingItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const tableTotal_ = tableTotal(currentItems);
  const grandTotal = tableTotal_ + pendingTotal;

  const now = new Date();
  const nowStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString("tr-TR");

  // Giriş yapılmamışsa login ekranı göster
  if (!waiterName) {
    const currentRestaurant = restaurants.find(r => r.id === restaurantId);
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center shadow-lg mb-4">
              <UtensilsCrossed className="w-8 h-8 text-white" />
            </div>
            <h1 className="font-display font-bold text-2xl">ÇD-GO</h1>
            <p className="text-muted-foreground text-sm mt-1">Garson Paneli</p>
          </div>
          <div className="bg-card border border-border rounded-2xl shadow-sm p-6 space-y-4">
            {restaurants.length > 1 && (
              <div>
                <label className="text-sm font-semibold text-foreground block mb-1.5">Restoran</label>
                <div className="grid grid-cols-1 gap-2">
                  {restaurants.map(r => (
                    <button
                      key={r.id}
                      onClick={() => setRestaurantId(r.id)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all ${r.id === restaurantId ? "border-primary bg-primary/10 text-primary font-semibold" : "border-border hover:border-primary/40"}`}
                    >
                      <UtensilsCrossed className={`w-4 h-4 flex-shrink-0 ${r.id === restaurantId ? "text-primary" : "text-muted-foreground"}`} />
                      <span className="text-sm">{r.name}</span>
                      {r.id === restaurantId && (
                        <CheckCircle className="w-4 h-4 ml-auto flex-shrink-0 text-primary" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {restaurants.length === 1 && (
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary/10 text-primary">
                <UtensilsCrossed className="w-4 h-4" />
                <span className="text-sm font-semibold">{currentRestaurant?.name ?? `Restoran #${restaurantId}`}</span>
              </div>
            )}
            <div>
              <label className="text-sm font-semibold text-foreground block mb-1.5">Adınız</label>
              <input
                type="text"
                value={loginInput}
                onChange={e => setLoginInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleLogin()}
                placeholder="Garson adını girin..."
                autoFocus
                className="w-full px-4 py-3 rounded-xl border border-border bg-background text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all"
              />
            </div>
            <button
              onClick={handleLogin}
              disabled={!loginInput.trim()}
              className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/90 disabled:opacity-40 transition-colors"
            >
              Giriş Yap
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-sans">

      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-4 py-2 rounded-lg text-white text-sm font-medium shadow-lg ${toast.type === "ok" ? "bg-green-600" : "bg-red-600"}`}>
          {toast.msg}
        </div>
      )}

      {/* Gizli Mutfak Fişi */}
      <div id="kitchen-ticket" className="p-4 text-sm font-mono">
        <div className="text-center font-bold text-xl mb-1">MUTFAK FİŞİ</div>
        <div className="text-center font-bold mb-1">Masa {printTableRef.current}</div>
        <div className="text-center text-xs mb-3">{dateStr} {nowStr}</div>
        <div className="border-t-2 border-dashed border-black pt-2 space-y-1">
          {printItemsRef.current.map((it, i) => (
            <div key={i}>
              <div className="flex justify-between font-medium">
                <span>{it.quantity}x {it.name}</span>
              </div>
              {it.note && (
                <div className="text-xs pl-4 italic text-gray-600">Not: {it.note}</div>
              )}
            </div>
          ))}
        </div>
        <div className="border-t-2 border-dashed border-black mt-3 pt-2 text-center text-xs font-bold">ÇD Döner</div>
      </div>

      {/* Ana İçerik */}
      <div className="p-6 max-w-5xl mx-auto">
        {/* Üst başlık */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-xl leading-tight">ÇD-GO</h1>
              <p className="text-xs text-muted-foreground">
                Garson: <span className="font-semibold text-foreground">{waiterName}</span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" />
              <span>{activeTables.filter(t => (t.salonZone ?? "salon") === activeZone).length} dolu</span>
              <span className="text-border">·</span>
              <span className="w-2.5 h-2.5 rounded-full bg-border inline-block" />
              <span>{tableCount - activeTables.filter(t => (t.salonZone ?? "salon") === activeZone).length} boş</span>
            </div>
            <button
              onClick={() => fetchTables()}
              className="p-2 rounded-lg hover:bg-secondary transition-colors"
              title="Yenile"
            >
              <RefreshCw className={`w-4 h-4 text-muted-foreground ${tablesLoading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-destructive hover:border-destructive/30 transition-colors"
              title="Çıkış Yap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Çıkış
            </button>
          </div>
        </div>

        {/* Zone Tabları (birden fazla zone aktifse göster) */}
        {enabledZones.length > 1 && (
          <div className="flex gap-2 mt-1">
            {enabledZones.map(zId => (
              <button
                key={zId}
                onClick={() => setActiveZone(zId)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  activeZone === zId
                    ? "bg-primary text-white shadow-sm"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {ZONE_LABELS[zId]}
              </button>
            ))}
          </div>
        )}

        {/* Masa Grid */}
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
          {Array.from({ length: tableCount }, (_, i) => i + 1).map(num => {
            const order = activeTables.find(t => t.tableNumber === num && (t.salonZone ?? "salon") === activeZone);
            const isActive = !!order;
            const isOverlayOpen = overlayTableNum === num;

            return (
              <button
                key={num}
                onClick={() => handleTableClick(num)}
                className={`
                  relative flex flex-col items-center justify-center rounded-2xl p-4
                  aspect-square transition-all font-semibold text-center
                  hover:scale-105 active:scale-95 shadow-sm
                  ${isOverlayOpen
                    ? "ring-4 ring-primary/50 scale-105 shadow-xl"
                    : ""}
                  ${isActive
                    ? "bg-red-500 text-white shadow-red-200 dark:shadow-red-900"
                    : "bg-blue-500/10 border border-blue-400/40 text-blue-700 hover:border-blue-400/70 hover:bg-blue-500/15"}
                `}
              >
                <span className="text-2xl font-display font-bold leading-none">{num}</span>
                {isActive ? (
                  <span className="text-xs font-medium mt-1.5 opacity-90">
                    {formatCurrencyInt(order?.totalPrice ?? 0)}
                  </span>
                ) : (
                  <span className="text-[11px] text-blue-500/70 mt-1.5 font-normal">Boş</span>
                )}
                {isActive && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-white rounded-full opacity-70" />
                )}
              </button>
            );
          })}
        </div>

        {/* Alt bilgi */}
        <div className="mt-6 text-center text-xs text-muted-foreground">
          Sipariş açmak için masaya tıklayın
        </div>
      </div>

      {/* Overlay — Boş masa "Masa Aç" */}
      {overlay.mode === "open_prompt" && (
        <div
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={exitOverlay}
        >
          <div
            className="relative bg-card rounded-3xl shadow-2xl w-full max-w-xs border border-border p-8 text-center"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={exitOverlay}
              className="absolute top-3 right-3 p-2 rounded-xl hover:bg-secondary transition-colors"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
            <div className="w-20 h-20 rounded-2xl bg-border/50 flex items-center justify-center mx-auto mb-4 mt-2">
              <span className="text-4xl font-display font-bold">{overlay.tableNum}</span>
            </div>
            <h2 className="text-xl font-bold mb-1">Masa {overlay.tableNum}</h2>
            <p className="text-sm text-muted-foreground mb-6">Bu masa şu an boş.</p>
            <button
              onClick={handleOpenTable}
              className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary text-white text-base font-bold hover:bg-primary/90 transition-all shadow-lg active:scale-95"
            >
              <UtensilsCrossed className="w-5 h-5" />
              Masa Aç
            </button>
          </div>
        </div>
      )}

      {/* Overlay — Sipariş alma (tam ekran, mobil-öncelikli dikey düzen) */}
      {overlay.mode === "ordering" && (
        <div className="fixed inset-0 z-30 bg-background flex flex-col overflow-hidden">

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card flex-shrink-0">
            <button
              onClick={exitOverlay}
              className="p-2 rounded-xl hover:bg-secondary transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-primary font-bold font-display text-sm">{overlay.tableNum}</span>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-base leading-tight">Masa {overlay.tableNum}</h2>
              <p className="text-[11px] text-muted-foreground leading-tight">
                {currentTableOrder ? `Masada: ${formatCurrencyInt(tableTotal_)}` : "Yeni Sipariş"}
              </p>
            </div>
            {pendingItems.length > 0 && (
              <span className="flex-shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary text-white text-xs font-bold">
                <ShoppingBag className="w-3 h-3" />
                {pendingItems.length}
              </span>
            )}
          </div>

          {/* Arama + Kategoriler */}
          <div className="flex-shrink-0 bg-card border-b border-border px-3 pt-2.5 pb-2 space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={menuSearch}
                onChange={e => setMenuSearch(e.target.value)}
                placeholder="Ürün ara..."
                className="w-full pl-9 pr-8 py-2 text-sm rounded-xl border border-border bg-secondary/40 focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground/60"
              />
              {menuSearch && (
                <button onClick={() => setMenuSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {menuLoading ? (
                <div className="text-xs text-muted-foreground animate-pulse py-1">Yükleniyor...</div>
              ) : (
                categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => { setSelectedCategory(cat); setMenuSearch(""); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors flex-shrink-0 ${
                      selectedCategory === cat
                        ? "bg-primary text-white shadow-sm"
                        : "bg-secondary text-secondary-foreground hover:bg-secondary/70"
                    }`}
                  >
                    {cat}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Ürün listesi — tam genişlik, kaydırılabilir */}
          <div className="flex-1 overflow-y-auto">
            {/* Masadaki mevcut sipariş (hesap) */}
            {currentItems.length > 0 && (
              <div className="border-b border-border">
                <button
                  onClick={() => setShowHesap(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Masadaki Sipariş
                    </span>
                    <span className="text-[11px] bg-emerald-600 text-white rounded-full px-2 py-0.5 font-bold">
                      {currentItems.length} ürün
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {formatCurrencyInt(tableTotal_)}
                    </span>
                    <span className="text-emerald-600 text-xs">{showHesap ? "▲" : "▼"}</span>
                  </div>
                </button>
                {showHesap && (
                  <div className="bg-emerald-50/60 dark:bg-emerald-950/20 px-4 py-2 space-y-1.5">
                    {currentItems.map((it, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 py-1">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/50 rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0">
                            {it.quantity}
                          </span>
                          <span className="text-sm font-medium truncate">{it.name}</span>
                        </div>
                        <span className="text-sm font-semibold text-foreground flex-shrink-0">
                          {formatCurrencyInt(it.price * it.quantity)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-2 border-t border-emerald-200 dark:border-emerald-800 mt-1">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Toplam</span>
                      <span className="text-base font-bold text-emerald-700 dark:text-emerald-400">{formatCurrencyInt(tableTotal_)}</span>
                    </div>

                    {/* Hesabı Böl */}
                    <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800">
                      <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-2">Hesabı Böl</p>
                      <div className="flex flex-wrap gap-1.5">
                        {[2,3,4,5,6,7,8,9,10].map(n => (
                          <button
                            key={n}
                            onClick={() => setSplitCount(prev => prev === n ? null : n)}
                            className={`w-9 h-9 rounded-xl text-sm font-bold transition-all ${
                              splitCount === n
                                ? "bg-emerald-600 text-white shadow-md scale-105"
                                : "bg-white dark:bg-emerald-900/40 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-800/50"
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      {splitCount !== null && (
                        <div className="mt-3 rounded-2xl bg-emerald-600 text-white px-4 py-3 flex items-center justify-between shadow-md">
                          <span className="text-sm font-semibold opacity-90">{splitCount} kişi × kişi başı</span>
                          <span className="text-xl font-bold">{formatCurrencyInt(Math.ceil(tableTotal_ / splitCount))}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            {filteredMenu.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-muted-foreground gap-2">
                <AlertCircle className="w-6 h-6 opacity-40" />
                <p className="text-sm">{menuSearch ? `"${menuSearch}" bulunamadı` : "Bu kategoride ürün yok"}</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredMenu.map(item => {
                  const price = item.discountPrice ?? item.price;
                  const pendingQty = pendingItems
                    .filter(p => p.menuItemId === item.id)
                    .reduce((s, p) => s + p.quantity, 0);
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleItemClick(item)}
                      className={`w-full flex items-center justify-between px-4 py-3.5 transition-colors text-left group ${
                        pendingQty > 0 ? "bg-primary/5 hover:bg-primary/10" : "hover:bg-secondary/50"
                      }`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        {pendingQty > 0 ? (
                          <span className="w-7 h-7 bg-primary text-white rounded-full text-sm font-bold flex items-center justify-center flex-shrink-0">
                            {pendingQty}
                          </span>
                        ) : (
                          <span className="w-7 h-7 rounded-full border-2 border-border group-hover:border-primary/40 transition-colors flex-shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className={`font-semibold text-sm leading-tight group-hover:text-primary transition-colors ${pendingQty > 0 ? "text-primary" : ""}`}>
                            {item.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{item.category}</p>
                        </div>
                      </div>
                      <span className={`text-sm font-bold flex-shrink-0 ml-3 ${pendingQty > 0 ? "text-primary" : "text-foreground"}`}>
                        {formatCurrencyInt(price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Altta seçilen ürünler + Mutfak butonu */}
          {pendingItems.length > 0 && (
            <div className="flex-shrink-0 border-t-2 border-primary/30 bg-card">
              {/* Seçilen ürünler listesi */}
              <div className="px-4 pt-3 pb-1 max-h-44 overflow-y-auto space-y-1.5">
                <p className="text-[10px] text-orange-500 uppercase tracking-wider font-semibold mb-1">
                  Eklenecek ({pendingItems.length} ürün · {formatCurrencyInt(pendingTotal)})
                </p>
                {pendingItems.map((it, idx) => (
                  <div key={idx} className="flex items-center gap-2 rounded-xl bg-orange-500/10 border border-orange-500/20 px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-tight truncate">{it.name}</p>
                      {it.options && it.options.length > 0 && (
                        <p className="text-[11px] text-primary mt-0.5 truncate">{it.options.join(", ")}</p>
                      )}
                      {it.note && (
                        <p className="text-[11px] text-amber-600 mt-0.5 truncate">Not: {it.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => changePendingQty(idx, -1)}
                        className="w-7 h-7 rounded-full bg-orange-500/20 hover:bg-orange-500/40 text-orange-600 flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{it.quantity}</span>
                      <button
                        onClick={() => changePendingQty(idx, 1)}
                        className="w-7 h-7 rounded-full bg-orange-500/20 hover:bg-orange-500/40 text-orange-600 flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Mutfak butonu */}
              <div className="px-4 py-3">
                <button
                  onClick={submitOrder}
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-primary text-white text-base font-bold hover:bg-primary/90 disabled:opacity-50 transition-colors active:scale-95 shadow-lg shadow-primary/25"
                >
                  <ChefHat className="w-5 h-5" />
                  {submitting ? "Gönderiliyor..." : "Mutfak"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Overlay — Başarı ekranı */}
      {overlay.mode === "success" && (
        <div className="fixed inset-0 z-30 bg-background flex flex-col items-center justify-center p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-5">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Sipariş Gönderildi!</h2>
          <p className="text-muted-foreground text-sm mb-1">
            Masa {overlay.tableNum} siparişi mutfağa iletildi.
          </p>
          <p className="text-muted-foreground text-xs mb-6">Yazıcıya gönderildi.</p>

          {/* Gönderilen ürünler özeti */}
          <div className="bg-card border border-border rounded-2xl p-4 mb-6 w-full max-w-xs text-left">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Gönderilen Sipariş</p>
            <div className="space-y-1.5">
              {overlay.itemsSent.map((it, i) => (
                <div key={i}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{it.quantity}× {it.name}</span>
                    <span className="text-primary font-semibold">{formatCurrencyInt(it.price * it.quantity)}</span>
                  </div>
                  {it.note && (
                    <p className="text-[11px] text-amber-600 pl-2">Not: {it.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={exitOverlay}
            className="flex items-center gap-2 px-8 py-4 rounded-2xl bg-green-600 text-white text-base font-bold hover:bg-green-700 transition-all shadow-lg active:scale-95"
          >
            <LogOut className="w-5 h-5" />
            Çıkış Yap
          </button>
          <p className="text-xs text-muted-foreground mt-3">
            Masa {overlay.tableNum} yeşil olarak kalacak
          </p>
        </div>
      )}

      {/* Ürün Notu Modalı */}
      {itemModal && (
        <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card rounded-2xl shadow-2xl w-full max-w-sm border border-border overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-base leading-tight">{itemModal.item.name}</h3>
                <p className="text-sm font-bold text-primary mt-0.5">
                  {formatCurrencyInt(itemModal.item.discountPrice ?? itemModal.item.price)}
                </p>
              </div>
              <button
                onClick={() => setItemModal(null)}
                className="p-1.5 rounded-lg hover:bg-secondary transition-colors flex-shrink-0"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-4">
              {/* Adet */}
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Adet</p>
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => setItemModal(p => p && p.qty > 1 ? { ...p, qty: p.qty - 1 } : p)}
                    className="w-10 h-10 rounded-xl border border-border bg-secondary flex items-center justify-center hover:bg-secondary/70 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-2xl font-bold w-8 text-center tabular-nums">{itemModal.qty}</span>
                  <button
                    onClick={() => setItemModal(p => p ? { ...p, qty: p.qty + 1 } : p)}
                    className="w-10 h-10 rounded-xl border border-border bg-secondary flex items-center justify-center hover:bg-secondary/70 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <span className="text-sm text-muted-foreground ml-1">
                    = {formatCurrencyInt((itemModal.item.discountPrice ?? itemModal.item.price) * itemModal.qty)}
                  </span>
                </div>
              </div>

              {/* Opsiyonlar */}
              {menuOptions.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Opsiyonlar</p>
                  {menuOptions.length > 4 && (
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
                      <input
                        type="text"
                        value={optionSearch}
                        onChange={e => setOptionSearch(e.target.value)}
                        placeholder="Opsiyon ara..."
                        className="w-full pl-7 pr-7 py-1.5 text-xs rounded-lg border border-border bg-secondary/40 focus:outline-none focus:ring-1 focus:ring-primary/30 placeholder:text-muted-foreground/60"
                      />
                      {optionSearch && (
                        <button onClick={() => setOptionSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                  <div className="border border-border rounded-xl overflow-hidden divide-y divide-border max-h-44 overflow-y-auto">
                    {menuOptions
                      .filter(opt => optionSearch === "" || opt.name.toLowerCase().includes(optionSearch.toLowerCase()))
                      .map(opt => {
                        const selected = itemModal.selectedOptions.includes(opt.name);
                        return (
                          <button
                            key={opt.id}
                            onClick={() => toggleModalOption(opt.name)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors ${selected ? "bg-primary/8" : "hover:bg-secondary/60"}`}
                          >
                            <span className={`text-sm font-medium ${selected ? "text-primary" : ""}`}>{opt.name}</span>
                            <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? "bg-primary border-primary" : "border-border"}`}>
                              {selected && <Check className="w-3 h-3 text-white" />}
                            </div>
                          </button>
                        );
                    })}
                  </div>
                </div>
              )}

              {/* Not */}
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5" />
                  Sipariş Notu
                </p>
                <textarea
                  value={itemModal.note}
                  onChange={e => setItemModal(p => p ? { ...p, note: e.target.value } : p)}
                  placeholder="Örn: az acılı, soğansız, ekstra sos..."
                  rows={2}
                  className="w-full text-sm border border-border rounded-xl px-3 py-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-primary bg-background placeholder:text-muted-foreground/50"
                />
              </div>
            </div>

            <div className="px-5 pb-5 flex gap-2">
              <button
                onClick={() => setItemModal(null)}
                className="flex-1 py-3 rounded-xl border border-border text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Vazgeç
              </button>
              <button
                onClick={confirmAddItem}
                className="flex-1 py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors active:scale-95"
              >
                Ekle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Sipariş Hazır Bildirimi ──────────────────────────────────────── */}
      <AnimatePresence>
        {activeNotif && waiterName && (
          <>
            <motion.div
              key="notif-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm"
            />
            <motion.div
              key="notif-card"
              initial={{ opacity: 0, y: -30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -30, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="fixed inset-0 z-[81] flex items-start justify-center pt-8 px-4"
              style={{ pointerEvents: "none" }}
            >
              <div
                className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl"
                style={{ pointerEvents: "auto" }}
              >
                {/* Header */}
                <div className="bg-amber-500 px-5 py-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                    <BellRing className="w-6 h-6 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-bold text-base leading-tight">Sipariş Hazır!</p>
                    <p className="text-white/80 text-xs">Admin sizi çağırıyor</p>
                  </div>
                  {notifQueueRef.current.length > 1 && (
                    <span className="text-white/80 text-xs font-semibold bg-white/20 px-2 py-0.5 rounded-full">
                      {notifQueueRef.current.length} bildirim
                    </span>
                  )}
                </div>

                {/* Body */}
                <div className="bg-card border-x border-amber-200 dark:border-amber-800/30 px-5 py-4">
                  <p className="text-foreground font-semibold text-sm">{activeNotif.message}</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    {new Date(activeNotif.sentAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>

                {/* Actions */}
                <div className="bg-card border border-amber-200 dark:border-amber-800/30 border-t-0 px-5 pb-5 pt-3 flex gap-2 rounded-b-2xl">
                  <button
                    onClick={() => dismissNotif(activeNotif)}
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    Anlaşıldı, Gidiyorum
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
