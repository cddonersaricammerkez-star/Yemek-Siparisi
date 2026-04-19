import { useState, useRef, useEffect, useCallback } from "react";
import { formatCurrency, formatDate, formatPhone, rawPhone } from "@/lib/format";
import { StatusBadge } from "./dashboard";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Phone, CreditCard, MessageSquare, AlertCircle, Loader2, XCircle, X, Bike, Printer, History, ChevronRight, Pencil, Check, AlertTriangle, MessageCircle, Send, Timer, Trash2, Lock, Plus, Minus, ShoppingBag, ClipboardList, FileText, Search, Layers, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { loadPrinterSettings } from "./settings";
import { loadItemOptions, saveItemOptions } from "./salon";
import { addAdminCreatedOrder } from "@/hooks/use-order-notification";
import { Skeleton } from "@/components/ui/skeleton";
import { useRestaurant } from "@/context/RestaurantContext";

function todayStr() {
  return new Date().toLocaleDateString("fr-CA");
}

const BOOK_KEY = "cd_address_book";

type BookCustomer = {
  id: string;
  phone: string;
  homeAddress: string;
  workAddress: string;
  name?: string;
};

function loadAddressBook(): BookCustomer[] {
  try { return JSON.parse(localStorage.getItem(BOOK_KEY) || "[]"); } catch { return []; }
}

function saveAddressBook(book: BookCustomer[]) {
  try { localStorage.setItem(BOOK_KEY, JSON.stringify(book)); } catch {}
}

function upsertAddressBook(phone: string, addr1: string, addr2: string) {
  const book = loadAddressBook();
  const existing = book.find(c => rawPhone(c.phone) === phone);
  if (existing) {
    if (addr1) existing.homeAddress = addr1;
    if (addr2) existing.workAddress = addr2;
    saveAddressBook(book);
  } else {
    const newEntry: BookCustomer = {
      id: `${Date.now()}-${Math.random()}`,
      phone,
      homeAddress: addr1,
      workAddress: addr2,
      name: "",
    };
    saveAddressBook([newEntry, ...book]);
  }
}

function useOrdersByDate(date: string) {
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetch_ = useCallback(() => {
    setIsLoading(true);
    fetch(`/api/orders/admin?date=${date}`)
      .then(r => r.json())
      .then(data => { setOrders(Array.isArray(data) ? data : []); setIsLoading(false); })
      .catch(() => setIsLoading(false));
  }, [date]);

  useEffect(() => {
    fetch_();
    const id = setInterval(fetch_, 10000);
    return () => clearInterval(id);
  }, [fetch_]);

  return { orders, isLoading, refetch: fetch_ };
}

type Courier = { id: number; firstName: string; lastName: string; phone: string; isActive: boolean };

function useCouriers() {
  const [couriers, setCouriers] = useState<Courier[]>([]);
  useEffect(() => {
    fetch("/api/couriers").then(r => r.json()).then(data => setCouriers(data)).catch(() => {});
  }, []);
  return couriers;
}

const ORDER_DELETE_KEY = "cd_order_delete_enabled";

function useOrderDeleteEnabled() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(ORDER_DELETE_KEY) === "1");
  useEffect(() => {
    const handler = () => setEnabled(localStorage.getItem(ORDER_DELETE_KEY) === "1");
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);
  return enabled;
}

