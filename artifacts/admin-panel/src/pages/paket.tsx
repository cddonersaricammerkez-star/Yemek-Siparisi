import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShoppingBag, Plus, Minus, X, Printer, Banknote, CreditCard,
  Loader2, AlertCircle, Trash2, CheckCircle, Phone, MapPin, UserCheck,
  History, ChevronLeft, Search
} from "lucide-react";
import QRCode from "qrcode";
import { formatCurrency, formatPhone, rawPhone } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { loadPrinterSettings } from "./settings";
import { loadItemOptions, saveItemOptions } from "./salon";
import { useRestaurant } from "@/context/RestaurantContext";

export const PAKET_ORDERS_KEY = "cd_paket_orders";
const CUSTOMER_BOOK_KEY = "cd_customer_book";
const PREFILL_KEY = "cd_paket_prefill";

export type PaketOrderItem = { id: number; name: string; qty: number; price: number; options?: string[] };

export type PaketOrder = {
  id: string;
  items: PaketOrderItem[];
  total: number;
  paymentMethod: "cash" | "card" | "online";
  createdAt: string;
  phone?: string;
  address?: string;
};

export function loadPaketOrders(): PaketOrder[] {
  try {
    const raw = localStorage.getItem(PAKET_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function savePaketOrders(orders: PaketOrder[]) {
  localStorage.setItem(PAKET_ORDERS_KEY, JSON.stringify(orders));
}

function loadCustomerBook(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CUSTOMER_BOOK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveCustomerBook(book: Record<string, string>) {
  localStorage.setItem(CUSTOMER_BOOK_KEY, JSON.stringify(book));
}

function cartTotal(items: PaketOrderItem[]): number {
  return items.reduce((s, i) => s + i.price * i.qty, 0);
}

type CounterOrder = {
  id: number;
  phoneNumber: string;
  items: PaketOrderItem[];
  deliveryAddress: string;
  note: string | null;
  paymentMethod: "cash" | "card" | "online";
  totalPrice: number;
  createdAt: string;
};

export default function Paket() {
  const { restaurantId } = useRestaurant();
  const [view, setView] = useState<"order" | "history">("order");
  const [cart, setCart] = useState<PaketOrderItem[]>([]);
  const [menuItems, setMenuItems] = useState<any[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [paidModal, setPaidModal] = useState<"cash" | "card" | null>(null);
  const { toast } = useToast();

  // ─── Ürün Opsiyonları ────────────────────────────────────────────────────
  const [optionItemId, setOptionItemId] = useState<number | null>(null);
  const [currentItemOptions, setCurrentItemOptions] = useState<string[]>(() => loadItemOptions());

  const [inlineNewOption, setInlineNewOption] = useState("");

  const openCartOptionPanel = (itemId: number) => {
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

  const toggleCartItemOption = (itemId: number, option: string) => {
    setCart(prev => prev.map(i => {
      if (i.id !== itemId) return i;
      const current = i.options ?? [];
      const next = current.includes(option) ? current.filter(o => o !== option) : [...current, option];
      return { ...i, options: next.length > 0 ? next : undefined };
    }));
  };

  const [historyOrders, setHistoryOrders] = useState<CounterOrder[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyDate, setHistoryDate] = useState<string>(() => {
    const now = new Date();
    const ist = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  });

  const loadHistory = useCallback(async (date: string) => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/orders/counter?restaurantId=${restaurantId}&date=${date}`);
      if (res.ok) setHistoryOrders(await res.json());
    } finally {
      setHistoryLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (view === "history") loadHistory(historyDate);
  }, [view, historyDate, loadHistory]);

  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [customerFound, setCustomerFound] = useState(false);
  const lookupRef = useRef<string>("");

  // Adres defterinden "Sipariş Ata" ile gelindiğinde doldur, sonra temizle
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFILL_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.phone) { setPhone(formatPhone(d.phone)); setCustomerFound(true); }
        if (d.address) setAddress(d.address);
      }
    } catch {}
    localStorage.removeItem(PREFILL_KEY);
  }, []);

  useEffect(() => {
    setMenuLoading(true);
    setMenuError(false);
    fetch(`/api/menu-items?restaurantId=${restaurantId}`)
      .then(r => r.json())
      .then(data => {
        const items = Array.isArray(data) ? data : data.items ?? [];
        setMenuItems(items.filter((m: any) => m.isAvailable !== false));
        setMenuLoading(false);
      })
      .catch(() => { setMenuError(true); setMenuLoading(false); });
  }, []);

  const [searchQuery, setSearchQuery] = useState("");

  const categories = [...new Set(menuItems.map((m: any) => m.category))];
  const filteredMenu = menuItems.filter((m: any) => {
    const catOk = activeCategory === null || m.category === activeCategory;
    const q = searchQuery.trim().toLowerCase();
    const nameOk = q === "" || m.name?.toLowerCase().includes(q);
    return catOk && nameOk;
  });

  const addToCart = useCallback((item: any) => {
    setCart(prev => {
      const existing = prev.find(c => c.id === item.id);
      if (existing) {
        return prev.map(c => c.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { id: item.id, name: item.name, qty: 1, price: Number(item.price) }];
    });
  }, []);

  const changeQty = (id: number, delta: number) => {
    setCart(prev =>
      prev.map(c => c.id === id ? { ...c, qty: c.qty + delta } : c)
        .filter(c => c.qty > 0)
    );
  };

  const removeItem = (id: number) => setCart(prev => prev.filter(c => c.id !== id));

  const clearCart = () => setCart([]);

  const total = cartTotal(cart);

  // Müşteri arama: önce yerel rehber, sonra adres defteri DB, sonra sipariş geçmişi
  const lookupCustomer = useCallback(async (phoneVal: string) => {
    const normalized = rawPhone(phoneVal.trim());
    if (!normalized || normalized.length < 10) { setCustomerFound(false); return; }

    lookupRef.current = normalized;

    // 1. Yerel rehber (hızlı cache)
    const book = loadCustomerBook();
    if (book[normalized]) {
      setAddress(book[normalized]);
      setCustomerFound(true);
      return;
    }

    // 2. Adres defteri DB'sinden (telefon haritası)
    try {
      const mapRaw = localStorage.getItem("cd_phone_addr_map");
      if (mapRaw) {
        const map: Record<string, string> = JSON.parse(mapRaw);
        if (map[normalized]) {
          setAddress(map[normalized]);
          setCustomerFound(true);
          saveCustomerBook({ ...loadCustomerBook(), [normalized]: map[normalized] });
          return;
        }
      }
    } catch {}

    // 3. Adres defteri DB'sinden direkt sorgula
    setLookingUp(true);
    setCustomerFound(false);
    try {
      const abRes = await fetch(`/api/address-book/lookup?restaurantId=${restaurantId}&phone=${encodeURIComponent(normalized)}`);
      if (lookupRef.current !== normalized) return;
      if (abRes.ok) {
        const record = await abRes.json();
        if (record && (record.homeAddress || record.workAddress)) {
          const addr = record.homeAddress || record.workAddress;
          setAddress(addr);
          setCustomerFound(true);
          saveCustomerBook({ ...loadCustomerBook(), [normalized]: addr });
          return;
        }
      }
    } catch {}

    // 4. Sipariş geçmişinden son adres
    try {
      const res = await fetch(`/api/orders/history?phone=${encodeURIComponent(normalized)}`);
      if (lookupRef.current !== normalized) return;
      if (res.ok) {
        const orders = await res.json();
        if (Array.isArray(orders) && orders.length > 0 && orders[0].deliveryAddress) {
          setAddress(orders[0].deliveryAddress);
          setCustomerFound(true);
          const updated = { ...loadCustomerBook(), [normalized]: orders[0].deliveryAddress };
          saveCustomerBook(updated);
        }
      }
    } catch {}
    finally { if (lookupRef.current === normalized) setLookingUp(false); }
  }, [restaurantId]);

  const handlePhoneBlur = () => lookupCustomer(phone);

  const handlePhoneChange = (v: string) => {
    const formatted = formatPhone(v);
    setPhone(formatted);
    setCustomerFound(false);
    if (!rawPhone(formatted)) setAddress("");
  };

  const buildReceiptHtml = async (paymentMethod: "cash" | "card" | "online") => {
    const ps = loadPrinterSettings();
    const fs = ({ small: 11, medium: 13, large: 15 } as Record<string, number>)[ps.fontSize] ?? 13;
    const now = new Date();
    const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const dateStr = now.toLocaleDateString("tr-TR");
    const itemRows = cart.map(i =>
      `<tr>
        <td style="width:60%">${i.qty}x ${i.name}${i.options && i.options.length > 0 ? `<br/><span style="font-size:${fs - 2}px;color:#b45309;font-style:italic">${i.options.join(", ")}</span>` : ""}</td>
        <td style="text-align:right;width:40%">${(i.price * i.qty).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</td>
      </tr>`
    ).join("");
    const pmLabel = paymentMethod === "cash" ? "NAKİT" : paymentMethod === "online" ? "ONLİNE ÖDEME" : "KREDİ KARTI";
    const phoneRow = phone.trim() ? `<div class="info">Tel: ${phone.trim()}</div>` : "";
    const addrRow = address.trim() ? `<div class="info">Adres: ${address.trim()}</div>` : "";

    // QR kod: telefon VE adres varsa Google Maps linki için üret
    let qrBlock = "";
    const phoneTrimmedForQr = rawPhone(phone);
    const addressTrimmedForQr = address.trim();
    if (phoneTrimmedForQr && addressTrimmedForQr) {
      try {
        const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressTrimmedForQr)}`;
        const dataUrl = await QRCode.toDataURL(mapsUrl, { width: 90, margin: 1, color: { dark: "#000000", light: "#ffffff" } });
        qrBlock = `<div style="display:flex;align-items:center;gap:8px;margin:5px 0;padding:5px 0;border-top:1px dashed #000;border-bottom:1px dashed #000">
  <img src="${dataUrl}" width="72" height="72" style="flex-shrink:0;display:block" />
  <div style="font-size:${fs - 3}px;color:#333;line-height:1.4">
    <div style="font-weight:900;font-size:${fs - 2}px;margin-bottom:2px">📍 Teslimat Adresi</div>
    <div>${addressTrimmedForQr}</div>
    <div style="margin-top:2px;color:#555">QR → Google Maps</div>
  </div>
</div>`;
      } catch {}
    }

    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${ps.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word;overflow-wrap:break-word}
  h2{text-align:center;font-size:${fs + 4}px;font-weight:900;margin-bottom:2px}
  .sub{text-align:center;font-size:${fs - 1}px;color:#555;margin-bottom:6px}
  .info{font-size:${fs - 1}px;color:#333;margin:2px 0;word-break:break-word}
  .divider{border-top:1px dashed #000;margin:5px 0}
  table{width:100%;border-collapse:collapse;table-layout:fixed;margin:4px 0}
  td{padding:2px 0;font-size:${fs}px;vertical-align:top;word-break:break-word}
  .total-row td{font-weight:900;font-size:${fs + 2}px;padding-top:5px}
  .badge{text-align:center;font-weight:900;font-size:${fs + 1}px;margin-top:6px;padding:4px;border:2px solid #000}
  .footer{text-align:center;font-size:${fs - 2}px;color:#777;margin-top:6px}
  @media print{@page{margin:0;size:${ps.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<h2>${ps.restaurantName ?? ps.title ?? "ÇD Döner GO"}</h2>
<div class="sub">Paket Sipariş · ${dateStr} ${timeStr}</div>
${phoneRow}${addrRow}
<div class="divider"></div>
<table><tbody>${itemRows}</tbody>
<tfoot><tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${total.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</td></tr></tfoot>
</table>
<div class="divider"></div>
${qrBlock}
<div class="badge">${pmLabel}</div>
<div class="footer">${ps.footer ?? "Teşekkürler · Afiyet Olsun"}</div>
</body></html>`;
  };

  const doPrint = async (paymentMethod?: "cash" | "card" | "online") => {
    if (cart.length === 0) return;
    const pm = paymentMethod ?? "cash";
    const html = await buildReceiptHtml(pm);
    const old = document.getElementById("__cd-print-frame-paket");
    if (old) old.remove();
    const iframe = document.createElement("iframe");
    iframe.id = "__cd-print-frame-paket";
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

  const completeOrder = async (paymentMethod: "cash" | "card" | "online") => {
    if (cart.length === 0) return;

    const phoneTrimmed = rawPhone(phone);
    const addressTrimmed = address.trim();
    if (phoneTrimmed && addressTrimmed) {
      const book = loadCustomerBook();
      saveCustomerBook({ ...book, [phoneTrimmed]: addressTrimmed });
      // Adres defteri DB'sine de kaydet (kalıcı, cihazdan bağımsız)
      fetch("/api/address-book/sync-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId, phone: phoneTrimmed, homeAddress: addressTrimmed }),
      }).catch(() => {});
    }

    const localOrder: PaketOrder = {
      id: `${Date.now()}`,
      items: [...cart],
      total,
      paymentMethod,
      createdAt: new Date().toISOString(),
      phone: phoneTrimmed || undefined,
      address: addressTrimmed || undefined,
    };
    savePaketOrders([...loadPaketOrders(), localOrder]);

    try {
      await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          phoneNumber: phoneTrimmed || "0000000000",
          items: cart.map(i => ({ menuItemId: i.id, name: i.name, price: i.price, quantity: i.qty })),
          deliveryAddress: addressTrimmed || "",
          note: null,
          paymentMethod,
          totalPrice: total,
          orderType: "counter",
        }),
      });
    } catch {}

    setCart([]);
    setPhone("");
    setAddress("");
    setCustomerFound(false);
    setPaidModal(null);
    toast({
      title: "Paket sipariş tamamlandı",
      description: `${formatCurrency(total)} · ${paymentMethod === "cash" ? "Nakit" : paymentMethod === "online" ? "Online" : "Kredi Kartı"}`,
    });
  };

  const pmLabel = (pm: string) => pm === "cash" ? "Nakit" : pm === "online" ? "Online" : "Kart";
  const pmColor = (pm: string) => pm === "cash"
    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
    : pm === "online"
    ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
    : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400";

  const historyTotals = historyOrders.reduce(
    (acc, o) => {
      acc.total += parseFloat(String(o.totalPrice));
      if (o.paymentMethod === "cash") acc.cash += parseFloat(String(o.totalPrice));
      else if (o.paymentMethod === "online") acc.online += parseFloat(String(o.totalPrice));
      else acc.card += parseFloat(String(o.totalPrice));
      return acc;
    },
    { total: 0, cash: 0, card: 0, online: 0 }
  );

  return (
    <div className="space-y-4 h-full">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Paket Sipariş</h1>
          <p className="text-muted-foreground mt-1">Salona gelip paket alan müşteriler için sipariş girişi</p>
        </div>
        <button
          onClick={() => setView(v => v === "order" ? "history" : "order")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm transition-colors border ${
            view === "history"
              ? "bg-primary text-white border-primary"
              : "bg-card border-border text-muted-foreground hover:text-foreground"
          }`}
        >
          {view === "history" ? <ChevronLeft className="w-4 h-4" /> : <History className="w-4 h-4" />}
          {view === "history" ? "Siparişe Dön" : "Geçmiş Kayıtlar"}
        </button>
      </div>

      {/* History view */}
      {view === "history" && (
        <div className="space-y-4">
          {/* Date filter + summary */}
          <div className="bg-card border border-border/50 rounded-2xl p-4 shadow-subtle flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-muted-foreground">Tarih:</label>
              <input
                type="date"
                value={historyDate}
                onChange={e => setHistoryDate(e.target.value)}
                className="text-sm border border-border rounded-lg px-3 py-1.5 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            {!historyLoading && historyOrders.length > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-muted-foreground">{historyOrders.length} sipariş</span>
                <span className="text-sm font-bold text-foreground">Toplam: {formatCurrency(historyTotals.total)}</span>
                {historyTotals.cash > 0 && <span className="text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-lg">Nakit: {formatCurrency(historyTotals.cash)}</span>}
                {historyTotals.card > 0 && <span className="text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-lg">Kart: {formatCurrency(historyTotals.card)}</span>}
                {historyTotals.online > 0 && <span className="text-xs font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 px-2 py-0.5 rounded-lg">Online: {formatCurrency(historyTotals.online)}</span>}
              </div>
            )}
          </div>

          {/* Order list */}
          {historyLoading ? (
            <div className="flex items-center justify-center py-20 gap-2 text-muted-foreground">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Yükleniyor…</span>
            </div>
          ) : historyOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
              <History className="w-12 h-12 opacity-20" />
              <p className="text-sm">Bu tarihte kayıt bulunamadı</p>
            </div>
          ) : (
            <div className="space-y-2">
              {historyOrders.map((order, idx) => {
                const items = Array.isArray(order.items) ? order.items as any[] : [];
                const timeStr = new Date(order.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
                return (
                  <div key={order.id} className="bg-card border border-border/50 rounded-2xl p-4 shadow-subtle">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-muted-foreground bg-secondary px-2 py-0.5 rounded-lg">#{historyOrders.length - idx}</span>
                        <span className="text-xs text-muted-foreground">{timeStr}</span>
                        {order.phoneNumber && order.phoneNumber !== "0000000000" && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="w-3 h-3" />{formatPhone(order.phoneNumber)}
                          </span>
                        )}
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${pmColor(order.paymentMethod)}`}>
                          {pmLabel(order.paymentMethod)}
                        </span>
                      </div>
                      <span className="font-bold text-foreground text-sm whitespace-nowrap">{formatCurrency(parseFloat(String(order.totalPrice)))}</span>
                    </div>
                    <div className="mt-2 space-y-0.5">
                      {items.map((item: any, i: number) => (
                        <div key={i} className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{item.quantity ?? item.qty}× {item.name}</span>
                          <span>{formatCurrency((item.price ?? 0) * (item.quantity ?? item.qty ?? 1))}</span>
                        </div>
                      ))}
                    </div>
                    {order.deliveryAddress && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="w-3 h-3" />{order.deliveryAddress}
                      </div>
                    )}
                    {order.note && (
                      <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">Not: {order.note}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Sipariş görünümü ─── */}
      {view === "order" && (
      <>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4" style={{ minHeight: "calc(100vh - 220px)" }}>

        {/* LEFT — Menu picker */}
        <div className="lg:col-span-3 bg-card border border-border/50 rounded-2xl flex flex-col overflow-hidden shadow-subtle">
          {/* Search bar */}
          <div className="px-4 pt-3 pb-2 flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Ürün ara…"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category tabs */}
          <div className="flex flex-wrap gap-2 px-4 py-3 flex-shrink-0 border-b border-border/40 overflow-y-auto max-h-[88px]">
            <button
              onClick={() => setActiveCategory(null)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                activeCategory === null
                  ? "bg-primary text-white"
                  : "bg-secondary text-muted-foreground hover:text-foreground"
              }`}
            >
              Tümü
            </button>
            {categories.map(cat => (
              <button
                key={cat as string}
                onClick={() => setActiveCategory(cat as string)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeCategory === cat
                    ? "bg-primary text-white"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat as string}
              </button>
            ))}
          </div>

          {/* Menu grid */}
          <div className="flex-1 overflow-y-auto p-4">
            {menuLoading ? (
              <div className="flex items-center justify-center py-20 gap-2 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="text-sm">Menü yükleniyor…</span>
              </div>
            ) : menuError ? (
              <div className="flex items-center justify-center py-20 gap-2 text-destructive/70">
                <AlertCircle className="w-5 h-5" />
                <span className="text-sm">Menü yüklenemedi</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredMenu.map((item: any) => {
                  const inCart = cart.find(c => c.id === item.id);
                  return (
                    <motion.button
                      key={item.id}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => addToCart(item)}
                      className={`relative flex flex-col items-start gap-1 p-3 rounded-xl border text-left transition-all ${
                        inCart
                          ? "border-primary/40 bg-primary/6 shadow-sm shadow-primary/10"
                          : "border-border bg-secondary/30 hover:border-primary/30 hover:bg-secondary/60"
                      }`}
                    >
                      <span className={`text-sm font-semibold leading-tight ${inCart ? "text-primary" : "text-foreground"}`}>
                        {item.name}
                      </span>
                      <span className="text-xs text-muted-foreground font-medium">
                        {formatCurrency(Number(item.price))}
                      </span>
                      {inCart && (
                        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">
                          {inCart.qty}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT — Customer info + Cart + payment */}
        <div className="lg:col-span-2 bg-card border border-border/50 rounded-2xl flex flex-col overflow-hidden shadow-subtle">

          {/* Total + Payment buttons — TOP */}
          <div className="border-b border-border p-4 flex-shrink-0 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-muted-foreground">Toplam</span>
              <span className="text-2xl font-display font-bold text-foreground">{formatCurrency(total)}</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                disabled={cart.length === 0}
                onClick={() => completeOrder("cash")}
                className="flex flex-col items-center gap-1.5 py-3.5 rounded-xl bg-emerald-500 text-white font-bold hover:bg-emerald-600 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
              >
                <Banknote className="w-5 h-5" />
                <span className="text-sm">Nakit</span>
              </button>
              <button
                disabled={cart.length === 0}
                onClick={() => completeOrder("card")}
                className="flex flex-col items-center gap-1.5 py-3.5 rounded-xl bg-blue-500 text-white font-bold hover:bg-blue-600 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-sm">Kart</span>
              </button>
              <button
                disabled={cart.length === 0}
                onClick={() => completeOrder("online")}
                className="flex flex-col items-center gap-1.5 py-3.5 rounded-xl bg-purple-500 text-white font-bold hover:bg-purple-600 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-sm">Online</span>
              </button>
            </div>

            <button
              disabled={cart.length === 0}
              onClick={() => doPrint("cash")}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4" />
              Sadece Yazdır
            </button>
          </div>

          {/* Müşteri Bilgileri */}
          <div className="px-4 py-3 border-b border-border/60 space-y-2 flex-shrink-0">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Müşteri</p>
            {/* Telefon */}
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="tel"
                inputMode="numeric"
                placeholder="Telefon numarası"
                value={phone}
                onChange={e => handlePhoneChange(e.target.value)}
                onBlur={handlePhoneBlur}
                className="w-full pl-8 pr-8 py-2 text-sm bg-secondary border border-border rounded-xl focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
              />
              {lookingUp && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground animate-spin" />
              )}
              {customerFound && !lookingUp && (
                <UserCheck className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-emerald-500" />
              )}
            </div>
            {/* Adres */}
            <div className="relative">
              <MapPin className="absolute left-3 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
              <textarea
                placeholder="Teslimat adresi (opsiyonel)"
                value={address}
                onChange={e => setAddress(e.target.value)}
                rows={2}
                className="w-full pl-8 pr-3 py-2 text-sm bg-secondary border border-border rounded-xl focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all resize-none"
              />
            </div>

          </div>

          {/* Cart header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-primary" />
              </div>
              <span className="font-bold text-foreground text-sm">Sepet</span>
              {cart.length > 0 && (
                <span className="text-xs bg-primary text-white px-1.5 py-0.5 rounded-full font-bold">
                  {cart.reduce((s, c) => s + c.qty, 0)}
                </span>
              )}
            </div>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Temizle
              </button>
            )}
          </div>

          {/* Cart items */}
          <div className="flex-1 overflow-y-auto px-3 py-2">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground py-8">
                <ShoppingBag className="w-10 h-10 opacity-20" />
                <p className="text-sm text-center">Menüden ürün seçin</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {cart.map(item => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex flex-col border-b border-border/30 last:border-0"
                  >
                    <div className="flex items-center gap-2 py-2">
                      <div
                        className="flex-1 min-w-0 cursor-pointer select-none"
                        onClick={() => openCartOptionPanel(item.id)}
                      >
                        <p className="text-sm font-semibold text-foreground truncate">{item.name}</p>
                        {item.options && item.options.length > 0 ? (
                          <div className="flex flex-wrap gap-0.5 mt-0.5">
                            {item.options.map(o => (
                              <span key={o} className="text-[9px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-1 py-0.5 rounded">{o}</span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground/50 italic">opsiyon seç...</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => changeQty(item.id, -1)}
                          className="w-6 h-6 rounded-lg bg-secondary flex items-center justify-center hover:bg-primary/10 transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-sm font-bold text-foreground">{item.qty}</span>
                        <button
                          onClick={() => changeQty(item.id, 1)}
                          className="w-6 h-6 rounded-lg bg-secondary flex items-center justify-center hover:bg-primary/10 transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => removeItem(item.id)}
                          className="w-6 h-6 rounded-lg hover:bg-destructive/10 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors ml-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="w-16 text-right flex-shrink-0">
                        <p className="text-sm font-bold text-foreground">{formatCurrency(item.price * item.qty)}</p>
                      </div>
                    </div>
                    {optionItemId === item.id && (
                      <div className="mb-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg p-2">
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
                                  onClick={() => toggleCartItemOption(item.id, opt)}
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
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>

        </div>
      </div>

      {/* Success flash */}
      <AnimatePresence>
        {paidModal && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center"
            onClick={() => setPaidModal(null)}
          >
            <div className="bg-card rounded-2xl p-8 flex flex-col items-center gap-3 shadow-2xl">
              <CheckCircle className="w-12 h-12 text-emerald-500" />
              <p className="font-bold text-lg text-foreground">Sipariş Tamamlandı</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </>
      )}
    </div>
  );
}