function fmtDuration(totalSeconds: number): string {
  if (totalSeconds < 0) totalSeconds = 0;
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function useElapsedSeconds(start: Date | null, end: Date | null, freeze?: boolean): number | null {
  const [secs, setSecs] = useState<number | null>(() => {
    if (!start) return null;
    return Math.floor(((end ?? new Date()).getTime() - start.getTime()) / 1000);
  });
  useEffect(() => {
    if (!start) { setSecs(null); return; }
    if (end) { setSecs(Math.floor((end.getTime() - start.getTime()) / 1000)); return; }
    if (freeze) return;
    const tick = () => setSecs(Math.floor((Date.now() - start.getTime()) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [start?.getTime(), end?.getTime(), freeze]);
  return secs;
}

function ElapsedSince({ createdAt, stoppedAt, freeze }: { createdAt: string; stoppedAt?: string | null; freeze?: boolean }) {
  const start = new Date(createdAt);
  const end = stoppedAt ? new Date(stoppedAt) : null;
  const secs = useElapsedSeconds(start, end, freeze);
  if (secs === null) return null;
  return (
    <span className="text-muted-foreground text-xs whitespace-nowrap font-mono tabular-nums">
      {fmtDuration(secs)} önce
    </span>
  );
}

function OrderTimers({ order }: { order: any }) {
  const acceptedAt = order.acceptedAt ? new Date(order.acceptedAt) : null;
  const departedAt = order.departedAt ? new Date(order.departedAt) : null;
  const deliveredAt = order.deliveredAt ? new Date(order.deliveredAt) : null;

  const prepSecs = useElapsedSeconds(acceptedAt, departedAt);
  const delivSecs = useElapsedSeconds(departedAt, deliveredAt);

  if (!acceptedAt) return null;

  const prepDone = !!departedAt;
  const delivDone = !!deliveredAt;
  const delivStarted = !!departedAt;

  return (
    <div className="flex items-center gap-1">
      <div className={`flex flex-col items-center px-1.5 py-0.5 rounded-md min-w-[46px] ${
        prepDone ? "bg-blue-50 dark:bg-blue-950/40" : "bg-amber-50 dark:bg-amber-950/30"
      }`}>
        <span className="text-[8px] font-bold uppercase tracking-wide leading-none mb-0.5 text-muted-foreground">Haz.</span>
        <span className={`text-[11px] font-mono font-bold tabular-nums leading-none ${
          prepDone ? "text-blue-600 dark:text-blue-400" : "text-amber-600 dark:text-amber-400"
        }`}>
          {prepSecs !== null ? fmtDuration(prepSecs) : "--:--"}
        </span>
      </div>
      <div className={`flex flex-col items-center px-1.5 py-0.5 rounded-md min-w-[46px] ${
        !delivStarted ? "bg-muted/40" : delivDone ? "bg-emerald-50 dark:bg-emerald-950/40" : "bg-orange-50 dark:bg-orange-950/30"
      }`}>
        <span className="text-[8px] font-bold uppercase tracking-wide leading-none mb-0.5 text-muted-foreground">Tes.</span>
        <span className={`text-[11px] font-mono font-bold tabular-nums leading-none ${
          !delivStarted ? "text-muted-foreground/40" : delivDone ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400"
        }`}>
          {!delivStarted ? "--:--" : delivSecs !== null ? fmtDuration(delivSecs) : "--:--"}
        </span>
      </div>
    </div>
  );
}

type FilterStatus = "all" | "pending" | "preparing" | "on-the-way" | "delivered" | "rejected" | "salon_open";

const FILTERS: { value: FilterStatus; label: string }[] = [
  { value: "all", label: "Tümü" },
  { value: "salon_open", label: "🍽 Salon" },
  { value: "pending", label: "Bekliyor" },
  { value: "preparing", label: "Hazırlanıyor" },
  { value: "on-the-way", label: "Yolda" },
  { value: "delivered", label: "Teslim Edildi" },
  { value: "rejected", label: "Reddedildi" },
];

const QUICK_REASONS_REJECT = [
  "Yoğunluk nedeniyle sipariş kabul edilemiyor",
  "Teslimat bölgesi dışında",
  "Ürün stokta yok",
  "Restoran kapandı",
];

const QUICK_REASONS_CANCEL = [
  "Kurye müsait değil",
  "Teslimat aracı arızalandı",
  "Ürün hazırlanamadı",
  "Müşteri isteği ile iptal edildi",
];

type ChatMessage = { id: number; orderId: number; sender: string; text: string; createdAt: string; };

function ChatModal({ orderId, phoneNumber, onClose, onMessagesRead }: {
  orderId: number;
  phoneNumber: string;
  onClose: () => void;
  onMessagesRead: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [closed, setClosed] = useState(false);
  const [closing, setClosing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loadMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}/messages?sender=restaurant`);
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages ?? []);
      setClosed(data.messagingClosed ?? false);
      setLoading(false);
      onMessagesRead();
    } catch {}
  }, [orderId, onMessagesRead]);

  useEffect(() => {
    loadMessages();
    const id = setInterval(loadMessages, 5000);
    return () => clearInterval(id);
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!text.trim() || sending || closed) return;
    setSending(true);
    try {
      await fetch(`/api/orders/${orderId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: "restaurant", text: text.trim() }),
      });
      setText("");
      await loadMessages();
    } finally {
      setSending(false);
    }
  };

  const closeConversation = async () => {
    setClosing(true);
    try {
      await fetch(`/api/orders/${orderId}/messages/close`, { method: "PATCH" });
      setClosed(true);
    } finally {
      setClosing(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm flex flex-col overflow-hidden"
        style={{ height: "min(600px, 85vh)" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card flex-shrink-0">
          <div>
            <p className="font-bold text-sm text-foreground flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-primary" />
              Sipariş #{orderId} — Mesajlar
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{formatPhone(phoneNumber)}</p>
          </div>
          <div className="flex items-center gap-2">
            {!closed && (
              <button
                onClick={closeConversation}
                disabled={closing}
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors flex items-center gap-1.5"
              >
                {closing ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                Sonlandır
              </button>
            )}
            <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
              <MessageCircle className="w-10 h-10 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Henüz mesaj yok.</p>
            </div>
          ) : (
            messages.map(msg => (
              <div key={msg.id} className={`flex ${msg.sender === "restaurant" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[82%] px-3 py-2 rounded-2xl text-sm ${msg.sender === "restaurant" ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-secondary text-foreground rounded-bl-sm"}`}>
                  <p className="leading-snug break-words">{msg.text}</p>
                  <p className={`text-[10px] mt-1 ${msg.sender === "restaurant" ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                    {new Date(msg.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))
          )}
          {closed && (
            <div className="text-center text-xs text-muted-foreground py-3 border-t border-border mt-2">
              Görüşme sonlandırıldı.
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {!closed && (
          <div className="px-4 py-3 border-t border-border flex items-end gap-2 flex-shrink-0">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder="Müşteriye mesaj yazın..."
              rows={2}
              className="flex-1 resize-none rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <button
              onClick={sendMessage}
              disabled={!text.trim() || sending}
              className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function Orders() {
  const { restaurantId } = useRestaurant();
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [rejectModal, setRejectModal] = useState<{ orderId: number; mode: "reject" | "cancel" } | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [previewOrder, setPreviewOrder] = useState<any | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const orderDeleteEnabled = useOrderDeleteEnabled();
  const [editMode, setEditMode] = useState(false);
  const [editAddress, setEditAddress] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editBookAddresses, setEditBookAddresses] = useState<{ label: string; address: string }[]>([]);
  const [paymentChanging, setPaymentChanging] = useState(false);
  const [viewDate, setViewDate] = useState<string>(todayStr());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [callCourierOpen, setCallCourierOpen] = useState(false);
  const [callCourierLoading, setCallCourierLoading] = useState<number | null>(null);
  const [historyDays, setHistoryDays] = useState<{ date: string; total: string; revenue: string }[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [addItemsOpen, setAddItemsOpen] = useState(false);
  const [menuItemsList, setMenuItemsList] = useState<any[]>([]);
  const [pickedItems, setPickedItems] = useState<Record<number, number>>({});
  const [addingItems, setAddingItems] = useState(false);
  const [courierRejectAlert, setCourierRejectAlert] = useState<{
    orderId: number; orderNum: number | null; reason: string | null;
  } | null>(null);
  const [chatOrder, setChatOrder] = useState<{ id: number; phoneNumber: string } | null>(null);
  const [unreadMsgOrderIds, setUnreadMsgOrderIds] = useState<Set<number>>(new Set());
  const [settingDeliveryId, setSettingDeliveryId] = useState<number | null>(null);
  const [settingDiscountId, setSettingDiscountId] = useState<number | null>(null);
  const [messagingEnabled, setMessagingEnabled] = useState(true);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [manualPhone, setManualPhone] = useState("");
  const [manualAddress, setManualAddress] = useState("");
  const [manualAddress2, setManualAddress2] = useState("");
  const [selectedAddrSlot, setSelectedAddrSlot] = useState<1 | 2>(1);
  const [manualPayment, setManualPayment] = useState<"cash" | "card" | "online">("cash");
  const [manualNote, setManualNote] = useState("");
  const [manualScheduledTime, setManualScheduledTime] = useState("");
  const [manualPicked, setManualPicked] = useState<Record<number, number>>({});
  const [manualCart, setManualCart] = useState<{menuItemId: number; name: string; price: number; quantity: number; options?: string[]; note?: string}[]>([]);
  const [manualOptionsModal, setManualOptionsModal] = useState<{item: any; selectedOptions: string[]; quantity: number; note: string} | null>(null);
  const [manualMenuOptions, setManualMenuOptions] = useState<string[]>(() => loadItemOptions());
  const [modalNewOption, setModalNewOption] = useState("");
  const [manualOptionsSearch, setManualOptionsSearch] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Platformlar Modal
  const [platformsOpen, setPlatformsOpen] = useState(false);
  const [platformSelected, setPlatformSelected] = useState<string | null>(null);
  const [platformRefNo, setPlatformRefNo] = useState("");
  const [platformCustomerName, setPlatformCustomerName] = useState("");
  const [platformAddress, setPlatformAddress] = useState("");
  const [platformPhone, setPlatformPhone] = useState("");
  const [platformItems, setPlatformItems] = useState<{name: string; price: string; quantity: number}[]>([{ name: "", price: "", quantity: 1 }]);
  const [platformContactCode, setPlatformContactCode] = useState("");
  const [platformNote, setPlatformNote] = useState("");
  const [platformDiscount, setPlatformDiscount] = useState("");
  const [platformPayment, setPlatformPayment] = useState<"online" | "cash" | "card">("online");
  const [platformSubmitting, setPlatformSubmitting] = useState(false);
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [platformPickedItems, setPlatformPickedItems] = useState<Record<number, number>>({});
  const [platformMenuSearch, setPlatformMenuSearch] = useState("");
  const [manualMenuItems, setManualMenuItems] = useState<any[]>([]);
  const [manualMenuLoading, setManualMenuLoading] = useState(false);
  const [menuSearch, setMenuSearch] = useState("");
  const [menuCategoryFilter, setMenuCategoryFilter] = useState("");
  const [manualCatOrder, setManualCatOrder] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("cd_menu_cat_order") ?? "[]") || []; } catch { return []; }
  });
  const dragCatRef = useRef<string | null>(null);
  const dragOverCatRef = useRef<string | null>(null);
  const [addrSuggestions, setAddrSuggestions] = useState<any[]>([]);
  const [addrDropdownOpen, setAddrDropdownOpen] = useState(false);
  const scheduledPrintTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seenRejectedIds = useRef<Set<number>>(new Set());
  const seenMsgOrderIds = useRef<Set<number>>(new Set());
  const seenAutoApprovedIds = useRef<Set<number>>(new Set());
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const addrDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addrContainerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const couriers = useCouriers();

  const { orders, isLoading, refetch } = useOrdersByDate(viewDate);

  const isToday = viewDate === todayStr();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const searchAddress = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setAddrSuggestions([]); setAddrDropdownOpen(false); return; }
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q + " Sarıçam Adana")}&format=json&addressdetails=1&limit=7&countrycodes=tr`,
        { headers: { "Accept-Language": "tr" } }
      );
      const data = await res.json();
      setAddrSuggestions(data);
      setAddrDropdownOpen(data.length > 0);
    } catch {}
  }, []);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (addrContainerRef.current && !addrContainerRef.current.contains(e.target as Node)) {
        setAddrDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const formatAddrDisplay = (item: any) => {
    const a = item.address ?? {};
    return [a.road, a.house_number, a.neighbourhood || a.suburb || a.quarter, a.city_district || a.district]
      .filter(Boolean).join(", ");
  };

  const formatAddrFill = (item: any) => {
    const a = item.address ?? {};
    const road = a.road ?? "";
    const no = a.house_number ? ` No:${a.house_number}` : "";
    const hood = a.neighbourhood || a.suburb || a.quarter || "";
    const district = a.city_district || a.district || "";
    return [road + no, hood, district].filter(Boolean).join(", ");
  };

  const handleDeleteOrder = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/orders/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast({ title: "Sipariş silindi", description: `#${id} numaralı sipariş kaldırıldı.` });
      refetch();
    } catch {
      toast({ title: "Hata", description: "Sipariş silinemedi.", variant: "destructive" });
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const playAlertSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -6;
      compressor.knee.value = 3;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.15;
      compressor.connect(ctx.destination);
      const play = (freq: number, start: number, dur: number, vol = 0.85) => {
        ["square", "sine"].forEach((type, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(compressor);
          osc.frequency.value = freq;
          osc.type = type as OscillatorType;
          const g = i === 0 ? vol * 0.75 : vol * 0.5;
          gain.gain.setValueAtTime(0, ctx.currentTime + start);
          gain.gain.linearRampToValueAtTime(g, ctx.currentTime + start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
          osc.start(ctx.currentTime + start);
          osc.stop(ctx.currentTime + start + dur + 0.05);
        });
      };
      play(880, 0,    0.35);
      play(1100, 0.2, 0.35);
      play(1320, 0.4, 0.55);
      play(880, 0.85,  0.3);
      play(1100, 1.05, 0.3);
      play(1320, 1.25, 0.5);
      setTimeout(() => ctx.close(), 3000);
    } catch {}
  };

  const playMessageAlertSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const play = (freq: number, start: number, dur: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = "sine";
        gain.gain.setValueAtTime(0, ctx.currentTime + start);
        gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + start + 0.02);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + start + dur);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + dur + 0.05);
      };
      play(1047, 0, 0.12);
      play(1319, 0.15, 0.12);
      play(1047, 0.3, 0.2);
    } catch {}
  };

  useEffect(() => {
    fetch("/api/restaurant-status")
      .then(r => r.json())
      .then(d => setMessagingEnabled(d.messagingEnabled ?? true))
      .catch(() => {});
    const id = setInterval(() => {
      fetch("/api/restaurant-status")
        .then(r => r.json())
        .then(d => setMessagingEnabled(d.messagingEnabled ?? true))
        .catch(() => {});
    }, 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (platformMenuOpen && menuItemsList.length === 0) {
      fetch(`/api/menu-items?restaurantId=${restaurantId}`)
        .then(r => r.json())
        .then(d => setMenuItemsList(Array.isArray(d) ? d : []))
        .catch(() => {});
    }
  }, [platformMenuOpen]);

  useEffect(() => {
    const fetch_ = async () => {
      try {
        const res = await fetch("/api/admin/unread-messages");
        if (!res.ok) return;
        const data = await res.json();
        const orderIds: number[] = [...new Set<number>(data.map((m: any) => m.orderId as number))];
        const newIds = orderIds.filter(id => !seenMsgOrderIds.current.has(id));
        if (newIds.length > 0) {
          playMessageAlertSound();
          newIds.forEach(id => seenMsgOrderIds.current.add(id));
        }
        setUnreadMsgOrderIds(new Set(orderIds));
      } catch {}
    };
    fetch_();
    const id = setInterval(fetch_, 5000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    for (const order of orders) {
      if (
        (order as any).autoApproved &&
        (order.status === "preparing" || order.status === "salon_open") &&
        !seenAutoApprovedIds.current.has(order.id)
      ) {
        seenAutoApprovedIds.current.add(order.id);
        setTimeout(() => printOrder(order), 300);
        toast({ title: `#${(order as any).monthlyNumber ?? order.dailyNumber ?? order.id} otomatik onaylandı`, description: "Yazıcıya gönderildi" });
      }
    }
  }, [orders]);

  useEffect(() => {
    for (const order of orders) {
      if (
        order.pendingCourierRejection &&
        !seenRejectedIds.current.has(order.id)
      ) {
        seenRejectedIds.current.add(order.id);
        playAlertSound();
        setCourierRejectAlert({
          orderId: order.id,
          orderNum: (order as any).monthlyNumber ?? order.dailyNumber ?? order.id,
          reason: order.courierRejectionReason ?? null,
        });
        break;
      }
    }
    // Onaylanmış/reddedilmiş (artık pending olmayan) siparişleri seenRejectedIds'den temizle
    const pendingIds = new Set(orders.filter((o: any) => o.pendingCourierRejection).map((o: any) => o.id));
    seenRejectedIds.current.forEach(id => {
      if (!pendingIds.has(id)) seenRejectedIds.current.delete(id);
    });
  }, [orders]);

  const approveCourierRejection = async (orderId: number) => {
    try {
      await fetch(`/api/orders/${orderId}/approve-courier-rejection`, { method: "PATCH" });
      setCourierRejectAlert(null);
      refetch();
      toast({ title: "Red onaylandı", description: "Sipariş iptal edildi." });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const denyCourierRejection = async (orderId: number) => {
    try {
      await fetch(`/api/orders/${orderId}/deny-courier-rejection`, { method: "PATCH" });
      setCourierRejectAlert(null);
      refetch();
      toast({ title: "Red reddedildi", description: "Sipariş kuryede kalmaya devam ediyor." });
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    }
  };

  const DELIVERY_OPTIONS = [
    { label: "20 dk", value: 20 },
    { label: "30 dk", value: 30 },
    { label: "40 dk", value: 40 },
    { label: "50 dk", value: 50 },
    { label: "1 saat", value: 60 },
  ];

  const setEstimatedDelivery = async (orderId: number, minutes: number | null) => {
    setSettingDeliveryId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/estimated-delivery`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estimatedDeliveryMinutes: minutes }),
      });
      if (!res.ok) throw new Error();
      refetch();
      setSelectedOrder((prev: any) =>
        prev && prev.id === orderId ? { ...prev, estimatedDeliveryMinutes: minutes } : prev
      );
      toast({ title: minutes ? `Tahmini teslimat: ${minutes < 60 ? minutes + " dakika" : "1 saat"}` : "Tahmini süre kaldırıldı" });
    } catch {
      toast({ title: "Hata", description: "Güncellenemedi.", variant: "destructive" });
    } finally {
      setSettingDeliveryId(null);
    }
  };

  const setOrderDiscount = async (orderId: number, discountPercent: number | null) => {
    setSettingDiscountId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/set-discount`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discountPercent }),
      });
      if (!res.ok) throw new Error();
      refetch();
      setSelectedOrder((prev: any) =>
        prev && prev.id === orderId ? { ...prev, discountPercent } : prev
      );
      toast({ title: discountPercent ? `%${discountPercent} indirim uygulandı` : "İndirim kaldırıldı" });
    } catch {
      toast({ title: "Hata", description: "İndirim güncellenemedi.", variant: "destructive" });
    } finally {
      setSettingDiscountId(null);
    }
  };

  const loadHistory = () => {
    setHistoryLoading(true);
    fetch("/api/orders/admin/days")
      .then(r => r.json())
      .then(data => { setHistoryDays(Array.isArray(data) ? data : []); setHistoryLoading(false); })
      .catch(() => setHistoryLoading(false));
  };

  const callCourier = async (courierId: number) => {
    setCallCourierLoading(courierId);
    try {
      await fetch("/api/courier-notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId, message: "Restorana Gidin" }),
      });
      toast({ title: "Bildirim gönderildi", description: "Kuryeye bildirim iletildi" });
      setCallCourierOpen(false);
    } catch {
      toast({ title: "Hata", description: "Bildirim gönderilemedi", variant: "destructive" });
    } finally {
      setCallCourierLoading(null);
    }
  };

  // Telefonsuz/adressiz counter (tezgah) siparişleri sipariş yönetiminde gösterme — raporlarda kalır
  const managedOrders = orders.filter((o: any) =>
    !(o.orderType === "counter" && (!o.phoneNumber || o.phoneNumber === "0000000000"))
  );
  const filteredOrders = filter === "all" ? managedOrders : managedOrders.filter((o: any) => o.status === filter);

  const updateStatus = async (id: number, status: string, rejectionReason?: string) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, ...(rejectionReason ? { rejectionReason } : {}) }),
      });
      if (!res.ok) throw new Error();
      refetch();
      toast({ title: "Sipariş durumu güncellendi." });
    } catch {
      toast({ title: "Hata", description: "Durum güncellenemedi.", variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const assignCourier = async (orderId: number, courierId: number | null) => {
    setAssigningId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/assign-courier`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId }),
      });
      if (!res.ok) throw new Error();
      refetch();
      toast({ title: courierId ? "Kurye atandı" : "Kurye ataması kaldırıldı" });
    } catch {
      toast({ title: "Hata", description: "Kurye atanamadı.", variant: "destructive" });
    } finally {
      setAssigningId(null);
    }
  };

  const changePayment = async (orderId: number, method: "cash" | "card" | "online") => {
    setPaymentChanging(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/payment-method`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-role": "true" },
        body: JSON.stringify({ paymentMethod: method }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setSelectedOrder((prev: any) => prev ? { ...prev, paymentMethod: updated.paymentMethod ?? method } : prev);
      refetch();
      const label = method === "cash" ? "Kapıda Nakit" : method === "card" ? "Kredi Kartı" : "Online Ödeme";
      toast({ title: `Ödeme yöntemi güncellendi: ${label}` });
    } catch {
      toast({ title: "Hata", description: "Ödeme yöntemi değiştirilemedi.", variant: "destructive" });
    } finally {
      setPaymentChanging(false);
    }
  };

  const startEdit = (order: any) => {
    setEditAddress((order as any).deliveryAddress ?? "");
    setEditPrice(String(order.totalPrice ?? ""));
    // Müşterinin kayıtlı adreslerini bul
    const phone = rawPhone(order.phoneNumber ?? "");
    const book = loadAddressBook();
    const customer = book.find(c => rawPhone(c.phone) === phone);
    const addrs: { label: string; address: string }[] = [];
    if (customer?.homeAddress?.trim()) addrs.push({ label: "🏠 Ev", address: customer.homeAddress.trim() });
    if (customer?.workAddress?.trim()) addrs.push({ label: "🏢 İş", address: customer.workAddress.trim() });
    setEditBookAddresses(addrs);
    setEditMode(true);
  };

  const saveEdit = async (orderId: number) => {
    setEditSaving(true);
    try {
      const body: Record<string, unknown> = {};
      if (editAddress.trim()) body.deliveryAddress = editAddress.trim();
      const price = parseFloat(editPrice);
      if (!isNaN(price) && price > 0) body.totalPrice = price;
      const res = await fetch(`/api/orders/${orderId}/edit`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setSelectedOrder((prev: any) => prev ? { ...prev, ...updated } : prev);
      refetch();
      setEditMode(false);
      setEditBookAddresses([]);
      toast({ title: "Sipariş güncellendi" });
    } catch {
      toast({ title: "Hata", description: "Sipariş güncellenemedi.", variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };

  const openAddItemsModal = async (restaurantId: number) => {
    setPickedItems({});
    setAddItemsOpen(true);
    if (menuItemsList.length === 0) {
      const data = await fetch(`/api/menu-items?restaurantId=${restaurantId}`).then(r => r.json()).catch(() => []);
      setMenuItemsList(Array.isArray(data) ? data : []);
    }
  };

  const adjustPick = (menuItemId: number, delta: number) => {
    setPickedItems(prev => {
      const current = prev[menuItemId] ?? 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const { [menuItemId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [menuItemId]: next };
    });
  };

  const submitAddItems = async () => {
    if (!selectedOrder) return;
    const items = menuItemsList
      .filter(m => (pickedItems[m.id] ?? 0) > 0)
      .map(m => ({ menuItemId: m.id, quantity: pickedItems[m.id], name: m.name, price: m.discountedPrice ?? m.price }));
    if (items.length === 0) return;
    setAddingItems(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}/add-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Hata", description: err.error ?? "Ürün eklenemedi.", variant: "destructive" });
        return;
      }
      const updated = await res.json();
      setSelectedOrder((prev: any) => prev ? { ...prev, ...updated } : prev);
      refetch();
      setAddItemsOpen(false);
      toast({ title: "Ürünler eklendi", description: `${items.length} ürün siparişe eklendi.` });
    } catch {
      toast({ title: "Hata", description: "Bağlantı hatası.", variant: "destructive" });
    } finally {
      setAddingItems(false);
    }
  };

  const openManualOrder = async () => {
    setManualPhone("");
    setManualAddress("");
    setManualAddress2("");
    setSelectedAddrSlot(1);
    setManualPayment("cash");
    setManualNote("");
    setManualScheduledTime("");
    setManualPicked({});
    setManualCart([]);
    setManualOrderOpen(true);
    if (manualMenuItems.length === 0) {
      setManualMenuLoading(true);
      const menuData = await fetch(`/api/menu-items?restaurantId=${restaurantId}`).then(r => r.json()).catch(() => []);
      setManualMenuItems(Array.isArray(menuData) ? menuData : []);
      setManualMenuLoading(false);
    }
  };

  const openPlatforms = () => {
    setPlatformSelected(null);
    setPlatformRefNo("");
    setPlatformCustomerName("");
    setPlatformAddress("");
    setPlatformPhone("");
    setPlatformContactCode("");
    setPlatformItems([]);
    setPlatformPickedItems({});
    setPlatformNote("");
    setPlatformPayment("online");
    setPlatformDiscount("");
    setPlatformsOpen(true);
  };

  const submitPlatformOrder = async () => {
    const validItems = platformItems.filter(i => i.name.trim() && parseFloat(i.price) > 0);
    if (!platformAddress.trim()) {
      toast({ title: "Adres zorunlu", description: "Teslimat adresini girin.", variant: "destructive" });
      return;
    }
    if (validItems.length === 0) {
      toast({ title: "Ürün girin", description: "En az bir geçerli ürün satırı olmalıdır.", variant: "destructive" });
      return;
    }
    const items = validItems.map((i, idx) => ({
      menuItemId: -(1000 + idx),
      name: i.name.trim(),
      price: parseFloat(i.price),
      quantity: i.quantity,
    }));
    const rawTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const discountAmt = Math.max(0, Math.min(parseFloat(platformDiscount) || 0, rawTotal));
    const totalPrice = rawTotal - discountAmt;
    const noteStr = [platformSelected ? `[${platformSelected}]` : "", platformRefNo ? `#${platformRefNo}` : "", platformContactCode ? `İletisimKodu:${platformContactCode.trim()}` : "", platformCustomerName ? `Müşteri: ${platformCustomerName}` : "", discountAmt > 0 ? `DISC:${discountAmt}` : "", platformNote].filter(Boolean).join(" ");
    const phone = rawPhone(platformPhone) || "05000000000";
    setPlatformSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: phone,
          restaurantId,
          items,
          deliveryAddress: platformAddress.trim(),
          paymentMethod: platformPayment,
          totalPrice,
          note: noteStr || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Hata", description: err.error ?? "Sipariş oluşturulamadı.", variant: "destructive" });
        return;
      }
      const created = await res.json();
      addAdminCreatedOrder(created.id);
      setPlatformsOpen(false);
      refetch();
      toast({ title: `${platformSelected ?? "Platform"} siparişi eklendi`, description: `#${created.monthlyNumber ?? created.id} · ${formatCurrency(totalPrice)}` });
      setTimeout(() => printOrder(created), 400);
    } catch {
      toast({ title: "Bağlantı hatası", variant: "destructive" });
    } finally {
      setPlatformSubmitting(false);
    }
  };

  const adjustManualPick = (menuItemId: number, delta: number) => {
    setManualPicked(prev => {
      const current = prev[menuItemId] ?? 0;
      const next = Math.max(0, current + delta);
      if (next === 0) { const { [menuItemId]: _, ...rest } = prev; return rest; }
      return { ...prev, [menuItemId]: next };
    });
  };

  const openManualItemModal = (item: any) => {
    setManualMenuOptions(loadItemOptions());
    setModalNewOption("");
    setManualOptionsSearch("");
    setManualOptionsModal({ item, selectedOptions: [], quantity: 1, note: "" });
  };

  const toggleManualOption = (optName: string) => {
    setManualOptionsModal(prev => {
      if (!prev) return prev;
      const has = prev.selectedOptions.includes(optName);
      return { ...prev, selectedOptions: has ? prev.selectedOptions.filter(o => o !== optName) : [...prev.selectedOptions, optName] };
    });
  };

  const addModalOption = () => {
    const trimmed = modalNewOption.trim();
    if (!trimmed) return;
    const updated = loadItemOptions();
    const next = updated.includes(trimmed) ? updated : [...updated, trimmed];
    saveItemOptions(next);
    setManualMenuOptions(next);
    setModalNewOption("");
  };

  const deleteModalOption = (opt: string) => {
    const updated = loadItemOptions();
    const next = updated.filter(o => o !== opt);
    const final = next.length > 0 ? next : updated;
    saveItemOptions(final);
    setManualMenuOptions(final);
    setManualOptionsModal(prev => prev ? { ...prev, selectedOptions: prev.selectedOptions.filter(o => o !== opt) } : prev);
  };

  const confirmManualItemAdd = () => {
    if (!manualOptionsModal) return;
    const { item, selectedOptions, quantity, note } = manualOptionsModal;
    const qty = Math.max(1, quantity);
    const itemNote = note.trim() || undefined;
    const price = item.discountedPrice ?? item.price;
    setManualCart(prev => {
      const idx = prev.findIndex(c => c.menuItemId === item.id && JSON.stringify(c.options ?? []) === JSON.stringify(selectedOptions) && (c.note ?? "") === (itemNote ?? ""));
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [...prev, { menuItemId: item.id, name: item.name, price, quantity: qty, options: selectedOptions.length > 0 ? selectedOptions : undefined, note: itemNote }];
    });
    setManualPicked(prev => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + qty }));
    setManualOptionsModal(null);
  };

  const removeManualCartItem = (idx: number) => {
    setManualCart(prev => {
      const removed = prev[idx];
      const next = prev.filter((_, i) => i !== idx);
      setManualPicked(p => {
        const total = next.filter(c => c.menuItemId === removed.menuItemId).reduce((s, c) => s + c.quantity, 0);
        if (total === 0) { const { [removed.menuItemId]: _, ...rest } = p; return rest; }
        return { ...p, [removed.menuItemId]: total };
      });
      return next;
    });
  };

  const submitManualOrder = async () => {
    const activeAddr = (selectedAddrSlot === 2 ? manualAddress2 : manualAddress).trim();
    if (!rawPhone(manualPhone) || !activeAddr) {
      toast({ title: "Eksik bilgi", description: "Telefon numarası ve adres zorunludur.", variant: "destructive" });
      return;
    }
    if (rawPhone(manualPhone).length !== 11) {
      toast({ title: "Geçersiz telefon", description: "Telefon numarası 11 haneli olmalıdır (05XXXXXXXXX).", variant: "destructive" });
      return;
    }
    const items = manualCart;
    if (items.length === 0) {
      toast({ title: "Ürün seçin", description: "En az bir ürün eklemelisiniz.", variant: "destructive" });
      return;
    }
    const totalPrice = items.reduce((s, i) => s + i.price * i.quantity, 0);
    setManualSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: rawPhone(manualPhone),
          restaurantId,
          items,
          deliveryAddress: (selectedAddrSlot === 2 ? manualAddress2 : manualAddress).trim(),
          paymentMethod: manualPayment,
          totalPrice,
          note: manualNote.trim() || undefined,
          scheduledDeliveryTime: manualScheduledTime || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Hata", description: err.error ?? "Sipariş oluşturulamadı.", variant: "destructive" });
        return;
      }
      const created = await res.json();
      // Bu siparişin ID'si ses uyarısı listesine alınmasın — admin tarafından manuel girildi
      addAdminCreatedOrder(created.id);
      // Telefon → adres eşlemesini localStorage'a kaydet (her iki adresi de)
      try {
        const digits = rawPhone(manualPhone);
        const addr1 = manualAddress.trim();
        const addr2 = manualAddress2.trim();
        if (digits.length === 11 && (addr1 || addr2)) {
          const map = JSON.parse(localStorage.getItem("cd_phone_addr_map") || "{}");
          map[digits] = { addr1, addr2 };
          localStorage.setItem("cd_phone_addr_map", JSON.stringify(map));
          // Adres defterine de kaydet
          upsertAddressBook(digits, addr1, addr2);
        }
      } catch {}
      setMenuSearch("");
      setMenuCategoryFilter("");
      setManualOrderOpen(false);
      refetch();
      const orderLabel = `#${created.monthlyNumber ?? created.id}`;
      // Teslim saatini adisyon için order nesnesine ekle
      const augmented = { ...created, scheduledDeliveryTime: manualScheduledTime || null };
      if (manualScheduledTime) {
        const [h, m] = manualScheduledTime.split(":").map(Number);
        const target = new Date();
        target.setHours(h, m, 0, 0);
        const delay = target.getTime() - Date.now();
        if (delay > 0) {
          const tid = setTimeout(() => printOrder(augmented), delay);
          scheduledPrintTimers.current.push(tid);
          // 20 dakika önce hatırlatma
          const reminderDelay = delay - 20 * 60 * 1000;
          if (reminderDelay > 0) {
            const rtid = setTimeout(() => {
              toast({
                title: `⏰ Saatli Sipariş Hatırlatması`,
                description: `${orderLabel} nolu sipariş ${manualScheduledTime}'da teslim edilecek — 20 dakika kaldı, unutmayın!`,
                variant: "destructive",
              });
            }, reminderDelay);
            scheduledPrintTimers.current.push(rtid);
          }
          toast({ title: `${orderLabel} oluşturuldu`, description: `Yazıcı ${manualScheduledTime}'da otomatik tetiklenecek` });
        } else {
          // Belirtilen saat geçmişse hemen yazdır
          setTimeout(() => printOrder(augmented), 400);
          toast({ title: `${orderLabel} oluşturuldu`, description: "Belirtilen saat geçmişti — hemen yazdırıldı." });
        }
      } else {
        setTimeout(() => printOrder(augmented), 400);
        toast({ title: "Sipariş oluşturuldu", description: `${orderLabel} numaralı sipariş eklendi.` });
      }
      setTimeout(() => setSelectedOrder(created), 300);
    } catch {
      toast({ title: "Hata", description: "Bağlantı hatası.", variant: "destructive" });
    } finally {
      setManualSubmitting(false);
    }
  };

  const openRejectModal = (orderId: number, mode: "reject" | "cancel" = "reject") => {
    setRejectReason("");
    setRejectModal({ orderId, mode });
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const printOrder = (order: any) => {
    const ps = loadPrinterSettings();
    if (!ps.printerEnabled) return;
    const fs = { small: 13, medium: 15, large: 17 }[ps.fontSize] ?? 15;
    const items: { name: string; quantity: number; price: number }[] = order.items ?? [];
    const date = new Date(order.createdAt);
    const dateStr = date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
    const timeStr = date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const fmt = (n: number) => n.toFixed(2).replace(".", ",") + " TL";
    const num = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");

    const rows = items.map(it => {
      const itemNote = (it as any).note;
      const itemOptions = (it as any).options as string[] | undefined;
      const noteHtml = itemNote ? `<tr><td colspan="4" style="font-size:${fs - 2}px;color:#555;padding-left:10px;padding-top:0;font-style:italic">${itemNote}</td></tr>` : "";
      const optsHtml = itemOptions && itemOptions.length > 0 ? `<tr><td colspan="4" style="font-size:${fs - 2}px;color:#555;padding-left:10px;padding-top:0;font-style:italic">${itemOptions.join(", ")}</td></tr>` : "";
      return `<tr>
      <td style="width:38%"><div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${it.name}</div></td>
      <td style="text-align:center;width:12%">${it.quantity}</td>
      <td style="text-align:right;width:25%">${num(it.price)}</td>
      <td style="text-align:right;width:25%">${num(it.price * it.quantity)}</td>
    </tr>${noteHtml}${optsHtml}`;
    }).join("");

    const receiptLogoEnabled = localStorage.getItem("cd_receipt_logo_enabled") === "1";
    const receiptLogoData = receiptLogoEnabled
      ? (localStorage.getItem("cd_receipt_logo") || `${window.location.origin}/cd-receipt-logo.png`)
      : null;

    // Platform notunu parçalara ayır
    const rawNote: string = order.note ?? "";
    const platformMatch = rawNote.match(/^\[([^\]]+)\]/);
    const platformName = platformMatch ? platformMatch[1] : null;
    const contactCodeMatch = rawNote.match(/İletisimKodu:(\S+)/);
    const contactCode = contactCodeMatch ? contactCodeMatch[1] : null;
    const platformDiscountMatch = rawNote.match(/DISC:([\d.]+)/);
    const platformDiscountAmt = platformDiscountMatch ? parseFloat(platformDiscountMatch[1]) : 0;
    const cleanNote = rawNote
      .replace(/^\[[^\]]+\]\s*/, "")
      .replace(/#\S+\s*/, "")
      .replace(/İletisimKodu:\S+\s*/, "")
      .replace(/DISC:\S+\s*/g, "")
      .replace(/Müşteri:\s*\S+(\s+\S+)?\s*/g, "")
      .trim();
    const platformSupportPhone = platformName ? (() => {
      const key = platformName.toLowerCase().includes("yemeksepeti") ? "cd_platform_yemeksepeti_phone"
        : platformName.toLowerCase().includes("trendyol") ? "cd_platform_trendyol_phone"
        : platformName.toLowerCase().includes("getir") ? "cd_platform_getir_phone"
        : null;
      return key ? (localStorage.getItem(key) || "") : "";
    })() : "";

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Adisyon</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Courier New',monospace;font-size:${fs}px;font-weight:600;width:${ps.paperWidth};padding:6mm;color:#000;overflow-x:hidden;word-break:break-word;overflow-wrap:break-word}
  .center{text-align:center}
  .receipt-logo{display:block;margin:0 auto 6px auto;width:70px;height:70px;object-fit:contain}
  .title{font-size:${fs + 8}px;font-weight:900;letter-spacing:2px}
  .subtitle{font-size:${fs}px;font-weight:700;letter-spacing:1px;margin-top:2px}
  .header-addr{font-size:${fs - 1}px;margin-top:2px}
  .header-phone{font-size:${fs}px;font-weight:700;margin-top:3px}
  .divider{border-top:1px dashed #000;margin:6px 0}
  .info{font-size:${fs - 1}px;margin:3px 0}
  table{width:100%;border-collapse:collapse;margin:4px 0;table-layout:fixed}
  td{padding:3px 0;font-size:${fs}px;vertical-align:top;word-break:break-word;overflow-wrap:break-word}
  thead td{white-space:nowrap;word-break:normal;overflow:hidden}
  .total-row td{font-size:${fs + 2}px;font-weight:900;padding-top:6px}
  .address{font-size:${fs - 1}px;margin:4px 0;word-break:break-word;overflow-wrap:break-word}
  .note{font-size:${fs - 1}px;font-style:italic;margin-top:2px;color:#333}
  .payment{font-size:${fs - 1}px;margin-top:2px}
  @media print{@page{margin:0;size:${ps.paperWidth} auto}html,body{height:fit-content!important;overflow:hidden!important}}
</style></head><body>
<div class="center">
  ${receiptLogoData ? `<img src="${receiptLogoData}" class="receipt-logo" alt="logo"/>` : ""}
  <div class="title">${ps.title}</div>
  ${((order as any).orderType === "salon" ? (ps.showDetailsOrdersMgmt !== false) : (ps.showDetailsDelivery !== false)) ? `
  <div class="subtitle">${ps.subtitle}</div>
  <div class="header-addr">${ps.address1}</div>
  <div class="header-addr">${ps.address2}</div>
  <div class="header-phone">${ps.phone}</div>
  ` : ""}
</div>
<div class="divider"></div>
<div class="info">Sipariş No : #${(order as any).monthlyNumber ?? (order as any).dailyNumber ?? order.id}</div>
<div class="info">Tarih      : ${dateStr} ${timeStr}</div>
${(() => {
      const scheduled: string | undefined = (order as any).scheduledDeliveryTime;
      const estMins: number | undefined = (order as any).estimatedDeliveryMinutes;
      if (scheduled) {
        return `<div class="info" style="font-weight:900;font-size:${fs + 1}px;border:1px dashed #000;padding:2px 4px;margin:4px 0">TESLİMAT   : ${scheduled}</div>`;
      } else if (estMins) {
        const base = new Date(order.createdAt);
        base.setMinutes(base.getMinutes() + estMins);
        const hh = String(base.getHours()).padStart(2, "0");
        const mm = String(base.getMinutes()).padStart(2, "0");
        const label = estMins < 60 ? `${estMins} dk` : "1 saat";
        return `<div class="info" style="font-weight:900;font-size:${fs + 1}px;border:1px dashed #000;padding:2px 4px;margin:4px 0">TESLİMAT   : ${hh}:${mm} (${label})</div>`;
      }
      return "";
    })()}
${(order as any).orderType === "salon" ? `<div style="font-size:${fs + 4}px;font-weight:900;letter-spacing:1px;border:2px solid #000;padding:4px 8px;margin:4px 0;text-align:center">MASA ${(order as any).tableNumber ?? "?"}</div>` : `<div class="info">Telefon    : ${formatPhone(order.phoneNumber)}</div>`}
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
${(order as any).discountPercent ? `<table>
<tr class="total-row" style="text-decoration:line-through;opacity:0.5"><td>ARA TOPLAM</td><td style="text-align:right">${fmt(order.totalPrice)}</td></tr>
<tr><td style="font-size:${fs - 1}px">İndirim (%${(order as any).discountPercent})</td><td style="text-align:right;font-size:${fs - 1}px">-${fmt(order.totalPrice * (order as any).discountPercent / 100)}</td></tr>
<tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${fmt(order.totalPrice * (1 - (order as any).discountPercent / 100))}</td></tr>
</table>` : platformDiscountAmt > 0 ? `<table>
<tr class="total-row" style="text-decoration:line-through;opacity:0.5"><td>ARA TOPLAM</td><td style="text-align:right">${fmt(order.totalPrice + platformDiscountAmt)}</td></tr>
<tr><td style="font-size:${fs - 1}px">İndirim</td><td style="text-align:right;font-size:${fs - 1}px">-${fmt(platformDiscountAmt)}</td></tr>
<tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${fmt(order.totalPrice)}</td></tr>
</table>` : `<table><tr class="total-row"><td>TOPLAM</td><td style="text-align:right">${fmt(order.totalPrice)}</td></tr></table>`}
<div class="divider"></div>
${(order as any).orderType === "salon" ? "" : `<div class="address">Adres: ${order.deliveryAddress}</div>`}
<div class="payment">Ödeme: ${order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "online" ? "Online" : "Kredi Kartı"}</div>
${platformName ? `<div class="divider"></div><div style="font-size:${fs - 1}px;font-weight:900;letter-spacing:1px">PLATFORM: ${platformName}</div>${contactCode ? `<div style="font-size:${fs + 1}px;font-weight:900;border:2px dashed #000;padding:3px 6px;margin:4px 0;letter-spacing:2px">İLT. KODU: ${contactCode}</div>` : ""}${platformSupportPhone ? `<div style="font-size:${fs - 1}px;font-weight:700;margin-top:2px">Destek: ${platformSupportPhone}</div>` : ""}` : ""}
${cleanNote ? `<div class="note">Not: ${cleanNote}</div>` : ""}
<div class="divider"></div>
<div class="center" style="font-size:${fs - 1}px;margin-top:4px;margin-bottom:0;padding-bottom:0">${ps.footer}</div>
${(order as any).orderType !== "salon" && order.deliveryAddress ? (() => {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.deliveryAddress)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(mapsUrl)}&size=140x140&margin=4&color=000000&bgcolor=ffffff`;
  return `<div class="divider"></div>
<div class="center" style="margin-top:6px">
  <img src="${qrUrl}" width="110" height="110" style="display:block;margin:0 auto 4px auto" alt="Harita QR"/>
  <div style="font-size:${fs - 2}px;font-weight:700">Kurye Harita QR</div>
  <div style="font-size:${fs - 3}px;color:#555;margin-top:1px">Okutunca adres haritada açılır</div>
</div>`;
})() : ""}
</body></html>`;

    // Remove any leftover print iframe
    const old = document.getElementById("__cd-print-frame");
    if (old) old.remove();

    // Create hidden iframe — avoids popup window, dialog opens in same browser tab
    const iframe = document.createElement("iframe");
    iframe.id = "__cd-print-frame";
    iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:none;opacity:0;";
    document.body.appendChild(iframe);

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    iframe.src = url;

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (_) {}
      URL.revokeObjectURL(url);
      setTimeout(() => iframe.remove(), 3000);
    };
  };

  const handleConfirmReject = async () => {
    if (!rejectModal) return;
    if (!rejectReason.trim()) {
      toast({ title: "Red nedeni gerekli", description: "Lütfen bir red nedeni girin.", variant: "destructive" });
      return;
    }
    setIsRejecting(true);
    await updateStatus(rejectModal.orderId, "rejected", rejectReason.trim());
    setIsRejecting(false);
    setRejectModal(null);
    setRejectReason("");
  };

  return (
    <div className="space-y-8">
      {/* Rejection Reason Modal */}
      <AnimatePresence>
        {rejectModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setRejectModal(null)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-destructive/10 flex items-center justify-center">
                    <XCircle className="w-5 h-5 text-destructive" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">
                      {rejectModal.mode === "cancel" ? "Siparişi İptal Et" : "Siparişi Reddet"}
                    </h2>
                    <p className="text-sm text-muted-foreground">#{rejectModal.orderId} numaralı sipariş</p>
                  </div>
                </div>
                <button
                  onClick={() => setRejectModal(null)}
                  className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <p className="text-sm text-muted-foreground mb-4">
                {rejectModal.mode === "cancel"
                  ? "İptal nedenini müşteriye iletin. Bu mesaj müşteri uygulamasında görüntülenecektir."
                  : "Müşteriye iletilecek red nedenini açıklayın. Bu mesaj müşteri uygulamasında görüntülenecektir."}
              </p>

              {/* Quick reason chips */}
              <div className="flex flex-wrap gap-2 mb-4">
                {(rejectModal.mode === "cancel" ? QUICK_REASONS_CANCEL : QUICK_REASONS_REJECT).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRejectReason(r)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-all font-medium ${
                      rejectReason === r
                        ? "bg-destructive text-white border-destructive"
                        : "border-border text-muted-foreground hover:border-destructive/50 hover:text-foreground"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <textarea
                ref={textareaRef}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Veya özel bir neden yazın..."
                rows={3}
                className="w-full rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-destructive/40 focus:border-destructive/50"
              />

              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => setRejectModal(null)}
                  className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Vazgeç
                </button>
                <button
                  onClick={handleConfirmReject}
                  disabled={isRejecting || !rejectReason.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-destructive text-white text-sm font-bold hover:bg-destructive/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isRejecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                  {rejectModal?.mode === "cancel" ? "Siparişi İptal Et" : "Siparişi Reddet"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Sipariş Yönetimi</h1>
          <div className="flex items-center gap-3 mt-1">
            {isToday ? (
              <div>
                <p className="text-muted-foreground">Bugün — {now.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</p>
                <p className="text-2xl font-bold tabular-nums text-foreground leading-tight">{now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</p>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <p className="text-amber-600 font-semibold">{new Date(viewDate + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</p>
                <button onClick={() => { setViewDate(todayStr()); setSelectedOrder(null); }} className="text-xs bg-primary text-white px-2.5 py-1 rounded-full font-semibold hover:bg-primary/90 transition-colors">Bugüne dön</button>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={openManualOrder}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-sm transition-colors shadow-sm"
          >
            <ClipboardList className="w-4 h-4" />
            Yeni Sipariş
          </button>
          <button
            onClick={openPlatforms}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-violet-300 bg-violet-50 hover:bg-violet-100 text-violet-700 font-semibold text-sm transition-colors dark:border-violet-700 dark:bg-violet-950/40 dark:text-violet-400 dark:hover:bg-violet-900/40"
          >
            <Layers className="w-4 h-4" />
            Platformlar
          </button>
          <button
            onClick={() => { setHistoryOpen(true); loadHistory(); }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-secondary font-semibold text-sm transition-colors"
          >
            <History className="w-4 h-4" />
            Geçmiş Siparişler
          </button>
          <button
            onClick={() => setCallCourierOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-700 font-semibold text-sm transition-colors dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-400 dark:hover:bg-amber-900/40"
          >
            <Bike className="w-4 h-4" />
            Kurye Çağır
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 -mt-4">
        <div />

        <div className="flex flex-wrap items-center gap-2 bg-secondary p-1.5 rounded-xl border border-border">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                filter === f.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              }`}
            >
              {f.label}
              {f.value === "pending" && managedOrders.filter(o => o.status === "pending").length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                  {managedOrders.filter(o => o.status === "pending").length}
                </span>
              )}
              {f.value === "salon_open" && managedOrders.filter((o: any) => o.status === "salon_open").length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-600 text-[10px] text-white font-bold">
                  {managedOrders.filter((o: any) => o.status === "salon_open").length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-14 rounded-xl" />)}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-24 text-center border-2 border-dashed border-border rounded-2xl bg-secondary/20">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-bold text-foreground">Sipariş Bulunamadı</h3>
          <p className="text-muted-foreground mt-1">Bu filtreye uygun sipariş yok.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/40">
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-16">#</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-3">Müşteri / Adres</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-3 w-44">Kurye / Tarih</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-3 w-36">Durum</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-3 w-28">Süre</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-3 py-3 w-28">Toplam</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-16">İşlem</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {filteredOrders.map((order, idx) => {
                  const isSelected = selectedOrder?.id === order.id;
                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                      onClick={() => setSelectedOrder(isSelected ? null : order)}
                      className={`cursor-pointer transition-colors text-sm border-b border-border/40 last:border-b-0 ${
                        isSelected
                          ? "bg-primary/5 border-l-2 border-l-primary"
                          : order.status === "pending"
                          ? "bg-amber-50/40 dark:bg-amber-900/10 hover:bg-amber-50/70 dark:hover:bg-amber-900/20"
                          : "hover:bg-secondary/40"
                      }`}
                    >
                      <td className="px-4 py-3.5 align-middle w-16">
                        <span className="font-bold text-foreground">#{(order as any).monthlyNumber ?? (order as any).dailyNumber ?? order.id}</span>
                        {(() => {
                          const note: string = (order as any).note ?? "";
                          const m = note.match(/^\[([^\]]+)\]/);
                          if (!m) return null;
                          const p = m[1].toLowerCase();
                          if (p.includes("yemeksepeti")) return (
                            <div className="mt-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-red-500 w-fit">
                              <span className="text-white text-[9px] font-black leading-none tracking-tight">YS</span>
                            </div>
                          );
                          if (p.includes("trendyol")) return (
                            <div className="mt-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-orange-500 w-fit">
                              <span className="text-white text-[9px] font-black leading-none tracking-tight">TY</span>
                            </div>
                          );
                          if (p.includes("getir")) return (
                            <div className="mt-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-purple-600 w-fit">
                              <span className="text-white text-[9px] font-black leading-none tracking-tight">GT</span>
                            </div>
                          );
                          return (
                            <div className="mt-1 flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-violet-500 w-fit">
                              <span className="text-white text-[9px] font-black leading-none tracking-tight">PLT</span>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-3.5 align-middle min-w-0 max-w-0">
                        {(order as any).orderType === "salon" ? (
                          <>
                            <p className="font-semibold text-foreground truncate flex items-center gap-1.5">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400">SALON</span>
                              Masa {(order as any).tableNumber}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">{(order as any).waiterName ? `Garson: ${(order as any).waiterName}` : "Garson siparişi"}</p>
                          </>
                        ) : (
                          <>
                            <p className="font-semibold text-foreground truncate">{formatPhone(order.phoneNumber)}</p>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">{(order as any).deliveryAddress}</p>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-3.5 align-middle w-44">
                        {((order as any).courierFirstName || (order as any).courierName) && (
                          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 mb-0.5">
                            <span>🛵</span>
                            <span className="truncate max-w-[120px]">
                              {(order as any).courierFirstName
                                ? `${(order as any).courierFirstName} ${(order as any).courierLastName}`
                                : (order as any).courierName}
                            </span>
                          </p>
                        )}
                        <ElapsedSince createdAt={order.createdAt} stoppedAt={(order as any).deliveredAt ?? (order as any).rejectedAt} freeze={order.status === "delivered" || order.status === "rejected"} />
                      </td>
                      <td className="px-3 py-3.5 align-middle w-36">
                        <StatusBadge status={order.status} />
                        {(order as any).pendingCourierRejection && (
                          <span className="mt-1 inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 animate-pulse">
                            ⚠ Red Bekl.
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 align-middle w-28">
                        <OrderTimers order={order} />
                      </td>
                      <td className="px-3 py-3.5 align-middle w-28 text-right">
                        {(order as any).discountPercent ? (
                          <div className="flex flex-col items-end">
                            <span className="text-xs text-muted-foreground line-through">{formatCurrency(order.totalPrice)}</span>
                            <span className="font-bold text-emerald-600">{formatCurrency(order.totalPrice * (1 - (order as any).discountPercent / 100))}</span>
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-1 rounded">%{(order as any).discountPercent}</span>
                          </div>
                        ) : (
                          <span className="font-bold text-foreground">{formatCurrency(order.totalPrice)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-middle w-24" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-end items-center gap-1.5">
                          {messagingEnabled && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (chatOrder?.id === order.id) {
                                  setChatOrder(null);
                                } else {
                                  setChatOrder({ id: order.id, phoneNumber: order.phoneNumber });
                                  seenMsgOrderIds.current.add(order.id);
                                  setUnreadMsgOrderIds(prev => { const n = new Set(prev); n.delete(order.id); return n; });
                                }
                              }}
                              title={chatOrder?.id === order.id ? "Mesajları Kapat" : "Mesajlar"}
                              className={`relative w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${chatOrder?.id === order.id ? "border-primary bg-primary/10 text-primary" : unreadMsgOrderIds.has(order.id) ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50 text-muted-foreground hover:bg-orange-500/10 hover:border-orange-300 hover:text-orange-600"}`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              {unreadMsgOrderIds.has(order.id) && chatOrder?.id !== order.id && (
                                <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-primary text-[8px] text-primary-foreground font-bold flex items-center justify-center animate-pulse">!</span>
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => setPreviewOrder(order)}
                            title="Önizle & Yazdır"
                            className="w-8 h-8 rounded-lg border border-border bg-secondary/50 hover:bg-orange-500/10 hover:border-orange-300 hover:text-orange-600 flex items-center justify-center transition-colors text-muted-foreground"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {orderDeleteEnabled && (confirmDeleteId === order.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleDeleteOrder(order.id)}
                                disabled={deletingId === order.id}
                                className="h-8 px-2 rounded-lg border border-red-400 bg-red-500 hover:bg-red-600 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                              >
                                {deletingId === order.id ? <Loader2 className="w-3 h-3 animate-spin" /> : "Evet"}
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(null)}
                                className="w-8 h-8 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-muted-foreground flex items-center justify-center transition-colors text-xs font-bold"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setConfirmDeleteId(order.id)}
                              title="Siparişi Sil"
                              className="w-8 h-8 rounded-lg border border-border bg-secondary/50 hover:bg-red-500/10 hover:border-red-300 hover:text-red-600 flex items-center justify-center transition-colors text-muted-foreground"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      )}

      {/* Order Detail Side Panel */}
      <AnimatePresence>
        {selectedOrder && (() => {
          const order = orders.find(o => o.id === selectedOrder.id) ?? selectedOrder;
          const isThisUpdating = updatingId === order.id;
          return (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
                onClick={() => { setSelectedOrder(null); setEditMode(false); }}
              />
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="fixed right-0 top-0 h-full w-full max-w-md z-50 bg-card border-l border-border shadow-2xl overflow-y-auto flex flex-col"
              >
                {/* Panel Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border sticky top-0 bg-card z-10">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Sipariş #{order.id}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {messagingEnabled && (
                      <button
                        onClick={() => {
                          if (chatOrder?.id === order.id) {
                            setChatOrder(null);
                          } else {
                            setChatOrder({ id: order.id, phoneNumber: order.phoneNumber });
                            seenMsgOrderIds.current.add(order.id);
                            setUnreadMsgOrderIds(prev => { const n = new Set(prev); n.delete(order.id); return n; });
                          }
                        }}
                        title={chatOrder?.id === order.id ? "Mesajları Kapat" : "Mesajlar"}
                        className={`relative w-9 h-9 rounded-xl border flex items-center justify-center transition-colors ${chatOrder?.id === order.id ? "border-primary bg-primary/10 text-primary" : unreadMsgOrderIds.has(order.id) ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"}`}
                      >
                        <MessageCircle className="w-4 h-4" />
                        {unreadMsgOrderIds.has(order.id) && chatOrder?.id !== order.id && (
                          <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary text-[9px] text-primary-foreground font-bold flex items-center justify-center animate-pulse">!</span>
                        )}
                      </button>
                    )}
                    <button onClick={() => setPreviewOrder(order)} title="Önizle & Yazdır" className="w-9 h-9 rounded-xl border border-border bg-secondary/50 hover:bg-orange-500/10 hover:border-orange-300 hover:text-orange-600 flex items-center justify-center transition-colors text-muted-foreground">
                      <Printer className="w-4 h-4" />
                    </button>
                    <StatusBadge status={order.status} />
                    <button onClick={() => { setSelectedOrder(null); setEditMode(false); }} className="w-9 h-9 rounded-xl hover:bg-secondary flex items-center justify-center transition-colors ml-1">
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-5 p-6">

                  {/* Discount Buttons — Top */}
                  {order.status !== "delivered" && order.status !== "rejected" && <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-3 border border-emerald-200 dark:border-emerald-800/50">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide">İndirim Belirle</span>
                      {(order as any).discountPercent && (
                        <button
                          onClick={() => setOrderDiscount(order.id, null)}
                          disabled={settingDiscountId === order.id}
                          className="text-xs font-semibold text-red-500 hover:text-red-700 transition-colors flex items-center gap-1"
                          title="İndirimi Kaldır"
                        >
                          <X className="w-3 h-3" /> Kaldır
                        </button>
                      )}
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {[10, 20, 30, 40, 50].map(pct => (
                        <button
                          key={pct}
                          onClick={() => setOrderDiscount(order.id, (order as any).discountPercent === pct ? null : pct)}
                          disabled={settingDiscountId === order.id}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all disabled:opacity-60 ${
                            (order as any).discountPercent === pct
                              ? "bg-emerald-500 border-emerald-500 text-white shadow-sm"
                              : "bg-white dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500 hover:border-emerald-500 hover:text-white"
                          }`}
                        >
                          %{pct}
                        </button>
                      ))}
                    </div>
                    {(order as any).discountPercent && (
                      <div className="mt-2 pt-2 border-t border-emerald-200 dark:border-emerald-800/50 flex items-center justify-between">
                        <span className="text-xs text-muted-foreground line-through">{formatCurrency(order.totalPrice)}</span>
                        <span className="text-sm font-black text-emerald-600">
                          {formatCurrency(order.totalPrice * (1 - (order as any).discountPercent / 100))}
                          <span className="ml-1 text-xs font-bold">(%{(order as any).discountPercent} İndirim)</span>
                        </span>
                      </div>
                    )}
                  </div>}

                  {/* Rejection Reason Banner */}
                  {order.status === "rejected" && (order as any).rejectionReason && (
                    <div className="flex items-start gap-3 bg-destructive/5 border border-destructive/20 rounded-xl p-3">
                      <XCircle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-destructive/70 uppercase mb-1">Red Nedeni</p>
                        <p className="text-sm text-destructive font-medium">{(order as any).rejectionReason}</p>
                      </div>
                    </div>
                  )}

                  {/* Info */}
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Phone className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase">Telefon</p>
                        <p className="text-sm font-semibold mt-0.5">{formatPhone(order.phoneNumber)}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase">Adres</p>
                        {editMode ? (
                          <div className="mt-1 space-y-2">
                            {editBookAddresses.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Kayıtlı Adresler</p>
                                <div className="flex flex-wrap gap-2">
                                  {editBookAddresses.map((a, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => setEditAddress(a.address)}
                                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                                        editAddress === a.address
                                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                          : "bg-secondary/60 text-foreground border-border hover:border-primary/50 hover:bg-primary/5"
                                      }`}
                                    >
                                      <span>{a.label}</span>
                                    </button>
                                  ))}
                                </div>
                                {editBookAddresses.some(a => a.address === editAddress) && (
                                  <p className="text-[11px] text-muted-foreground leading-snug px-1">{editAddress}</p>
                                )}
                                <p className="text-[10px] text-muted-foreground">Farklı adres için aşağıya yazın</p>
                              </div>
                            )}
                            <textarea
                              value={editAddress}
                              onChange={e => setEditAddress(e.target.value)}
                              rows={3}
                              placeholder="Teslimat adresi..."
                              className="w-full text-sm border border-primary/50 rounded-lg px-3 py-2 bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                            />
                          </div>
                        ) : (
                          <p className="text-sm font-medium mt-0.5 leading-snug">{(order as any).deliveryAddress}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <CreditCard className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase mb-1.5">Ödeme</p>
                        {order.status !== "delivered" && order.status !== "rejected" ? (
                          <div className="flex gap-1.5 flex-wrap">
                            {(["cash", "card", "online"] as const).map((m) => {
                              const labels = { cash: "Kapıda Nakit", card: "Kredi Kartı", online: "Online Ödeme" };
                              const active = order.paymentMethod === m;
                              return (
                                <button
                                  key={m}
                                  disabled={paymentChanging}
                                  onClick={() => !active && changePayment(order.id, m)}
                                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                                    active
                                      ? m === "cash" ? "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700"
                                        : m === "card" ? "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-700"
                                        : "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-400 border-purple-300 dark:border-purple-700"
                                      : "bg-secondary/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                                  } ${paymentChanging && !active ? "opacity-50 cursor-not-allowed" : active ? "cursor-default" : "cursor-pointer"}`}
                                >
                                  {paymentChanging && !active ? "..." : labels[m]}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="text-sm font-semibold">{order.paymentMethod === 'cash' ? 'Kapıda Nakit' : order.paymentMethod === 'online' ? 'Online Ödeme' : 'Kredi Kartı'}</p>
                        )}
                      </div>
                    </div>
                    {order.note && (
                      <div className="flex items-start gap-3">
                        <MessageSquare className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-amber-600/70 dark:text-amber-500/70 uppercase">Müşteri Notu</p>
                          <p className="text-sm font-medium mt-0.5 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 p-2 rounded-lg border border-amber-200/50 dark:border-amber-500/20">{order.note}</p>
                        </div>
                      </div>
                    )}
                    {(order as any).adminUpdated && (
                      <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2">
                        <Check className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">Admin tarafından güncellendi</p>
                      </div>
                    )}
                    {/* Edit / Save / Cancel */}
                    {(order.status === "delivered" || order.status === "rejected") ? (
                      <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-lg px-3 py-2">
                        <Lock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                        <p className="text-xs text-muted-foreground font-medium">
                          {order.status === "delivered" ? "Teslim edilmiş sipariş düzenlenemez" : "İptal edilmiş sipariş düzenlenemez"}
                        </p>
                      </div>
                    ) : editMode ? (
                      <div className="flex gap-2 mt-1">
                        <button
                          onClick={() => setEditMode(false)}
                          disabled={editSaving}
                          className="flex-1 py-2 text-sm font-semibold rounded-lg border border-border hover:bg-secondary transition-colors"
                        >
                          İptal
                        </button>
                        <button
                          onClick={() => saveEdit(order.id)}
                          disabled={editSaving}
                          className="flex-1 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center justify-center gap-1.5"
                        >
                          {editSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                          Güncelle
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEdit(order)}
                        className="w-full flex items-center justify-center gap-2 py-2 text-sm font-semibold rounded-lg border border-border hover:bg-secondary hover:border-primary/40 hover:text-primary transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Adres & Fiyat Düzenle
                      </button>
                    )}
                  </div>

                  {/* Items */}
                  <div className="bg-secondary/30 rounded-xl p-4 border border-border/50">
                    <p className="text-xs font-bold text-muted-foreground uppercase mb-3">Sipariş İçeriği</p>
                    <ul className="space-y-2">
                      {order.items?.map((item: any, i: number) => (
                        <li key={i} className="flex justify-between items-center text-sm">
                          <span className="font-medium"><span className="text-primary mr-2">{item.quantity}x</span> {item.name}</span>
                          <span className="text-muted-foreground">{formatCurrency(item.price * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-4 pt-3 border-t border-border flex justify-between items-center">
                      <span className="font-bold text-foreground">Toplam Tutar</span>
                      {editMode ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={editPrice}
                            onChange={e => setEditPrice(e.target.value)}
                            step="0.01"
                            min="0"
                            className="w-28 text-right text-base font-bold border border-primary/50 rounded-lg px-2 py-1 bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                          <span className="text-sm text-muted-foreground">₺</span>
                        </div>
                      ) : (
                        <span className={`text-xl font-bold ${(order as any).discountPercent ? "line-through text-muted-foreground text-base" : "text-primary"}`}>{formatCurrency(order.totalPrice)}</span>
                      )}
                    </div>
                    {!editMode && (order as any).discountPercent && (
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-sm font-semibold text-emerald-600">İndirimli Toplam <span className="text-xs font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded-full">%{(order as any).discountPercent}</span></span>
                        <span className="text-xl font-bold text-emerald-600">{formatCurrency(order.totalPrice * (1 - (order as any).discountPercent / 100))}</span>
                      </div>
                    )}
                    {order.status !== "delivered" && order.status !== "rejected" && (
                      <button
                        onClick={() => openAddItemsModal(order.restaurantId)}
                        className="mt-3 w-full flex items-center justify-center gap-2 py-2 text-sm font-semibold rounded-lg border border-dashed border-primary/40 text-primary hover:bg-primary/5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Ürün Ekle
                      </button>
                    )}
                  </div>

                  {/* Courier Assignment */}
                  {(order.status === "preparing" || order.status === "on-the-way") && (
                    <div className="flex items-center gap-3 bg-secondary/40 rounded-xl px-4 py-3 border border-border/50">
                      <Bike className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-muted-foreground uppercase mb-1">Kurye</p>
                        {(order as any).courierFirstName ? (
                          <p className="text-sm font-semibold text-foreground">
                            {(order as any).courierFirstName} {(order as any).courierLastName}
                            <span className="text-muted-foreground font-normal ml-2">· {(order as any).courierPhone}</span>
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground italic">Kurye atanmadı</p>
                        )}
                      </div>
                      <div className="relative flex-shrink-0">
                        <select
                          value={(order as any).courierId ?? ""}
                          onChange={e => assignCourier(order.id, e.target.value ? Number(e.target.value) : null)}
                          disabled={assigningId === order.id}
                          className="text-xs font-semibold border border-border rounded-lg px-3 py-1.5 bg-background appearance-none pr-7 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/50"
                        >
                          <option value="">— Atama yok</option>
                          {couriers.filter(c => c.isActive).map(c => (
                            <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
                          ))}
                        </select>
                        {assigningId === order.id && (
                          <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 animate-spin text-muted-foreground" />
                        )}
                      </div>
                    </div>
                  )}

                  {(order.status === "delivered" || order.status === "rejected") && ((order as any).courierFirstName || (order as any).courierName) && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Bike className="w-3.5 h-3.5" />
                      <span>Kurye: <span className="font-semibold text-foreground">
                        {(order as any).courierFirstName
                          ? `${(order as any).courierFirstName} ${(order as any).courierLastName}`
                          : (order as any).courierName}
                      </span></span>
                    </div>
                  )}

                  {/* Pending Courier Rejection Notice */}
                  {(order as any).pendingCourierRejection && (
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded-xl p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 animate-pulse" />
                        <p className="text-sm font-bold text-amber-700 dark:text-amber-400">Kurye Red Talebinde Bulundu</p>
                      </div>
                      {(order as any).courierRejectionReason && (
                        <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 rounded-lg px-3 py-2">
                          Neden: {(order as any).courierRejectionReason}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => denyCourierRejection(order.id)}
                          className="flex-1 py-2 text-xs font-semibold rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-100 transition-colors"
                        >
                          Kuryede Kalsın
                        </button>
                        <button
                          onClick={() => approveCourierRejection(order.id)}
                          className="flex-1 py-2 text-xs font-bold rounded-lg bg-destructive text-white hover:bg-red-600 transition-colors"
                        >
                          Siparişi İptal Et
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Estimated Delivery Time */}
                  {order.status !== "delivered" && order.status !== "rejected" && (
                    <div className="bg-secondary/40 rounded-xl p-3 border border-border/50 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Timer className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-xs font-bold text-muted-foreground uppercase">Tahmini Teslimat</span>
                        </div>
                        {(order as any).estimatedDeliveryMinutes && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                              {(order as any).estimatedDeliveryMinutes < 60
                                ? `${(order as any).estimatedDeliveryMinutes} dk`
                                : "1 saat"
                              }
                            </span>
                            <button
                              onClick={() => setEstimatedDelivery(order.id, null)}
                              disabled={settingDeliveryId === order.id}
                              className="text-muted-foreground hover:text-destructive transition-colors"
                              title="Kaldır"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {DELIVERY_OPTIONS.map(opt => (
                          <button
                            key={opt.value}
                            onClick={() => setEstimatedDelivery(order.id, opt.value)}
                            disabled={settingDeliveryId === order.id}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all disabled:opacity-60 ${
                              (order as any).estimatedDeliveryMinutes === opt.value
                                ? "bg-emerald-500 border-emerald-500 text-white shadow-sm"
                                : "bg-background border-border text-foreground hover:border-emerald-400 hover:text-emerald-600"
                            }`}
                          >
                            {settingDeliveryId === order.id && (order as any).estimatedDeliveryMinutes !== opt.value
                              ? opt.label
                              : opt.label
                            }
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto pt-2 flex gap-3">
                    {order.status === "pending" && (
                      <>
                        <button
                          onClick={() => {
                            if ((order as any).orderType === "salon") {
                              printOrder(order);
                            }
                            updateStatus(order.id, "preparing");
                          }}
                          disabled={isThisUpdating}
                          className="flex-1 py-3 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-amber-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center gap-2"
                        >
                          {isThisUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                            <>
                              {(order as any).orderType === "salon" && <Printer className="w-4 h-4" />}
                              {(order as any).orderType === "salon" ? "Onayla & Yazdır" : "Hazırlamaya Başla"}
                            </>
                          )}
                        </button>
                        <button onClick={() => openRejectModal(order.id)} disabled={isThisUpdating} className="py-3 px-5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 hover:border-destructive rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2">
                          <XCircle className="w-4 h-4" /> Reddet
                        </button>
                      </>
                    )}
                    {order.status === "preparing" && (
                      <>
                        <button onClick={() => updateStatus(order.id, "on-the-way")} disabled={isThisUpdating} className="flex-1 py-3 px-4 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center">
                          {isThisUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Yola Çıktı"}
                        </button>
                        <button onClick={() => openRejectModal(order.id, "cancel")} disabled={isThisUpdating} className="py-3 px-5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 hover:border-destructive rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2">
                          <XCircle className="w-4 h-4" /> İptal Et
                        </button>
                      </>
                    )}
                    {order.status === "salon_open" && (
                      <>
                        <button onClick={() => printOrder(order)} className="py-3 px-4 border border-border bg-secondary/50 hover:bg-orange-500/10 hover:border-orange-300 hover:text-orange-600 text-foreground rounded-xl font-bold transition-all active:scale-[0.98] flex items-center gap-2">
                          <Printer className="w-4 h-4" /> Yazdır
                        </button>
                        <button onClick={() => updateStatus(order.id, "delivered")} disabled={isThisUpdating} className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center">
                          {isThisUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Masa Kapat"}
                        </button>
                        <button onClick={() => openRejectModal(order.id, "cancel")} disabled={isThisUpdating} className="py-3 px-5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 hover:border-destructive rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2">
                          <XCircle className="w-4 h-4" /> İptal
                        </button>
                      </>
                    )}
                    {order.status === "on-the-way" && (
                      <>
                        <button onClick={() => updateStatus(order.id, "delivered")} disabled={isThisUpdating} className="flex-1 py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center">
                          {isThisUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Teslim Edildi"}
                        </button>
                        <button onClick={() => openRejectModal(order.id, "cancel")} disabled={isThisUpdating} className="py-3 px-5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 hover:border-destructive rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-70 flex items-center gap-2">
                          <XCircle className="w-4 h-4" /> İptal Et
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          );
        })()}
      </AnimatePresence>

      {/* Kurye Çağır Modalı */}
      <AnimatePresence>
        {callCourierOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={(e) => e.target === e.currentTarget && setCallCourierOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-sm p-6"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                    <Bike className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Kurye Çağır</h2>
                    <p className="text-sm text-muted-foreground">Kurye paneline "Restorana Gidin" bildirimi gönderilir</p>
                  </div>
                </div>
                <button
                  onClick={() => setCallCourierOpen(false)}
                  className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div className="space-y-2">
                {couriers.filter(c => c.isActive).length === 0 && (
                  <p className="text-center text-sm text-muted-foreground py-4">Aktif kurye bulunamadı</p>
                )}
                {couriers.filter(c => c.isActive).map(courier => (
                  <button
                    key={courier.id}
                    onClick={() => callCourier(courier.id)}
                    disabled={callCourierLoading !== null}
                    className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-border hover:bg-amber-50 hover:border-amber-300 dark:hover:bg-amber-950/30 dark:hover:border-amber-700 transition-all text-left group disabled:opacity-60"
                  >
                    <div className="w-9 h-9 rounded-xl bg-secondary group-hover:bg-amber-100 dark:group-hover:bg-amber-900/40 flex items-center justify-center transition-colors flex-shrink-0">
                      {callCourierLoading === courier.id ? (
                        <Loader2 className="w-4 h-4 text-amber-600 animate-spin" />
                      ) : (
                        <Bike className="w-4 h-4 text-muted-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors" />
                      )}
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-foreground">{courier.firstName} {courier.lastName}</p>
                      <p className="text-xs text-muted-foreground">{courier.phone}</p>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* History Modal */}
      <AnimatePresence>
        {historyOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
            onClick={() => setHistoryOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              onClick={e => e.stopPropagation()}
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                <div className="flex items-center gap-3">
                  <History className="w-5 h-5 text-primary" />
                  <span className="font-bold text-foreground text-base">Geçmiş Siparişler</span>
                </div>
                <button onClick={() => setHistoryOpen(false)} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              {/* Tarih seçici */}
              <div className="px-5 py-3 border-b border-border/60 bg-secondary/20">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Tarihe Git</label>
                <input
                  type="date"
                  max={todayStr()}
                  defaultValue={viewDate ?? todayStr()}
                  onChange={e => {
                    const val = e.target.value;
                    if (val) { setViewDate(val); setSelectedOrder(null); setHistoryOpen(false); }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
                />
              </div>
              <div className="max-h-[60vh] overflow-y-auto">
                {historyLoading ? (
                  <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
                ) : historyDays.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground text-sm">Geçmiş sipariş bulunamadı.</div>
                ) : (
                  historyDays.map(day => {
                    const label = new Date(day.date + "T12:00:00").toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
                    const isActive = viewDate === day.date;
                    const isCurrentDay = day.date === todayStr();
                    return (
                      <button
                        key={day.date}
                        onClick={() => { setViewDate(day.date); setSelectedOrder(null); setHistoryOpen(false); }}
                        className={`w-full flex items-center justify-between px-5 py-4 border-b border-border/50 hover:bg-secondary/50 transition-colors ${isActive ? "bg-primary/5 border-l-2 border-l-primary" : ""}`}
                      >
                        <div className="text-left">
                          <p className="font-semibold text-foreground text-sm">{isCurrentDay ? "Bugün" : label}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{day.total} sipariş · {Number(day.revenue ?? 0).toFixed(0)} TL</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Modal */}
      <AnimatePresence>
        {chatOrder && (
          <ChatModal
            orderId={chatOrder.id}
            phoneNumber={chatOrder.phoneNumber}
            onClose={() => setChatOrder(null)}
            onMessagesRead={() => {
              setUnreadMsgOrderIds(prev => { const n = new Set(prev); n.delete(chatOrder.id); return n; });
              seenMsgOrderIds.current.add(chatOrder.id);
            }}
          />
        )}
      </AnimatePresence>

      {/* Receipt Preview Modal */}
      <AnimatePresence>
        {previewOrder && (() => {
          const o = previewOrder;
          const items: { name: string; quantity: number; price: number }[] = o.items ?? [];
          const date = new Date(o.createdAt);
          const dateStr = date.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
          const timeStr = date.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
          const fmtNum = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",");
          const fmtTL = (n: number) => n.toFixed(2).replace(".", ",") + " TL";
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
              onClick={() => setPreviewOrder(null)}
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                onClick={e => e.stopPropagation()}
                className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                  <span className="font-bold text-gray-800 text-base">Adisyon Ön İzleme</span>
                  <button onClick={() => setPreviewOrder(null)} className="text-gray-400 hover:text-gray-700 transition-colors">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Receipt Content */}
                <div className="px-6 py-4 font-mono text-[12px] text-black bg-white">
                  <div className="text-center mb-2">
                    <div className="text-[20px] font-black tracking-widest">ÇD DÖNER</div>
                    <div className="text-[11px] font-bold tracking-wide">SARIÇAM MERKEZ</div>
                  </div>
                  <hr className="border-dashed border-black my-2" />
                  <div className="text-[11px] space-y-0.5">
                    <div>Sipariş No : #{(o as any).monthlyNumber ?? (o as any).dailyNumber ?? o.id}</div>
                    <div>Tarih      : {dateStr} {timeStr}</div>
                    <div>Telefon    : {formatPhone(o.phoneNumber)}</div>
                  </div>
                  <hr className="border-dashed border-black my-2" />
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr>
                        <td className="font-bold w-[38%]">Ürün</td>
                        <td className="font-bold text-center w-[12%]">Adet</td>
                        <td className="font-bold text-right w-[25%]">Fiyat</td>
                        <td className="font-bold text-right w-[25%]">Toplam</td>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, i) => (
                        <tr key={i}>
                          <td className="py-0.5">{it.name}</td>
                          <td className="text-center py-0.5">{it.quantity}</td>
                          <td className="text-right py-0.5">{fmtNum(it.price)}</td>
                          <td className="text-right py-0.5">{fmtNum(it.price * it.quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <hr className="border-dashed border-black my-2" />
                  {(o as any).discountPercent ? (
                    <>
                      <div className="flex justify-between text-[11px] opacity-50 line-through">
                        <span>ARA TOPLAM</span>
                        <span>{fmtTL(o.totalPrice)}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span>İndirim (%{(o as any).discountPercent})</span>
                        <span>-{fmtTL(o.totalPrice * (o as any).discountPercent / 100)}</span>
                      </div>
                      <div className="flex justify-between font-black text-[13px] mt-1">
                        <span>TOPLAM</span>
                        <span>{fmtTL(o.totalPrice * (1 - (o as any).discountPercent / 100))}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between font-black text-[13px]">
                      <span>TOPLAM</span>
                      <span>{fmtTL(o.totalPrice)}</span>
                    </div>
                  )}
                  <hr className="border-dashed border-black my-2" />
                  <div className="text-[10px] space-y-0.5">
                    <div>Adres: {o.deliveryAddress}</div>
                    <div>Ödeme: {o.paymentMethod === "cash" ? "Kapıda Nakit" : o.paymentMethod === "online" ? "Online Ödeme" : "Kredi Kartı"}</div>
                    {o.note && <div className="italic text-gray-600">Not: {o.note}</div>}
                  </div>
                  <hr className="border-dashed border-black my-2" />
                  <div className="text-center text-[10px] text-gray-500">Afiyet olsun!</div>
                </div>

                {/* Modal Footer */}
                <div className="flex gap-2 px-5 py-4 border-t border-gray-100">
                  <button
                    onClick={() => setPreviewOrder(null)}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold text-sm hover:bg-gray-50 transition-colors"
                  >
                    Kapat
                  </button>
                  <button
                    onClick={() => { printOrder(o); setPreviewOrder(null); }}
                    className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <Printer className="w-4 h-4" />
                    Yazdır
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Courier Reject Alert Modal */}
      <AnimatePresence>
        {courierRejectAlert && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="fixed inset-0 z-[61] flex items-center justify-center p-4"
            >
              <div className="bg-card w-full max-w-sm rounded-3xl border border-border shadow-2xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-amber-100 dark:bg-amber-900/30 rounded-2xl flex items-center justify-center flex-shrink-0 animate-pulse">
                    <AlertTriangle className="w-6 h-6 text-amber-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-lg">Kurye Red Talep Etti</h3>
                    <p className="text-sm text-muted-foreground">
                      #{courierRejectAlert.orderNum} numaralı sipariş
                    </p>
                  </div>
                </div>

                {courierRejectAlert.reason && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 mb-4">
                    <p className="text-xs font-bold text-amber-600 uppercase mb-1">Red Nedeni</p>
                    <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">
                      {courierRejectAlert.reason}
                    </p>
                  </div>
                )}

                <p className="text-sm text-muted-foreground mb-5">
                  Kurye bu siparişi reddetmek istiyor. Reddi onaylarsanız sipariş <strong>iptal edilir</strong>. Reddederseniz sipariş kuryede kalmaya devam eder.
                </p>

                <div className="flex gap-3">
                  <button
                    onClick={() => denyCourierRejection(courierRejectAlert.orderId)}
                    className="flex-1 py-3 font-semibold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
                  >
                    Kuryede Kalsın
                  </button>
                  <button
                    onClick={() => approveCourierRejection(courierRejectAlert.orderId)}
                    className="flex-1 py-3 font-bold rounded-xl bg-destructive text-white hover:bg-red-600 transition-colors flex items-center justify-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    Siparişi İptal Et
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Manual Order Modal */}
      <AnimatePresence>
        {manualOrderOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { if (!manualSubmitting) { setManualOrderOpen(false); setMenuSearch(""); setMenuCategoryFilter(""); } }}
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
                style={{ maxWidth: 1080, maxHeight: "88vh", pointerEvents: "auto" }}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-border flex-shrink-0">
                  <div className="flex items-center gap-2.5">
                    <ClipboardList className="w-4.5 h-4.5 text-primary" />
                    <h3 className="font-bold text-foreground">Yeni Sipariş</h3>
                  </div>
                  <button
                    onClick={() => { if (!manualSubmitting) { setManualOrderOpen(false); setMenuSearch(""); setMenuCategoryFilter(""); } }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>

                {/* Body: two-column */}
                <div className="flex flex-1 min-h-0">
                  {/* Left: Customer info */}
                  <div className="w-96 flex-shrink-0 border-r border-border flex flex-col">
                  <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Müşteri</p>

                    <div className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border bg-secondary/30 transition-all ${
                      rawPhone(manualPhone).length === 11
                        ? "border-emerald-500/60"
                        : rawPhone(manualPhone).length > 0
                        ? "border-red-400/60"
                        : "border-border focus-within:border-primary/40"
                    }`}>
                      <Phone className={`w-3.5 h-3.5 flex-shrink-0 ${rawPhone(manualPhone).length > 0 && rawPhone(manualPhone).length !== 11 ? "text-red-400" : "text-muted-foreground"}`} />
                      <input
                        type="tel"
                        value={manualPhone}
                        onChange={e => {
                          const formatted = formatPhone(e.target.value);
                          setManualPhone(formatted);
                          const digits = rawPhone(formatted);
                          if (digits.length === 11) {
                            try {
                              const map = JSON.parse(localStorage.getItem("cd_phone_addr_map") || "{}");
                              const saved = map[digits];
                              if (saved) {
                                if (typeof saved === "string") {
                                  setManualAddress(saved);
                                  setManualAddress2("");
                                } else {
                                  setManualAddress(saved.addr1 || "");
                                  setManualAddress2(saved.addr2 || "");
                                }
                                setSelectedAddrSlot(1);
                              }
                            } catch {}
                          } else {
                            setManualAddress("");
                            setManualAddress2("");
                            setSelectedAddrSlot(1);
                          }
                        }}
                        placeholder="05__ ___ __ __"
                        maxLength={14}
                        className={`flex-1 bg-transparent text-sm font-semibold text-foreground placeholder:text-muted-foreground/50 outline-none min-w-0 ${
                          rawPhone(manualPhone).length > 0 && rawPhone(manualPhone).length !== 11 ? "text-red-500" : ""
                        }`}
                      />
                    </div>
                    {rawPhone(manualPhone).length > 0 && rawPhone(manualPhone).length !== 11 && (
                      <p className="text-[10px] text-red-400 -mt-1 px-1">
                        {rawPhone(manualPhone).length}/11 hane — 05XXXXXXXXX formatında girin
                      </p>
                    )}

                    {/* Adres 1 */}
                    <div ref={addrContainerRef} className="relative">
                      <div className={`flex items-start gap-2 px-2.5 py-2 rounded-lg border transition-all ${selectedAddrSlot === 1 ? "border-primary/60 bg-primary/5" : "border-border bg-secondary/30"}`}>
                        <button
                          type="button"
                          onClick={() => setSelectedAddrSlot(1)}
                          title="Bu adresi seç"
                          className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded-full border-2 transition-colors ${selectedAddrSlot === 1 ? "border-primary bg-primary" : "border-muted-foreground/40 bg-transparent"}`}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">Adres 1</p>
                          <textarea
                            value={manualAddress}
                            onChange={e => {
                              setManualAddress(e.target.value);
                              if (addrDebounceRef.current) clearTimeout(addrDebounceRef.current);
                              addrDebounceRef.current = setTimeout(() => searchAddress(e.target.value), 400);
                            }}
                            onFocus={() => { setSelectedAddrSlot(1); if (addrSuggestions.length > 0) setAddrDropdownOpen(true); }}
                            placeholder="Teslimat adresi 1"
                            rows={1}
                            className="w-full bg-transparent text-sm font-semibold text-foreground placeholder:text-muted-foreground placeholder:font-normal outline-none resize-y"
                          />
                        </div>
                      </div>
                      {addrDropdownOpen && addrSuggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1 bg-popover border border-border rounded-xl shadow-xl z-[999] max-h-52 overflow-y-auto">
                          {addrSuggestions.map((s, i) => (
                            <button
                              key={i}
                              type="button"
                              onMouseDown={e => {
                                e.preventDefault();
                                setManualAddress(formatAddrFill(s));
                                setAddrDropdownOpen(false);
                                setAddrSuggestions([]);
                              }}
                              className="w-full text-left px-3 py-2.5 text-xs hover:bg-primary/10 transition-colors border-b border-border last:border-0 leading-snug"
                            >
                              <span className="font-medium text-foreground">{formatAddrDisplay(s)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Adres 2 */}
                    <div className={`flex items-start gap-2 px-2.5 py-2 rounded-lg border transition-all ${selectedAddrSlot === 2 ? "border-primary/60 bg-primary/5" : "border-border bg-secondary/30"}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedAddrSlot(2)}
                        title="Bu adresi seç"
                        className={`mt-0.5 flex-shrink-0 w-4 h-4 rounded-full border-2 transition-colors ${selectedAddrSlot === 2 ? "border-primary bg-primary" : "border-muted-foreground/40 bg-transparent"}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-0.5">Adres 2</p>
                        <textarea
                          value={manualAddress2}
                          onChange={e => setManualAddress2(e.target.value)}
                          onFocus={() => setSelectedAddrSlot(2)}
                          placeholder="Teslimat adresi 2 (opsiyonel)"
                          rows={1}
                          className="w-full bg-transparent text-sm font-semibold text-foreground placeholder:text-muted-foreground placeholder:font-normal outline-none resize-y"
                        />
                      </div>
                    </div>

                    <div className="flex items-start gap-2 px-2.5 py-2 rounded-lg border border-border bg-secondary/30 focus-within:border-primary/40 transition-all">
                      <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0 mt-0.5" />
                      <textarea
                        value={manualNote}
                        onChange={e => setManualNote(e.target.value)}
                        placeholder="Not (opsiyonel)"
                        rows={1}
                        className="flex-1 bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground placeholder:font-normal outline-none resize-y min-w-0"
                      />
                    </div>

                    {/* Zamanlama */}
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">Zamanlama</p>
                      <div className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border bg-secondary/30 transition-all ${manualScheduledTime ? "border-amber-400/60 bg-amber-500/5" : "border-border focus-within:border-amber-400/50"}`}>
                        <Timer className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                        <input
                          type="time"
                          value={manualScheduledTime}
                          onChange={e => setManualScheduledTime(e.target.value)}
                          className="flex-1 bg-transparent text-sm text-foreground outline-none min-w-0 [color-scheme:dark]"
                        />
                        {manualScheduledTime && (
                          <button
                            onClick={() => setManualScheduledTime("")}
                            className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {manualScheduledTime && (
                        <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                          Yazıcı {manualScheduledTime}'da otomatik tetiklenecek
                        </p>
                      )}
                    </div>

                    {/* Payment */}
                    <div>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Ödeme</p>
                      <div className="flex gap-1.5">
                        {(["cash", "card", "online"] as const).map(pm => (
                          <button
                            key={pm}
                            onClick={() => setManualPayment(pm)}
                            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                              manualPayment === pm
                                ? "bg-primary text-white border-primary"
                                : "border-border text-muted-foreground hover:border-primary/40"
                            }`}
                          >
                            {pm === "cash" ? "Nakit" : pm === "card" ? "Kart" : "Online"}
                          </button>
                        ))}
                      </div>
                    </div>

                  </div>{/* end scrollable area */}

                    {/* Cart + Submit — fixed footer */}
                    <div className="flex-shrink-0 border-t border-border p-3 space-y-2">
                    {manualCart.length > 0 && (
                      <div className="space-y-1 overflow-y-auto max-h-28">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">Sepet</p>
                        {manualCart.map((c, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-xs">
                            <span className="w-5 h-5 rounded-md bg-primary/10 text-primary font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{c.quantity}</span>
                            <div className="flex-1 min-w-0">
                              <span className="truncate text-foreground block">{c.name}</span>
                              {c.options && c.options.length > 0 && (
                                <span className="text-[9px] text-primary/80 block">{c.options.join(", ")}</span>
                              )}
                              {c.note && (
                                <span className="text-[9px] text-amber-600 dark:text-amber-400 block italic">📝 {c.note}</span>
                              )}
                            </div>
                            <button onClick={() => removeManualCartItem(idx)} className="w-4 h-4 flex items-center justify-center rounded text-muted-foreground hover:text-destructive transition-colors flex-shrink-0">
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Submit */}
                    <div className="space-y-1.5">
                      {(() => {
                        const total = manualCart.reduce((s, c) => s + c.price * c.quantity, 0);
                        return total > 0 ? (
                          <div className="flex justify-between text-sm font-bold text-foreground px-0.5">
                            <span>Toplam</span>
                            <span className="text-primary">{formatCurrency(total)}</span>
                          </div>
                        ) : null;
                      })()}
                      <button
                        onClick={submitManualOrder}
                        disabled={manualSubmitting}
                        className={`w-full py-2.5 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${manualScheduledTime ? "bg-amber-500 hover:bg-amber-600" : "bg-primary hover:bg-primary/90"}`}
                      >
                        {manualSubmitting
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : manualScheduledTime
                          ? <Timer className="w-4 h-4" />
                          : <Printer className="w-4 h-4" />
                        }
                        {manualSubmitting
                          ? "Oluşturuluyor..."
                          : manualScheduledTime
                          ? `Oluştur · ${manualScheduledTime}'da Yaz`
                          : "Oluştur & Yazdır"
                        }
                      </button>
                    </div>
                  </div>{/* end fixed footer */}
                  </div>{/* end w-80 wrapper */}

                  {/* Right: Menu items */}
                  <div className="flex-1 flex flex-col min-h-0">
                    <div className="px-4 pt-3 pb-2 flex-shrink-0 space-y-2">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Menü — Tıklayarak ekle</p>
                      {/* Kategori filtreleri — sürükle-bırak sıralama */}
                      {manualMenuItems.length > 0 && (() => {
                        const rawCats = Array.from(new Set(manualMenuItems.map((m: any) => m.category).filter(Boolean))) as string[];
                        const ordered = [
                          ...manualCatOrder.filter(c => rawCats.includes(c)),
                          ...rawCats.filter(c => !manualCatOrder.includes(c)),
                        ];
                        const handleDragStart = (cat: string) => { dragCatRef.current = cat; };
                        const handleDragOver = (e: React.DragEvent, cat: string) => {
                          e.preventDefault();
                          dragOverCatRef.current = cat;
                        };
                        const handleDrop = () => {
                          const from = dragCatRef.current;
                          const to = dragOverCatRef.current;
                          if (!from || !to || from === to) return;
                          const next = [...ordered];
                          const fi = next.indexOf(from);
                          const ti = next.indexOf(to);
                          if (fi === -1 || ti === -1) return;
                          next.splice(fi, 1);
                          next.splice(ti, 0, from);
                          setManualCatOrder(next);
                          localStorage.setItem("cd_menu_cat_order", JSON.stringify(next));
                          dragCatRef.current = null;
                          dragOverCatRef.current = null;
                        };
                        return (
                          <div className="flex flex-wrap gap-1.5">
                            {/* Tümü pill (sabit, sürüklenemez) */}
                            <button
                              onClick={() => { setMenuCategoryFilter(""); setMenuSearch(""); }}
                              className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${menuCategoryFilter === "" ? "bg-primary text-primary-foreground border-primary shadow-sm" : "bg-secondary/60 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"}`}
                            >
                              Tümü
                            </button>
                            {ordered.map(cat => {
                              const active = menuCategoryFilter === cat;
                              return (
                                <button
                                  key={cat}
                                  draggable
                                  onDragStart={() => handleDragStart(cat)}
                                  onDragOver={e => handleDragOver(e, cat)}
                                  onDrop={handleDrop}
                                  onDragEnd={() => { dragCatRef.current = null; dragOverCatRef.current = null; }}
                                  onClick={() => { setMenuCategoryFilter(active ? "" : cat); setMenuSearch(""); }}
                                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-grab active:cursor-grabbing select-none ${
                                    active
                                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                      : "bg-secondary/60 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                                  }`}
                                >
                                  {cat}
                                </button>
                              );
                            })}
                          </div>
                        );
                      })()}
                      {/* Arama */}
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                        <input
                          type="text"
                          value={menuSearch}
                          onChange={e => { setMenuSearch(e.target.value); if (e.target.value) setMenuCategoryFilter(""); }}
                          placeholder="Ürün ara..."
                          className="w-full pl-8 pr-8 py-1.5 text-sm rounded-lg border border-border bg-secondary/40 focus:outline-none focus:ring-1 focus:ring-primary/40 placeholder:text-muted-foreground/60"
                        />
                        {menuSearch && (
                          <button
                            onClick={() => setMenuSearch("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto px-3 pb-3">
                      {manualMenuLoading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                          <p className="text-sm text-muted-foreground">Menü yükleniyor...</p>
                        </div>
                      ) : manualMenuItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-2">
                          <AlertCircle className="w-8 h-8 text-muted-foreground opacity-40" />
                          <p className="text-sm text-muted-foreground">Menü bulunamadı</p>
                        </div>
                      ) : (
                        (() => {
                          const q = menuSearch.toLowerCase().trim();
                          const filtered = manualMenuItems.filter((m: any) =>
                            m.isAvailable !== false &&
                            (q === "" || m.name.toLowerCase().includes(q) || (m.category ?? "").toLowerCase().includes(q)) &&
                            (menuCategoryFilter === "" || m.category === menuCategoryFilter)
                          );
                          if (filtered.length === 0) return (
                            <div className="flex flex-col items-center justify-center py-12 gap-2">
                              <AlertCircle className="w-6 h-6 text-muted-foreground opacity-40" />
                              <p className="text-sm text-muted-foreground">{menuSearch ? `"${menuSearch}" için sonuç yok` : "Bu kategoride ürün yok"}</p>
                            </div>
                          );
                          const showFlat = q !== "" || menuCategoryFilter !== "";
                          const categories = showFlat ? ["Sonuçlar"] : [...new Set(filtered.map((m: any) => m.category))];
                          return categories.map(cat => (
                            <div key={cat} className="mb-4">
                              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-1 mb-1.5 sticky top-0 bg-card py-1">{cat}</p>
                              <div className="grid grid-cols-2 gap-1.5">
                                {(showFlat ? filtered : filtered.filter((m: any) => m.category === cat)).map((item: any) => {
                                  const qty = manualPicked[item.id] ?? 0;
                                  const price = item.discountedPrice ?? item.price;
                                  return (
                                    <button
                                      key={item.id}
                                      onClick={() => openManualItemModal(item)}
                                      className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all active:scale-95 ${
                                        qty > 0
                                          ? "bg-primary/8 border-primary/30 shadow-sm"
                                          : "border-border hover:border-primary/30 hover:bg-secondary/50"
                                      }`}
                                    >
                                      {qty > 0 && (
                                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center leading-none">
                                          {qty}
                                        </span>
                                      )}
                                      <div className="flex-1 min-w-0 pr-4">
                                        <p className="text-sm font-semibold text-foreground leading-tight truncate">{item.name}</p>
                                        <p className="text-xs text-muted-foreground mt-0.5">{formatCurrency(price)}</p>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ));
                        })()
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Manual Order — Item Options Mini Modal */}
      {manualOptionsModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => { setManualOptionsModal(null); setManualOptionsSearch(""); }} />
          <div className="relative z-10 bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div>
                <p className="font-bold text-foreground">{manualOptionsModal.item.name}</p>
                <p className="text-sm text-primary font-semibold mt-0.5">{formatCurrency(manualOptionsModal.item.discountedPrice ?? manualOptionsModal.item.price)}</p>
              </div>
              <button onClick={() => { setManualOptionsModal(null); setManualOptionsSearch(""); }} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            {/* Seçili opsiyonlar özeti */}
            {manualOptionsModal.selectedOptions.length > 0 && (
              <div className="px-5 pt-3 pb-0 flex flex-wrap gap-1.5">
                {manualOptionsModal.selectedOptions.map(o => (
                  <span key={o} className="inline-flex items-center gap-1 bg-primary/10 text-primary border border-primary/30 text-xs font-semibold px-2.5 py-1 rounded-full">
                    {o}
                    <button onClick={() => toggleManualOption(o)} className="ml-0.5 text-primary/60 hover:text-primary">×</button>
                  </span>
                ))}
              </div>
            )}

            {/* Opsiyon listesi */}
            <div className="px-5 py-4">
              <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider mb-2.5">Opsiyonlar</p>

              {/* Arama */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                <input
                  type="text"
                  value={manualOptionsSearch}
                  onChange={e => setManualOptionsSearch(e.target.value)}
                  placeholder="Opsiyon ara..."
                  className="w-full pl-8 pr-7 py-2 text-sm rounded-xl border border-border bg-secondary/40 focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground/60"
                />
                {manualOptionsSearch && (
                  <button onClick={() => setManualOptionsSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 mb-4 max-h-52 overflow-y-auto">
                {manualMenuOptions.filter(opt => !manualOptionsSearch || opt.toLowerCase().includes(manualOptionsSearch.toLowerCase())).map(opt => {
                  const sel = manualOptionsModal.selectedOptions.includes(opt);
                  return (
                    <div
                      key={opt}
                      className={`flex items-center gap-0.5 text-sm font-medium rounded-full border transition-all ${sel ? "bg-primary border-primary text-white" : "bg-secondary border-border text-foreground hover:border-primary/40"}`}
                    >
                      <button onClick={() => toggleManualOption(opt)} className="pl-3 pr-2 py-1.5">
                        {opt}
                      </button>
                      <button
                        onClick={() => deleteModalOption(opt)}
                        className={`pr-2.5 pl-0 py-1.5 opacity-40 hover:opacity-100 transition-opacity ${sel ? "text-white" : "text-muted-foreground hover:text-red-500"}`}
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Opsiyon ekle */}
              <div className="flex items-center gap-2 pt-3 border-t border-border/60">
                <input
                  type="text"
                  value={modalNewOption}
                  onChange={e => setModalNewOption(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && addModalOption()}
                  placeholder="Yeni opsiyon ekle…"
                  className="flex-1 h-9 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  maxLength={30}
                />
                <button
                  onClick={addModalOption}
                  disabled={!modalNewOption.trim()}
                  className="h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold transition-colors disabled:opacity-40 flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Ekle
                </button>
              </div>
            </div>

            {/* Adet gir */}
            <div className="px-5 pb-4 pt-1 border-t border-border/60">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Adet Gir</p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setManualOptionsModal(prev => prev ? { ...prev, quantity: Math.max(1, prev.quantity - 1) } : prev)}
                  className="w-9 h-9 rounded-xl border border-border bg-secondary hover:bg-secondary/80 flex items-center justify-center text-lg font-bold transition-colors select-none"
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={manualOptionsModal.quantity}
                  onChange={e => {
                    const v = parseInt(e.target.value) || 1;
                    setManualOptionsModal(prev => prev ? { ...prev, quantity: Math.min(99, Math.max(1, v)) } : prev);
                  }}
                  className="w-16 h-9 text-center rounded-xl border border-border bg-background text-base font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  onClick={() => setManualOptionsModal(prev => prev ? { ...prev, quantity: Math.min(99, prev.quantity + 1) } : prev)}
                  className="w-9 h-9 rounded-xl border border-border bg-secondary hover:bg-secondary/80 flex items-center justify-center text-lg font-bold transition-colors select-none"
                >
                  +
                </button>
                <span className="text-sm text-muted-foreground ml-1">
                  = {((manualOptionsModal.item.discountedPrice ?? manualOptionsModal.item.price) * manualOptionsModal.quantity).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺
                </span>
              </div>
            </div>

            {/* Ürün notu */}
            <div className="px-5 pb-4 pt-1 border-t border-border/60">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Sipariş Notu</p>
              <textarea
                rows={2}
                value={manualOptionsModal.note}
                onChange={e => setManualOptionsModal(prev => prev ? { ...prev, note: e.target.value } : prev)}
                placeholder="Bu ürün için özel not... (ör: az pişmiş, soğan ekleme)"
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground/50"
                maxLength={120}
              />
            </div>

            {/* Footer butonlar */}
            <div className="px-5 pb-5 flex gap-2">
              <button onClick={() => setManualOptionsModal(null)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-secondary transition-colors">
                Vazgeç
              </button>
              <button
                onClick={confirmManualItemAdd}
                className="flex-1 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-colors active:scale-95 flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {manualOptionsModal.quantity > 1 ? `${manualOptionsModal.quantity}x ` : ""}Sepete Ekle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Items Modal */}
      <AnimatePresence>
        {addItemsOpen && selectedOrder && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAddItemsOpen(false)}
              className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed bottom-0 left-0 right-0 z-[71] bg-card rounded-t-3xl border-t border-border shadow-2xl flex flex-col"
              style={{ maxHeight: "80vh" }}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-border flex-shrink-0">
                <div>
                  <h3 className="font-bold text-foreground text-lg">Ürün Ekle</h3>
                  <p className="text-xs text-muted-foreground">
                    #{selectedOrder.monthlyNumber ?? selectedOrder.dailyNumber} numaralı sipariş
                  </p>
                </div>
                <button onClick={() => setAddItemsOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Items list */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
                {menuItemsList.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-3">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Menü yükleniyor...</p>
                  </div>
                ) : (
                  (() => {
                    const categories = [...new Set(menuItemsList.map((m: any) => m.category))];
                    return categories.map(cat => (
                      <div key={cat} className="mb-3">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1 mb-2">{cat}</p>
                        <div className="space-y-1">
                          {menuItemsList.filter((m: any) => m.category === cat).map((item: any) => {
                            const qty = pickedItems[item.id] ?? 0;
                            const price = item.discountedPrice ?? item.price;
                            return (
                              <div key={item.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${qty > 0 ? "bg-primary/8 border border-primary/20" : "hover:bg-secondary/60"}`}>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-foreground truncate">{item.name}</p>
                                  <p className="text-xs text-muted-foreground">{formatCurrency(price)}</p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  {qty > 0 && (
                                    <>
                                      <button
                                        onClick={() => adjustPick(item.id, -1)}
                                        className="w-7 h-7 rounded-full bg-secondary border border-border flex items-center justify-center hover:bg-destructive/10 hover:border-destructive/30 transition-colors"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-5 text-center text-sm font-bold text-primary">{qty}</span>
                                    </>
                                  )}
                                  <button
                                    onClick={() => adjustPick(item.id, 1)}
                                    className="w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/90 transition-colors"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ));
                  })()
                )}
              </div>

              {/* Footer */}
              <div className="flex-shrink-0 px-4 pb-5 pt-3 border-t border-border">
                {(() => {
                  const total = menuItemsList
                    .filter((m: any) => (pickedItems[m.id] ?? 0) > 0)
                    .reduce((s, m: any) => s + (m.discountedPrice ?? m.price) * pickedItems[m.id], 0);
                  const count = Object.values(pickedItems).reduce((s, q) => s + q, 0);
                  return (
                    <button
                      onClick={submitAddItems}
                      disabled={count === 0 || addingItems}
                      className="w-full py-3.5 rounded-2xl bg-primary text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {addingItems ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShoppingBag className="w-4 h-4" />
                      )}
                      {count > 0 ? `${count} ürün ekle · ${formatCurrency(total)}` : "Ürün seçin"}
                    </button>
                  );
                })()}
              </div>
            </motion.div>
          </>
        )}
      {/* Platformlar Modalı */}
      {platformsOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 30 }}
            className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg flex flex-col overflow-hidden"
            style={{ maxHeight: "92vh" }}
          >
            {/* Başlık */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950/40 flex items-center justify-center">
                  <Layers className="w-5 h-5 text-violet-600" />
                </div>
                <div>
                  <h2 className="font-bold text-foreground">Platformlar</h2>
                  <p className="text-xs text-muted-foreground">Yemeksepeti · Trendyol · Getir</p>
                </div>
              </div>
              <button onClick={() => setPlatformsOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-secondary transition-colors">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
              {/* Platform Seçimi */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Platform Seçin</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "Yemeksepeti", color: "bg-orange-500", border: "border-orange-400", text: "text-white", label: "Yemeksepeti", emoji: "🍽️" },
                    { id: "Trendyol Yemek", color: "bg-orange-400", border: "border-orange-300", text: "text-white", label: "Trendyol", emoji: "🛍️" },
                    { id: "Getir Yemek", color: "bg-purple-600", border: "border-purple-500", text: "text-white", label: "Getir", emoji: "⚡" },
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => setPlatformSelected(prev => prev === p.id ? null : p.id)}
                      className={`flex flex-col items-center gap-1.5 py-3 rounded-xl border-2 font-bold text-sm transition-all ${
                        platformSelected === p.id
                          ? `${p.color} ${p.border} ${p.text} shadow-md scale-[1.03]`
                          : "border-border bg-secondary text-foreground hover:border-violet-300"
                      }`}
                    >
                      <span className="text-xl">{p.emoji}</span>
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sipariş Bilgileri */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Sipariş Bilgileri</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Sipariş No</label>
                    <input
                      type="text"
                      value={platformRefNo}
                      onChange={e => setPlatformRefNo(e.target.value)}
                      placeholder="#123456"
                      className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground block mb-1">
                      İletişim Kodu
                      <span className="ml-1 text-[10px] text-violet-500 font-normal">(Trendyol vb.)</span>
                    </label>
                    <input
                      type="text"
                      value={platformContactCode}
                      onChange={e => setPlatformContactCode(e.target.value)}
                      placeholder="örn. A1B2C3"
                      className="w-full px-3 py-2.5 rounded-xl border border-violet-200 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Müşteri Adı</label>
                  <input
                    type="text"
                    value={platformCustomerName}
                    onChange={e => setPlatformCustomerName(e.target.value)}
                    placeholder="Ad Soyad"
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Teslimat Adresi <span className="text-destructive">*</span></label>
                  <input
                    type="text"
                    value={platformAddress}
                    onChange={e => setPlatformAddress(e.target.value)}
                    placeholder="Mahalle, sokak, bina no..."
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Telefon (opsiyonel)</label>
                  <input
                    type="tel"
                    value={platformPhone}
                    onChange={e => setPlatformPhone(e.target.value)}
                    placeholder="05XXXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              </div>

              {/* Ürünler */}
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Ürünler <span className="text-destructive">*</span></p>

                {/* Seçili ürünler listesi */}
                {platformItems.length > 0 && (
                  <div className="space-y-1.5 mb-3">
                    {platformItems.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2 bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 rounded-xl px-3 py-2">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">₺{item.price} × {item.quantity} = {formatCurrency(parseFloat(item.price) * item.quantity)}</p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (item.quantity <= 1) {
                                setPlatformItems(prev => prev.filter((_, i) => i !== idx));
                                const m = menuItemsList.find((m: any) => m.name === item.name);
                                if (m) setPlatformPickedItems(prev => { const n = {...prev}; delete n[m.id]; return n; });
                              } else {
                                setPlatformItems(prev => prev.map((p, i) => i === idx ? { ...p, quantity: p.quantity - 1 } : p));
                                const m = menuItemsList.find((m: any) => m.name === item.name);
                                if (m) setPlatformPickedItems(prev => ({ ...prev, [m.id]: (prev[m.id] ?? 1) - 1 }));
                              }
                            }}
                            className="w-6 h-6 rounded-full bg-white dark:bg-background border border-border flex items-center justify-center hover:bg-destructive/10 hover:border-destructive/30 transition-colors"
                          ><Minus className="w-3 h-3" /></button>
                          <span className="w-6 text-center text-sm font-bold text-violet-700">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setPlatformItems(prev => prev.map((p, i) => i === idx ? { ...p, quantity: p.quantity + 1 } : p));
                              const m = menuItemsList.find((m: any) => m.name === item.name);
                              if (m) setPlatformPickedItems(prev => ({ ...prev, [m.id]: (prev[m.id] ?? 1) + 1 }));
                            }}
                            className="w-6 h-6 rounded-full bg-violet-600 text-white flex items-center justify-center hover:bg-violet-700 transition-colors"
                          ><Plus className="w-3 h-3" /></button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPlatformItems(prev => prev.filter((_, i) => i !== idx));
                            const m = menuItemsList.find((m: any) => m.name === item.name);
                            if (m) setPlatformPickedItems(prev => { const n = {...prev}; delete n[m.id]; return n; });
                          }}
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors flex-shrink-0"
                        ><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Menüden Seç butonu */}
                <button
                  type="button"
                  onClick={() => { setPlatformMenuSearch(""); setPlatformMenuOpen(true); }}
                  className="w-full py-3 rounded-xl border-2 border-dashed border-violet-300 dark:border-violet-700 text-sm font-semibold text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/30 hover:border-violet-400 transition-colors flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  {platformItems.length === 0 ? "Menüden Ürün Seç" : "Ürün Ekle / Düzenle"}
                </button>

                {(() => {
                  const total = platformItems.filter(i => parseFloat(i.price) > 0).reduce((s, i) => s + parseFloat(i.price) * i.quantity, 0);
                  const discAmt = Math.max(0, Math.min(parseFloat(platformDiscount) || 0, total));
                  const netTotal = total - discAmt;
                  return total > 0 ? (
                    <div className="mt-3 space-y-2">
                      {/* Ara toplam */}
                      <div className="flex items-center justify-between bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 rounded-xl px-4 py-2.5">
                        <span className="text-sm font-semibold text-violet-700 dark:text-violet-400">Toplam</span>
                        <span className="text-base font-bold text-violet-700 dark:text-violet-400">{formatCurrency(total)}</span>
                      </div>
                      {/* İndirim alanı */}
                      <div className="flex items-center gap-2 border border-orange-200 dark:border-orange-800 bg-orange-50/50 dark:bg-orange-950/20 rounded-xl px-4 py-2.5">
                        <span className="text-sm font-semibold text-orange-600 dark:text-orange-400 flex-1">İndirim (₺)</span>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={platformDiscount}
                          onChange={e => setPlatformDiscount(e.target.value)}
                          placeholder="0"
                          className="w-28 text-right bg-transparent text-sm font-bold text-orange-600 dark:text-orange-400 focus:outline-none placeholder-orange-300"
                        />
                      </div>
                      {/* İndirimli toplam */}
                      {discAmt > 0 && (
                        <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-2.5">
                          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">İnd. Toplam</span>
                          <span className="text-base font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(netTotal)}</span>
                        </div>
                      )}
                    </div>
                  ) : null;
                })()}
              </div>

              {/* Ödeme & Not */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Ödeme Yöntemi</p>
                <div className="grid grid-cols-3 gap-2">
                  {([["online", "💳 Online"], ["cash", "💵 Nakit"], ["card", "🏧 Kart"]] as const).map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => setPlatformPayment(val)}
                      className={`py-2.5 rounded-xl border-2 text-sm font-bold transition-all ${platformPayment === val ? "border-violet-400 bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-400" : "border-border text-muted-foreground hover:border-violet-300"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground block mb-1">Not (opsiyonel)</label>
                  <textarea
                    value={platformNote}
                    onChange={e => setPlatformNote(e.target.value)}
                    placeholder="Sipariş notu..."
                    rows={2}
                    className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400 resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Alt Butonlar */}
            <div className="flex-shrink-0 px-5 py-4 border-t border-border space-y-2">
              <button
                onClick={submitPlatformOrder}
                disabled={platformSubmitting}
                className="w-full py-3.5 rounded-xl bg-violet-600 text-white font-bold text-sm hover:bg-violet-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {platformSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
                {platformSubmitting ? "Ekleniyor..." : "Siparişi Ekle & Yazdır"}
              </button>
              <button
                onClick={() => setPlatformsOpen(false)}
                className="w-full py-2.5 rounded-xl border border-border text-muted-foreground text-sm font-semibold hover:bg-secondary transition-colors"
              >
                İptal
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      </AnimatePresence>

      {/* Platform Menü Seçici Paneli */}
      {platformMenuOpen && (
        <div className="fixed inset-0 z-[300] flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setPlatformMenuOpen(false)} />
          <div className="relative ml-auto w-full max-w-sm bg-background border-l border-border flex flex-col h-full shadow-2xl">
            {/* Başlık */}
            <div className="flex-shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-border">
              <div>
                <p className="font-bold text-base">Menü</p>
                {Object.values(platformPickedItems).reduce((s, q) => s + q, 0) > 0 && (
                  <p className="text-xs text-violet-600 font-semibold">
                    {Object.values(platformPickedItems).reduce((s, q) => s + q, 0)} ürün seçildi
                  </p>
                )}
              </div>
              <button onClick={() => setPlatformMenuOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-secondary transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Arama */}
            <div className="flex-shrink-0 px-4 py-2.5 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  autoFocus
                  type="text"
                  value={platformMenuSearch}
                  onChange={e => setPlatformMenuSearch(e.target.value)}
                  placeholder="Ürün ara..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
            </div>

            {/* Ürün listesi */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
              {menuItemsList.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Menü yükleniyor...</p>
                </div>
              ) : (() => {
                const filtered = menuItemsList.filter((m: any) =>
                  m.available !== false &&
                  m.name.toLowerCase().includes(platformMenuSearch.toLowerCase())
                );
                const cats = [...new Set(filtered.map((m: any) => m.category as string))];
                if (filtered.length === 0) return (
                  <p className="py-8 text-sm text-center text-muted-foreground">Ürün bulunamadı</p>
                );
                return cats.map(cat => (
                  <div key={cat} className="mb-3">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider px-1 mb-2">{cat}</p>
                    <div className="space-y-1">
                      {filtered.filter((m: any) => m.category === cat).map((m: any) => {
                        const qty = platformPickedItems[m.id] ?? 0;
                        return (
                          <div key={m.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${qty > 0 ? "bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800" : "hover:bg-secondary/60"}`}>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-foreground truncate">{m.name}</p>
                              <p className="text-xs text-muted-foreground">₺{m.price}</p>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {qty > 0 && (
                                <>
                                  <button
                                    onClick={() => setPlatformPickedItems(prev => {
                                      const n = { ...prev };
                                      if ((n[m.id] ?? 0) <= 1) delete n[m.id]; else n[m.id] = n[m.id] - 1;
                                      return n;
                                    })}
                                    className="w-7 h-7 rounded-full bg-white dark:bg-background border border-border flex items-center justify-center hover:bg-destructive/10 hover:border-destructive/30 transition-colors"
                                  ><Minus className="w-3 h-3" /></button>
                                  <span className="w-5 text-center text-sm font-bold text-violet-700">{qty}</span>
                                </>
                              )}
                              <button
                                onClick={() => setPlatformPickedItems(prev => ({ ...prev, [m.id]: (prev[m.id] ?? 0) + 1 }))}
                                className="w-7 h-7 rounded-full bg-violet-600 text-white flex items-center justify-center hover:bg-violet-700 transition-colors"
                              ><Plus className="w-3 h-3" /></button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()}
            </div>

            {/* Onayla butonu */}
            <div className="flex-shrink-0 px-4 pb-5 pt-3 border-t border-border">
              {(() => {
                const count = Object.values(platformPickedItems).reduce((s, q) => s + q, 0);
                const total = menuItemsList
                  .filter((m: any) => (platformPickedItems[m.id] ?? 0) > 0)
                  .reduce((s, m: any) => s + m.price * (platformPickedItems[m.id] ?? 0), 0);
                return (
                  <button
                    onClick={() => {
                      const items = menuItemsList
                        .filter((m: any) => (platformPickedItems[m.id] ?? 0) > 0)
                        .map((m: any) => ({
                          name: m.name,
                          price: String(m.price),
                          quantity: platformPickedItems[m.id],
                        }));
                      setPlatformItems(items);
                      setPlatformMenuOpen(false);
                    }}
                    disabled={count === 0}
                    className="w-full py-3.5 rounded-2xl bg-violet-600 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-violet-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Check className="w-4 h-4" />
                    {count === 0 ? "Ürün seçin" : `Seçimi Onayla (${count} ürün · ${formatCurrency(total)})`}
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
