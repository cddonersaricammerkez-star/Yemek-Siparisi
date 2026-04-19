import { useState, useEffect, useCallback, useRef } from "react";
import type { CourierUser } from "@/App";
import { MapPin, Phone, Package, LogOut, RefreshCw, ChevronDown, ChevronRight, XCircle, Clock, CheckCircle2, Bell, Navigation, CheckCheck, ArrowLeftRight, History, X, Pencil, Check, Star, MessageSquare, Hash, Zap, Sun, Moon, PackageCheck, Banknote, Route } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatPhone } from "@/lib/format";

const API = "/api";

function playAlertSound() {
  try {
    const ctx = new AudioContext();
    const times = [0, 0.25, 0.5];
    times.forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime + t);
      osc.frequency.setValueAtTime(1100, ctx.currentTime + t + 0.1);
      gain.gain.setValueAtTime(0, ctx.currentTime + t);
      gain.gain.linearRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.22);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.23);
    });
    setTimeout(() => ctx.close(), 2000);
  } catch {}
}

function playMessageSound() {
  try {
    const ctx = new AudioContext();
    const notes = [523, 659, 784, 1047];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.18);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.2);
    });
    setTimeout(() => ctx.close(), 2000);
  } catch {}
}

type OrderItem = { name: string; quantity: number; price: number };
type Order = {
  id: number;
  phoneNumber: string;
  deliveryAddress: string;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  note: string | null;
  paymentMethod: string;
  createdAt: string;
  pendingCourierRejection: boolean;
  priceEdited: boolean;
  discountPercent?: number | null;
  deliveryKm?: number | null;
  estimatedDeliveryMinutes?: number | null;
  scheduledDeliveryTime?: string | null;
};

type Props = { courier: CourierUser; onLogout: () => void; darkMode: boolean; onToggleDark: () => void };

const STATUS_LABELS: Record<string, string> = {
  pending: "Bekliyor",
  preparing: "Hazırlanıyor",
  "on-the-way": "Yolda",
  delivered: "Teslim Edildi",
  rejected: "Reddedildi",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  preparing: "bg-blue-100 text-blue-700",
  "on-the-way": "bg-orange-100 text-orange-700",
  delivered: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

type CashSummary = {
  cashEarned: number; cashCollected: number; pendingCash: number;
  cardEarned: number; cardCollected: number; pendingCard: number;
  totalCashCollected: number; totalCardCollected: number;
  recentCollections: { id: number; paymentType: string; amount: number; note: string | null; collectedAt: string }[];
};

export default function Dashboard({ courier, onLogout, darkMode, onToggleDark }: Props) {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [confirmRejectId, setConfirmRejectId] = useState<number | null>(null);
  const [deliveringId, setDeliveringId] = useState<number | null>(null);
  const [confirmDeliverId, setConfirmDeliverId] = useState<number | null>(null);
  const [departingId, setDepartingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [cashSummary, setCashSummary] = useState<CashSummary | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [newOrderAlert, setNewOrderAlert] = useState(false);
  const [restaurantOpen, setRestaurantOpen] = useState<boolean | null>(null);

  // GPS Konum Takibi
  const [gpsStatus, setGpsStatus] = useState<"idle" | "active" | "error">("idle");
  const gpsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isHidden, setIsHidden] = useState(false);
  const [locationUpdating, setLocationUpdating] = useState(false);

  // Manuel Görevler
  type ManualTask = { id: number; courierId: number; amount: number; note: string | null; status: string; createdAt: string };
  const [manualTasks, setManualTasks] = useState<ManualTask[]>([]);
  const [taskActing, setTaskActing] = useState<number | null>(null);

  // Geçmiş panel
  const [showHistory, setShowHistory] = useState(false);
  const [historyOrders, setHistoryOrders] = useState<Order[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [restaurantRating, setRestaurantRating] = useState<{ average: number; count: number } | null>(null);
  const [courierRating, setCourierRating] = useState<{ average: number; count: number } | null>(null);

  type CNotif = { id: number; message: string; sentAt: string };
  const [pendingNotifs, setPendingNotifs] = useState<CNotif[]>([]);
  const [activeNotif, setActiveNotif] = useState<CNotif | null>(null);
  const knownNotifIds = useRef<Set<number>>(new Set());

  // Sipariş Seç
  const [otomasyonOpen, setOtomasyonOpen] = useState(false);
  const [pickupNumber, setPickupNumber] = useState("");
  const [pickupLoading, setPickupLoading] = useState(false);
  const [pickupMsg, setPickupMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Ödeme Kodu
  const [payCode, setPayCode] = useState("");
  const [payCodeLoading, setPayCodeLoading] = useState(false);
  const [payCodeMsg, setPayCodeMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Paket Değiş
  const [transferMode, setTransferMode] = useState<"create" | "accept" | null>(null);
  const [transferOrderId, setTransferOrderId] = useState<number | null>(null);
  const [transferCode, setTransferCode] = useState<string | null>(null);
  const [transferInput, setTransferInput] = useState("");
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferMsg, setTransferMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const knownOnTheWayIds = useRef<Set<number>>(new Set());
  const isFirstFetch = useRef(true);

  // ── Teslimat Gecikmesi Uyarısı ─────────────────────────────────────────────
  const [overdueOrders, setOverdueOrders] = useState<Order[]>([]);
  const lastAlertAt = useRef<Map<number, number>>(new Map()); // orderId → timestamp
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Set<number>>(new Set());

  function playUrgentSound() {
    try {
      const ctx = new AudioContext();
      // Hızlı 4 bip sesi
      [0, 0.18, 0.36, 0.54].forEach(t => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "square";
        osc.frequency.setValueAtTime(900, ctx.currentTime + t);
        gain.gain.setValueAtTime(0, ctx.currentTime + t);
        gain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.16);
        osc.start(ctx.currentTime + t);
        osc.stop(ctx.currentTime + t + 0.17);
      });
      setTimeout(() => ctx.close(), 2000);
    } catch {}
  }

  function speakDeliveryAlert(orderIds: number[]) {
    try {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const text = orderIds.length === 1
        ? `Dikkat! ${orderIds[0]} numaralı siparişin teslimat saati geldi, henüz teslim edilmedi.`
        : `Dikkat! ${orderIds.length} siparişin teslimat saati geçti, henüz teslim edilmedi.`;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "tr-TR";
      utter.rate = 0.9;
      utter.volume = 1;
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  // Her 30 sn'de gecikmeli teslimat kontrolü
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      const overdue = orders.filter(o => {
        if (o.status === "delivered" || o.status === "rejected") return false;
        let deadlineMs: number | null = null;
        if (o.estimatedDeliveryMinutes) {
          const base = new Date(o.createdAt).getTime();
          deadlineMs = base + o.estimatedDeliveryMinutes * 60 * 1000;
        } else if (o.scheduledDeliveryTime) {
          // "HH:MM" formatını bugünün tarihiyle birleştir
          const [hh, mm] = o.scheduledDeliveryTime.split(":").map(Number);
          const d = new Date(o.createdAt);
          d.setHours(hh, mm, 0, 0);
          deadlineMs = d.getTime();
        }
        if (!deadlineMs) return false;
        return now > deadlineMs;
      });

      setOverdueOrders(overdue);

      // Her 3 dakikada bir sesli uyarı
      const toAlert = overdue.filter(o => {
        const last = lastAlertAt.current.get(o.id) ?? 0;
        return now - last >= 3 * 60 * 1000;
      });
      if (toAlert.length > 0) {
        toAlert.forEach(o => lastAlertAt.current.set(o.id, now));
        playUrgentSound();
        setTimeout(() => speakDeliveryAlert(toAlert.map(o => o.id)), 700);
      }
    };

    check(); // İlk kontrol
    const interval = setInterval(check, 30_000);
    return () => clearInterval(interval);
  }, [orders]);

  const updateLocationNow = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocationUpdating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const location = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        const sw = navigator.serviceWorker?.controller;
        const send = () => fetch(`${API}/couriers/${courier.id}/location`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(location),
        }).catch(() => {});
        if (sw) {
          sw.postMessage({ type: "LOCATION_UPDATE", location, courierId: courier.id });
        } else {
          send();
        }
        setGpsStatus("active");
        setLocationUpdating(false);
        toast({ title: "Konum güncellendi", duration: 1500 });
      },
      () => {
        setLocationUpdating(false);
        toast({ title: "Konum alınamadı", variant: "destructive", duration: 2000 });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [courier.id, toast]);

  const fetchManualTasks = useCallback(async () => {
    const res = await fetch(`${API}/couriers/${courier.id}/manual-tasks`, { cache: "no-cache" });
    if (res.ok) setManualTasks(await res.json());
  }, [courier.id]);

  useEffect(() => {
    fetchManualTasks();
    const id = setInterval(fetchManualTasks, 10000);
    return () => clearInterval(id);
  }, [fetchManualTasks]);

  const actOnTask = async (taskId: number, action: "accept" | "deliver") => {
    setTaskActing(taskId);
    try {
      const res = await fetch(`${API}/couriers/manual-tasks/${taskId}/${action}`, { method: "PUT" });
      if (res.ok) {
        toast({ title: action === "accept" ? "Görev kabul edildi" : "Teslim edildi — alacak kaydedildi", duration: 2000 });
        fetchManualTasks();
      }
    } finally { setTaskActing(null); }
  };

  const fetchOrders = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/orders`);
      if (res.ok) {
        const data: Order[] = await res.json();
        setOrders(data);
        setLastUpdated(new Date());

        const currentOnTheWay = data.filter(o => o.status === "on-the-way");
        if (isFirstFetch.current) {
          currentOnTheWay.forEach(o => knownOnTheWayIds.current.add(o.id));
          isFirstFetch.current = false;
        } else {
          const newOnes = currentOnTheWay.filter(o => !knownOnTheWayIds.current.has(o.id));
          if (newOnes.length > 0) {
            newOnes.forEach(o => knownOnTheWayIds.current.add(o.id));
            playAlertSound();
            setNewOrderAlert(true);
            setTimeout(() => setNewOrderAlert(false), 6000);
          }
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [courier.id]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/orders?history=true`);
      if (res.ok) setHistoryOrders(await res.json());
    } finally {
      setHistoryLoading(false);
    }
  }, [courier.id]);

  const fetchCashSummary = useCallback(async () => {
    try {
      const res = await fetch(`${API}/couriers/${courier.id}/cash-summary`);
      if (res.ok) setCashSummary(await res.json());
    } catch {}
  }, [courier.id]);

  useEffect(() => {
    fetchCashSummary();
    const cashInterval = setInterval(fetchCashSummary, 5000);
    return () => clearInterval(cashInterval);
  }, [fetchCashSummary]);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => fetchOrders(), 5000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  useEffect(() => {
    const fetchStatus = () => {
      fetch(`${API}/restaurant-status`)
        .then(r => r.json())
        .then(d => setRestaurantOpen(d.isOpen ?? true))
        .catch(() => setRestaurantOpen(true));
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchRatings = () => {
      Promise.all([
        fetch(`${API}/ratings/stats`).then(r => r.ok ? r.json() : null),
        fetch(`${API}/courier-ratings/stats?courierId=${courier.id}`).then(r => r.ok ? r.json() : null),
      ]).then(([rs, cs]) => {
        if (rs) setRestaurantRating({ average: rs.average, count: rs.count });
        if (cs) setCourierRating({ average: cs.average, count: cs.count });
      }).catch(() => {});
    };
    fetchRatings();
    const interval = setInterval(fetchRatings, 30000);
    return () => clearInterval(interval);
  }, [courier.id]);

  useEffect(() => {
    let firstLoad = true;
    const fetchNotifs = async () => {
      try {
        const res = await fetch(`${API}/courier-notifications/unread/${courier.id}`);
        if (!res.ok) return;
        const data: CNotif[] = await res.json();
        const newOnes = data.filter(n => !knownNotifIds.current.has(n.id));
        newOnes.forEach(n => knownNotifIds.current.add(n.id));
        if (newOnes.length > 0) {
          if (!firstLoad) playMessageSound();
          setPendingNotifs(prev => {
            const existingIds = new Set(prev.map(p => p.id));
            return [...prev, ...newOnes.filter(n => !existingIds.has(n.id))];
          });
        }
        firstLoad = false;
      } catch {}
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 5000);
    return () => clearInterval(interval);
  }, [courier.id]);

  const handleDepart = async (orderId: number) => {
    setDepartingId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "on-the-way" }),
      });
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "on-the-way" } : o));
        knownOnTheWayIds.current.add(orderId);
      }
    } finally {
      setDepartingId(null);
    }
  };

  const handleReject = async (orderId: number) => {
    setRejectingId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/courier-reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: courier.id, courierRejectionReason: rejectReason.trim() || undefined }),
      });
      if (res.ok) {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        setConfirmRejectId(null);
        setRejectReason("");
      }
    } finally {
      setRejectingId(null);
    }
  };

  const handleDeliver = async (orderId: number, paymentMethod: "cash" | "card" | "online") => {
    setDeliveringId(orderId);
    try {
      const res = await fetch(`${API}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "delivered", paymentMethod }),
      });
      if (res.ok) {
        setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: "delivered", paymentMethod } : o));
        setConfirmDeliverId(null);
        setExpandedId(null);
      }
    } finally {
      setDeliveringId(null);
    }
  };


  const activeOrders = orders.filter(o => o.status === "on-the-way" || o.status === "preparing");
  const deliveredOrders = orders.filter(o => o.status === "delivered");
  const cancelledOrders = orders.filter(o => o.status === "rejected");

  const handleMarkRead = async (notif: CNotif) => {
    try {
      await fetch(`${API}/courier-notifications/${notif.id}/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courierId: courier.id }),
      });
    } catch {}
    setPendingNotifs(prev => prev.filter(n => n.id !== notif.id));
    setActiveNotif(null);
  };

  // Show next pending notif when activeNotif is null
  useEffect(() => {
    if (!activeNotif && pendingNotifs.length > 0) {
      setActiveNotif(pendingNotifs[0]);
    }
  }, [pendingNotifs, activeNotif]);

  // GPS konum takibi — watchPosition + Service Worker + Wake Lock
  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      return;
    }

    // Konumu Service Worker üzerinden API'ye gönder (arka planda çalışır)
    const sendToSW = (lat: number, lng: number, accuracy: number) => {
      const location = { lat, lng, accuracy };
      const sw = navigator.serviceWorker?.controller;
      if (sw) {
        sw.postMessage({ type: "LOCATION_UPDATE", location, courierId: courier.id });
        // Background Sync kaydı (Chrome Android PWA için)
        navigator.serviceWorker.ready.then((reg) => {
          (reg as any).sync?.register("location-sync").catch(() => {});
        }).catch(() => {});
      } else {
        // SW henüz hazır değilse doğrudan gönder
        fetch(`${API}/couriers/${courier.id}/location`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(location),
        }).catch(() => {});
      }
    };

    // Wake Lock — kurye aktifken ekranın kapanmasını engelle
    let wakeLock: WakeLockSentinel | null = null;
    const acquireWakeLock = async () => {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await (navigator as any).wakeLock.request("screen");
        }
      } catch (_) {}
    };
    acquireWakeLock();

    // watchPosition: konum her değiştiğinde otomatik tetiklenir
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus("active");
        sendToSW(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      () => setGpsStatus("error"),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );

    // Yedek interval — durağan telefon için 5 saniyede bir zorunlu güncelleme
    const fallbackInterval = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsStatus("active");
          sendToSW(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        },
        () => {},
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
      );
    }, 5000);
    gpsIntervalRef.current = fallbackInterval;

    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (gpsIntervalRef.current) clearInterval(gpsIntervalRef.current);
      wakeLock?.release().catch(() => {});
    };
  }, [courier.id]);

  // Sayfa arka plana geçince SW'a keepalive ping at
  useEffect(() => {
    let keepaliveInterval: ReturnType<typeof setInterval> | null = null;

    const handleVisibility = () => {
      if (document.hidden) {
        setIsHidden(true);
        // Arka planda her 25 saniyede SW'a keepalive + son konum gönder
        keepaliveInterval = setInterval(() => {
          const sw = navigator.serviceWorker?.controller;
          if (sw) {
            const ch = new MessageChannel();
            sw.postMessage({ type: "KEEPALIVE" }, [ch.port2]);
          }
          // Background Sync tekrar kaydet
          navigator.serviceWorker?.ready.then((reg) => {
            (reg as any).sync?.register("location-sync").catch(() => {});
          }).catch(() => {});
        }, 25000);
      } else {
        setIsHidden(false);
        if (keepaliveInterval) {
          clearInterval(keepaliveInterval);
          keepaliveInterval = null;
        }
        // Wake Lock'u yeniden al (ekran kapanıp açılmış olabilir)
        if ("wakeLock" in navigator) {
          (navigator as any).wakeLock.request("screen").catch(() => {});
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (keepaliveInterval) clearInterval(keepaliveInterval);
    };
  }, []);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const formatCurrency = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(n);

  const handlePickupByNumber = async () => {
    const num = parseInt(pickupNumber.trim(), 10);
    if (isNaN(num) || pickupNumber.trim().length < 4) {
      setPickupMsg({ text: "Geçerli bir 4 haneli sipariş numarası girin", ok: false });
      return;
    }
    setPickupLoading(true);
    setPickupMsg(null);
    try {
      const res = await fetch(`${API}/orders/pickup-by-number`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlyNumber: num, courierId: courier.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setPickupMsg({ text: `✓ #${num} numaralı sipariş üzerinize atandı!`, ok: true });
        setPickupNumber("");
        fetchOrders(false);
      } else {
        setPickupMsg({ text: data.error ?? "Sipariş atanamadı", ok: false });
      }
    } catch {
      setPickupMsg({ text: "Bağlantı hatası", ok: false });
    } finally {
      setPickupLoading(false);
      setTimeout(() => setPickupMsg(null), 4000);
    }
  };

  const handlePayCode = async () => {
    if (payCode.trim().length !== 4) {
      setPayCodeMsg({ text: "4 haneli kodu eksiksiz girin", ok: false });
      return;
    }
    setPayCodeLoading(true);
    setPayCodeMsg(null);
    try {
      const res = await fetch(`${API}/couriers/redeem-collection-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: payCode.trim(), courierId: courier.id }),
      });
      const data = await res.json();
      if (res.ok) {
        const label = data.paymentType === "cash" ? "nakit" : "kart";
        const amount = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" }).format(data.amount);
        setPayCodeMsg({ text: `✓ ${amount} ${label} hesabından düşüldü`, ok: true });
        setPayCode("");
        fetchCashSummary();
      } else {
        setPayCodeMsg({ text: data.error ?? "Kod kullanılamadı", ok: false });
      }
    } catch {
      setPayCodeMsg({ text: "Bağlantı hatası", ok: false });
    } finally {
      setPayCodeLoading(false);
      setTimeout(() => setPayCodeMsg(null), 5000);
    }
  };

  const handleTransferCreate = async () => {
    if (!transferOrderId) { setTransferMsg({ text: "Bir sipariş seçin", ok: false }); return; }
    setTransferLoading(true);
    setTransferMsg(null);
    try {
      const res = await fetch(`${API}/courier-transfers/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: transferOrderId, courierId: courier.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setTransferCode(data.code);
      } else {
        setTransferMsg({ text: data.error ?? "Kod oluşturulamadı", ok: false });
      }
    } catch {
      setTransferMsg({ text: "Bağlantı hatası", ok: false });
    } finally {
      setTransferLoading(false);
    }
  };

  const handleTransferAccept = async () => {
    if (transferInput.trim().length !== 6) { setTransferMsg({ text: "6 haneli kodu girin", ok: false }); return; }
    setTransferLoading(true);
    setTransferMsg(null);
    try {
      const res = await fetch(`${API}/courier-transfers/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: transferInput.trim(), courierId: courier.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setTransferMsg({ text: `✓ Sipariş #${data.orderId} üzerinize alındı (${data.fromCourierName}'den)`, ok: true });
        setTransferInput("");
        fetchOrders(true);
      } else {
        setTransferMsg({ text: data.error ?? "Transfer başarısız", ok: false });
      }
    } catch {
      setTransferMsg({ text: "Bağlantı hatası", ok: false });
    } finally {
      setTransferLoading(false);
    }
  };

  const handleTransferCancel = async () => {
    if (!transferOrderId) return;
    await fetch(`${API}/courier-transfers/cancel`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: transferOrderId, courierId: courier.id }),
    }).catch(() => {});
    setTransferCode(null);
    setTransferOrderId(null);
    setTransferMode(null);
    setTransferMsg(null);
  };

  const cashTotal = deliveredOrders.filter(o => o.paymentMethod === "cash").reduce((s, o) => s + o.totalPrice, 0);
  const cardTotal = deliveredOrders.filter(o => o.paymentMethod === "card").reduce((s, o) => s + o.totalPrice, 0);
  const onlineTotal = deliveredOrders.filter(o => o.paymentMethod === "online").reduce((s, o) => s + o.totalPrice, 0);
  const grandTotal = cashTotal + cardTotal + onlineTotal;

  return (
    <div className="min-h-screen bg-secondary/50">

      {/* Arka Plan Uyarısı */}
      {isHidden && (
        <div className="fixed top-0 inset-x-0 z-[200] bg-amber-500 text-white text-center px-4 py-2 text-sm font-bold shadow-lg">
          ⚠️ Uygulama arka planda — GPS aktif, lütfen bu sekmeyi kapatmayın
        </div>
      )}

      {/* Mesaj Bildirimi Modal */}
      {activeNotif && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative z-10 w-full max-w-sm bg-white dark:bg-card rounded-3xl shadow-2xl border-2 border-primary/30 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-primary px-5 py-4 flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center flex-shrink-0">
                <MessageSquare className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-white font-black text-base leading-tight">Yönetimden Mesaj</p>
                <p className="text-white/70 text-xs mt-0.5">
                  {new Date(activeNotif.sentAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
              {pendingNotifs.length > 1 && (
                <span className="ml-auto bg-white/20 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                  {pendingNotifs.length} mesaj
                </span>
              )}
            </div>
            <div className="px-5 py-6">
              <p className="text-foreground text-base leading-relaxed font-medium whitespace-pre-wrap">
                {activeNotif.message}
              </p>
            </div>
            <div className="px-5 pb-5">
              <button
                onClick={() => handleMarkRead(activeNotif)}
                className="w-full py-3.5 bg-primary text-white font-black rounded-2xl hover:bg-primary/90 active:scale-95 transition-all text-base flex items-center justify-center gap-2 shadow-md"
              >
                <CheckCheck className="w-5 h-5" />
                Okudum, Tamam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-card border-b border-border sticky top-0 z-40 shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-lg font-bold text-primary">
                {courier.firstName[0]}{courier.lastName[0]}
              </span>
            </div>
            <div>
              <p className="font-bold text-sm">{courier.firstName} {courier.lastName}</p>
              <div className="flex items-center gap-1.5">
                <p className="text-xs text-muted-foreground">{formatPhone(courier.phone)}</p>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                  gpsStatus === "active" ? "bg-green-500/15 text-green-600" :
                  gpsStatus === "error"  ? "bg-red-500/15 text-red-500" :
                  "bg-secondary text-muted-foreground"
                }`}>
                  <Navigation className={`w-2.5 h-2.5 ${gpsStatus === "active" ? "animate-pulse" : ""}`} />
                  {gpsStatus === "active" ? "GPS" : gpsStatus === "error" ? "GPS Hata" : "GPS..."}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={updateLocationNow}
              disabled={locationUpdating}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-50"
              title="Konumu Şimdi Güncelle"
            >
              <MapPin className={`w-4 h-4 ${locationUpdating ? "animate-pulse text-primary" : ""}`} />
            </button>
            <button
              onClick={() => { setShowHistory(true); fetchHistory(); }}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              title="Geçmiş Siparişler"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              onClick={() => fetchOrders(true)}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              disabled={refreshing}
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onToggleDark}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              title={darkMode ? "Aydınlık mod" : "Karanlık mod"}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors text-xs font-semibold"
              title="Çıkış Yap"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>

      {/* Restoran kapalı uyarısı */}
      {restaurantOpen === false && (
        <div className="sticky top-[65px] z-50 max-w-lg mx-auto px-4 pt-2">
          <div className="bg-red-500 text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg shadow-red-500/30">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-sm">Restoran Şu An Kapalı</p>
              <p className="text-xs text-red-100">Çalışma saatleri dışında — yeni sipariş alınamaz</p>
            </div>
          </div>
        </div>
      )}

      {/* Gecikmiş Teslimat Uyarısı */}
      {overdueOrders.filter(o => !dismissedAlertIds.has(o.id)).length > 0 && (
        <div className="sticky top-[65px] z-50 max-w-lg mx-auto px-4 pt-2">
          <div className="bg-red-600 text-white rounded-2xl px-4 py-3 shadow-lg shadow-red-600/40 border-2 border-red-400 animate-pulse">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-black text-sm">⚠️ TESLİMAT SAATİ GEÇTİ!</p>
                {overdueOrders.filter(o => !dismissedAlertIds.has(o.id)).map(o => {
                  let deadlineStr = "";
                  if (o.estimatedDeliveryMinutes) {
                    const base = new Date(o.createdAt);
                    base.setMinutes(base.getMinutes() + o.estimatedDeliveryMinutes);
                    deadlineStr = `${String(base.getHours()).padStart(2,"0")}:${String(base.getMinutes()).padStart(2,"0")}`;
                  } else if (o.scheduledDeliveryTime) {
                    deadlineStr = o.scheduledDeliveryTime;
                  }
                  return (
                    <p key={o.id} className="text-xs text-red-100 mt-0.5">
                      Sipariş #{o.id} — {deadlineStr} teslimat bekleniyor
                    </p>
                  );
                })}
                <p className="text-[10px] text-red-200 mt-1">Her 3 dakikada uyarı tekrarlanır</p>
              </div>
              <button
                onClick={() => setDismissedAlertIds(prev => {
                  const next = new Set(prev);
                  overdueOrders.forEach(o => next.add(o.id));
                  return next;
                })}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors flex-shrink-0"
                title="Kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Yeni sipariş uyarısı */}
      {newOrderAlert && (
        <div className="sticky top-[65px] z-50 max-w-lg mx-auto px-4 pt-2">
          <div className="bg-primary text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-lg animate-bounce">
            <Bell className="w-5 h-5 shrink-0" />
            <div>
              <p className="font-bold text-sm">Yeni Sipariş Hazır!</p>
              <p className="text-xs opacity-90">Teslimat için yola çıkın.</p>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Otomasyon */}
        <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          <button
            onClick={() => setOtomasyonOpen(o => !o)}
            className="w-full px-4 py-3 bg-muted/40 flex items-center gap-2 hover:bg-muted/60 transition-colors text-left"
          >
            <Zap className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <span className="text-sm font-bold text-foreground flex-1">Otomasyon</span>
            {otomasyonOpen
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronRight className="w-4 h-4 text-muted-foreground" />
            }
          </button>
          {otomasyonOpen && (
          <div className="divide-y divide-border border-t border-border">

            {/* Sipariş Seç */}
            <div className="px-4 py-4 space-y-3">
              <div className="flex items-center gap-2">
                <Hash className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-bold text-foreground">Sipariş Seç</span>
              </div>
              <p className="text-xs text-muted-foreground">Sipariş numarasını girerek paketi üzerinize alın.</p>
              <div className="flex gap-2">
                <div className="flex-1">
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="1234"
                    value={pickupNumber}
                    onChange={e => setPickupNumber(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handlePickupByNumber()}
                    maxLength={4}
                    className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background text-foreground font-mono font-bold tracking-widest text-center focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                  />
                </div>
                <button
                  onClick={handlePickupByNumber}
                  disabled={pickupLoading || !pickupNumber.trim()}
                  className="flex items-center gap-2 bg-primary text-white text-sm font-bold px-4 py-2.5 rounded-xl hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
                >
                  {pickupLoading
                    ? <RefreshCw className="w-4 h-4 animate-spin" />
                    : <Package className="w-4 h-4" />
                  }
                  {pickupLoading ? "Alınıyor…" : "Paketi Al"}
                </button>
              </div>
              {pickupMsg && (
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold animate-in slide-in-from-top-2 duration-200 ${
                  pickupMsg.ok
                    ? "bg-green-50 text-green-700 border border-green-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}>
                  {pickupMsg.ok
                    ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    : <XCircle className="w-4 h-4 flex-shrink-0" />
                  }
                  {pickupMsg.text}
                </div>
              )}
            </div>

            {/* Ödeme Kodu */}
            <div className="px-4 py-4 space-y-3">
              <div className="flex items-center gap-2">
                <Hash className="w-3.5 h-3.5 text-violet-600" />
                <span className="text-xs font-bold text-foreground">Ödeme Kodu Gir</span>
              </div>
              <p className="text-xs text-muted-foreground">Yönetici size bir kod verdiyse buraya girin, tutar hesabınızdan düşülür.</p>
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="4 haneli kod"
                  value={payCode}
                  onChange={e => setPayCode(e.target.value.slice(0, 4))}
                  onKeyDown={e => e.key === "Enter" && handlePayCode()}
                  maxLength={4}
                  className="flex-1 px-4 py-2.5 border border-violet-200 dark:border-violet-700 rounded-xl text-sm bg-background text-foreground font-mono font-bold tracking-[0.25em] focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 text-center"
                />
                <button
                  onClick={handlePayCode}
                  disabled={payCodeLoading || payCode.trim().length !== 4}
                  className="flex items-center gap-2 bg-violet-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95"
                >
                  {payCodeLoading
                    ? <RefreshCw className="w-4 h-4 animate-spin" />
                    : <CheckCheck className="w-4 h-4" />
                  }
                  {payCodeLoading ? "..." : "Öde"}
                </button>
              </div>
              {payCodeMsg && (
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold animate-in slide-in-from-top-2 duration-200 ${
                  payCodeMsg.ok
                    ? "bg-green-50 text-green-700 border border-green-200 dark:bg-green-950/30 dark:border-green-800 dark:text-green-400"
                    : "bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/30 dark:border-red-800 dark:text-red-400"
                }`}>
                  {payCodeMsg.ok
                    ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    : <XCircle className="w-4 h-4 flex-shrink-0" />
                  }
                  {payCodeMsg.text}
                </div>
              )}
            </div>

            {/* Paket Değiş */}
            <div className="px-4 py-4 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-3.5 h-3.5 text-orange-500" />
                <span className="text-xs font-bold text-foreground">Paket Değiş</span>
              </div>
              <p className="text-xs text-muted-foreground">Üzerinizdeki paketi başka bir kuryeye devredin ya da başka kuryenin paketini alın.</p>

              {transferMode === null && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => { setTransferMode("create"); setTransferMsg(null); setTransferCode(null); }}
                    className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold hover:bg-orange-100 transition-colors dark:bg-orange-950/30 dark:border-orange-800 dark:text-orange-400"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    Kodu Oluştur
                  </button>
                  <button
                    onClick={() => { setTransferMode("accept"); setTransferMsg(null); }}
                    className="flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold hover:bg-blue-100 transition-colors dark:bg-blue-950/30 dark:border-blue-800 dark:text-blue-400"
                  >
                    <Package className="w-4 h-4" />
                    Kodu Gir
                  </button>
                </div>
              )}

              {transferMode === "create" && (
                <div className="space-y-3">
                  {!transferCode ? (
                    <>
                      <select
                        value={transferOrderId ?? ""}
                        onChange={e => setTransferOrderId(Number(e.target.value) || null)}
                        className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30"
                      >
                        <option value="">— Sipariş seçin —</option>
                        {activeOrders.filter(o => o.status === "on-the-way").map(o => (
                          <option key={o.id} value={o.id}>#{o.id} — {o.customerPhone}</option>
                        ))}
                      </select>
                      {activeOrders.filter(o => o.status === "on-the-way").length === 0 && (
                        <p className="text-xs text-muted-foreground italic">Yolda olan sipariş yok</p>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setTransferMode(null); setTransferOrderId(null); setTransferMsg(null); }}
                          className="flex-1 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-muted transition-colors"
                        >Geri</button>
                        <button
                          onClick={handleTransferCreate}
                          disabled={transferLoading || !transferOrderId}
                          className="flex-1 py-2 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-1"
                        >
                          {transferLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowLeftRight className="w-3.5 h-3.5" />}
                          {transferLoading ? "..." : "Kod Oluştur"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-xl p-4 text-center">
                        <p className="text-xs text-orange-600 dark:text-orange-400 font-semibold mb-1">Transfer Kodu</p>
                        <p className="text-3xl font-black font-mono tracking-[0.3em] text-orange-700 dark:text-orange-300">{transferCode}</p>
                        <p className="text-xs text-orange-500 mt-2">Bu kodu diğer kuryeyle paylaşın</p>
                      </div>
                      <button
                        onClick={handleTransferCancel}
                        className="w-full py-2 rounded-xl border border-red-200 text-red-500 text-xs font-semibold hover:bg-red-50 transition-colors"
                      >İptal Et & Kapat</button>
                    </div>
                  )}
                </div>
              )}

              {transferMode === "accept" && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="6 haneli kod"
                      value={transferInput}
                      onChange={e => setTransferInput(e.target.value.slice(0, 6))}
                      onKeyDown={e => e.key === "Enter" && handleTransferAccept()}
                      className="flex-1 px-4 py-2.5 border border-blue-200 dark:border-blue-700 rounded-xl text-sm bg-background text-foreground font-mono font-bold tracking-[0.25em] focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 text-center"
                    />
                    <button
                      onClick={handleTransferAccept}
                      disabled={transferLoading || transferInput.trim().length !== 6}
                      className="flex items-center gap-1.5 bg-blue-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-all active:scale-95"
                    >
                      {transferLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                      {transferLoading ? "..." : "Al"}
                    </button>
                  </div>
                  <button
                    onClick={() => { setTransferMode(null); setTransferInput(""); setTransferMsg(null); }}
                    className="w-full py-2 rounded-xl border border-border text-xs font-semibold hover:bg-muted transition-colors"
                  >Geri</button>
                </div>
              )}

              {transferMsg && (
                <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold animate-in slide-in-from-top-2 duration-200 ${
                  transferMsg.ok
                    ? "bg-green-50 text-green-700 border border-green-200 dark:bg-green-950/30 dark:border-green-800 dark:text-green-400"
                    : "bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/30 dark:border-red-800 dark:text-red-400"
                }`}>
                  {transferMsg.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <XCircle className="w-4 h-4 flex-shrink-0" />}
                  {transferMsg.text}
                </div>
              )}
            </div>

          </div>
          )}
        </div>

        {/* Puanlama Kartları */}
        <div className="grid grid-cols-2 gap-3">
          {/* Restoran Puanı */}
          <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Restoran Puanı</p>
            {restaurantRating && restaurantRating.count > 0 ? (
              <>
                <p className="text-2xl font-black text-foreground leading-none">
                  {restaurantRating.average.toFixed(1)}
                </p>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star
                      key={s}
                      size={12}
                      className={s <= Math.round(restaurantRating.average)
                        ? "fill-amber-400 text-amber-400"
                        : "fill-muted text-muted-foreground/30"}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">{restaurantRating.count} değerlendirme</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Henüz yok</p>
            )}
          </div>

          {/* Kurye Puanı */}
          <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Benim Puanım</p>
            {courierRating && courierRating.count > 0 ? (
              <>
                <p className="text-2xl font-black text-foreground leading-none">
                  {courierRating.average.toFixed(1)}
                </p>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star
                      key={s}
                      size={12}
                      className={s <= Math.round(courierRating.average)
                        ? "fill-amber-400 text-amber-400"
                        : "fill-muted text-muted-foreground/30"}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">{courierRating.count} değerlendirme</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Henüz yok</p>
            )}
          </div>
        </div>

        {/* Bugünkü Tahsilat */}
        {deliveredOrders.length > 0 && (
          <div className="bg-card rounded-2xl border border-border shadow-sm p-4">
            <p className="text-xs font-bold text-muted-foreground uppercase mb-3 tracking-wide">Bugünkü Tahsilat</p>
            <div className="flex items-end justify-between mb-3">
              <div>
                <p className="text-xs text-muted-foreground mb-0.5">Toplam</p>
                <p className="text-3xl font-black text-foreground">{formatCurrency(grandTotal)}</p>
              </div>
              <p className="text-xs text-muted-foreground pb-1">{deliveredOrders.length} teslimat</p>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="bg-green-50 dark:bg-green-950/30 rounded-xl px-3 py-2.5 border border-green-200 dark:border-green-800">
                <p className="text-xs font-semibold text-green-700 dark:text-green-400 mb-1">💵 Nakit</p>
                <p className="text-base font-black text-green-800 dark:text-green-300">{formatCurrency(cashTotal)}</p>
              </div>
              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-xl px-3 py-2.5 border border-blue-200 dark:border-blue-800">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 mb-1">💳 Kart</p>
                <p className="text-base font-black text-blue-800 dark:text-blue-300">{formatCurrency(cardTotal)}</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-950/30 rounded-xl px-3 py-2.5 border border-purple-200 dark:border-purple-800">
                <p className="text-xs font-semibold text-purple-700 dark:text-purple-400 mb-1">🌐 Online</p>
                <p className="text-base font-black text-purple-800 dark:text-purple-300">{formatCurrency(onlineTotal)}</p>
              </div>
            </div>
            {cashSummary && (() => {
              const allClear = cashSummary.pendingCash === 0 && cashSummary.pendingCard === 0;
              const hadActivity = cashSummary.cashCollected > 0 || cashSummary.cardCollected > 0 || cashSummary.cashEarned > 0 || cashSummary.cardEarned > 0;
              return (
                <>
                  {cashSummary.pendingCash > 0 && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl px-3 py-2.5 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">💵 Kalan Nakit</p>
                        {cashSummary.cashCollected > 0 && (
                          <p className="text-xs text-amber-600/70 dark:text-amber-500 mt-0.5">
                            {formatCurrency(cashSummary.cashCollected)} tahsil edildi, {formatCurrency(cashSummary.cashEarned)} toplam
                          </p>
                        )}
                      </div>
                      <p className="text-base font-black text-amber-700 dark:text-amber-400">{formatCurrency(cashSummary.pendingCash)}</p>
                    </div>
                  )}
                  {cashSummary.pendingCard > 0 && (
                    <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl px-3 py-2.5 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">💳 Kalan Kart Slipleri</p>
                        {cashSummary.cardCollected > 0 && (
                          <p className="text-xs text-amber-600/70 dark:text-amber-500 mt-0.5">
                            {formatCurrency(cashSummary.cardCollected)} tahsil edildi, {formatCurrency(cashSummary.cardEarned)} toplam
                          </p>
                        )}
                      </div>
                      <p className="text-base font-black text-amber-700 dark:text-amber-400">{formatCurrency(cashSummary.pendingCard)}</p>
                    </div>
                  )}
                  {allClear && hadActivity && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl px-3 py-2.5 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">✓ Kalan Bakiye</p>
                      <p className="text-base font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(0)}</p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Stats strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-primary">{activeOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Aktif</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-green-600">{deliveredOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">Teslim</p>
          </div>
          <div className="bg-card rounded-2xl border border-border p-3 text-center">
            <p className="text-2xl font-black text-destructive">{cancelledOrders.length}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">İptal/Red</p>
          </div>
        </div>

        {/* Manuel Görevler */}
        {manualTasks.filter(t => t.status !== "delivered").length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-primary" /> Yönetimden Görevler
            </h2>
            <div className="space-y-3">
              {manualTasks.filter(t => t.status !== "delivered").map(task => (
                <div key={task.id} className="bg-card rounded-2xl border-2 border-primary/30 p-4 flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Banknote className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-xl text-primary">₺{task.amount.toFixed(2)}</p>
                      {task.note && <p className="text-sm text-muted-foreground truncate">{task.note}</p>}
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      task.status === "accepted" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                    }`}>
                      {task.status === "accepted" ? "Kabul Edildi" : "Bekliyor"}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {task.status === "pending" && (
                      <button
                        onClick={() => actOnTask(task.id, "accept")}
                        disabled={taskActing === task.id}
                        className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4" /> Kabul Et
                      </button>
                    )}
                    {task.status === "accepted" && (
                      <button
                        onClick={() => actOnTask(task.id, "deliver")}
                        disabled={taskActing === task.id}
                        className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <PackageCheck className="w-4 h-4" /> Teslim Ettim
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Orders */}
        <section>
          <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" /> Aktif Siparişler
          </h2>

          {loading ? (
            <div className="space-y-3">
              {[1,2].map(i => <div key={i} className="h-28 bg-card rounded-2xl border border-border animate-pulse" />)}
            </div>
          ) : activeOrders.length === 0 ? (
            <div className="bg-card rounded-2xl border border-border p-8 text-center">
              <Package className="w-10 h-10 text-muted-foreground opacity-30 mx-auto mb-2" />
              <p className="text-muted-foreground text-sm font-medium">Aktif sipariş yok</p>
              <p className="text-muted-foreground text-xs mt-1">Yeni siparişler burada görünecek</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map(order => (
                <OrderCard
                  key={order.id}
                  order={order}
                  expanded={expandedId === order.id}
                  onToggle={() => setExpandedId(prev => prev === order.id ? null : order.id)}
                  onRejectRequest={() => setConfirmRejectId(order.id)}
                  onDeliverRequest={() => setConfirmDeliverId(order.id)}
                  onDepartRequest={() => handleDepart(order.id)}
                  formatTime={formatTime}
                  formatCurrency={formatCurrency}
                  statusLabel={STATUS_LABELS}
                  statusColor={STATUS_COLORS}
                  showReject={order.status === "on-the-way" && !order.pendingCourierRejection}
                  showDeliver={order.status === "on-the-way" && !order.pendingCourierRejection}
                  showDepart={order.status === "preparing" && !order.pendingCourierRejection}
                  departing={departingId === order.id}
                />
              ))}
            </div>
          )}
        </section>

        {/* Teslim Edildi */}
        {deliveredOrders.length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              Teslim Edildi
              <span className="ml-auto text-xs font-semibold text-green-600 bg-green-100 dark:bg-green-900/30 px-2 py-0.5 rounded-full">{deliveredOrders.length}</span>
            </h2>
            <div className="space-y-2">
              {deliveredOrders.map(order => (
                <PastOrderCard
                  key={order.id}
                  order={order}
                  formatTime={formatTime}
                  formatCurrency={formatCurrency}
                  variant="delivered"
                  onKmSaved={(id, km) => setOrders(prev => prev.map(o => o.id === id ? { ...o, deliveryKm: km } : o))}
                />
              ))}
            </div>
          </section>
        )}

        {/* İptal / Reddedildi */}
        {cancelledOrders.length > 0 && (
          <section>
            <h2 className="text-base font-bold text-foreground mb-3 flex items-center gap-2">
              <XCircle className="w-4 h-4 text-destructive" />
              İptal / Reddedildi
              <span className="ml-auto text-xs font-semibold text-destructive bg-red-100 dark:bg-red-900/30 px-2 py-0.5 rounded-full">{cancelledOrders.length}</span>
            </h2>
            <div className="space-y-2">
              {cancelledOrders.map(order => (
                <PastOrderCard key={order.id} order={order} formatTime={formatTime} formatCurrency={formatCurrency} variant="cancelled" />
              ))}
            </div>
          </section>
        )}

        <p className="text-center text-xs text-muted-foreground pb-4">
          Son güncelleme: {lastUpdated.toLocaleTimeString("tr-TR")}
        </p>
      </div>

      {/* Geçmiş Panel (Bottom Sheet) */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowHistory(false)}
          />
          <div className="relative bg-card rounded-t-3xl border-t border-border shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-border/50 flex-shrink-0">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                <h2 className="font-bold text-base">Geçmiş Siparişler</h2>
              </div>
              <button
                onClick={() => setShowHistory(false)}
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 px-4 py-4 space-y-2">
              {historyLoading ? (
                <div className="space-y-2">
                  {[1,2,3].map(i => <div key={i} className="h-16 bg-secondary rounded-xl animate-pulse" />)}
                </div>
              ) : historyOrders.length === 0 ? (
                <div className="py-12 text-center">
                  <Package className="w-10 h-10 text-muted-foreground opacity-30 mx-auto mb-2" />
                  <p className="text-muted-foreground text-sm">Geçmiş sipariş yok</p>
                </div>
              ) : (
                historyOrders.map(order => (
                  <HistoryOrderCard
                    key={order.id}
                    order={order}
                    formatTime={formatTime}
                    formatDate={formatDate}
                    formatCurrency={formatCurrency}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Deliver Payment Method Modal */}
      {confirmDeliverId !== null && (() => {
        const confirmOrder = orders.find(o => o.id === confirmDeliverId);
        const isOnline = confirmOrder?.paymentMethod === "online";
        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
            <div className="bg-card w-full max-w-sm rounded-3xl border border-border shadow-2xl p-6">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-emerald-500/10 rounded-2xl flex items-center justify-center">
                  <CheckCheck className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground">{isOnline ? "Online ödeme onayı" : "Ödeme nasıl yapıldı?"}</h3>
                  <p className="text-sm text-muted-foreground">#{confirmDeliverId} numaralı sipariş</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-5">
                {isOnline
                  ? "Bu sipariş online ödeme ile oluşturuldu. Ödeme alındıysa teslim edin."
                  : "Teslim etmeden önce müşterinin nasıl ödeme yaptığını seçin."}
              </p>
              {isOnline ? (
                <button
                  onClick={() => handleDeliver(confirmDeliverId!, "online")}
                  disabled={deliveringId !== null}
                  className="w-full flex flex-col items-center justify-center gap-2 py-5 rounded-2xl bg-purple-50 dark:bg-purple-900/20 border-2 border-purple-300 dark:border-purple-700 hover:bg-purple-100 dark:hover:bg-purple-900/40 active:scale-95 transition-all disabled:opacity-60 mb-3"
                >
                  <span className="text-3xl">🌐</span>
                  <span className="font-extrabold text-purple-700 dark:text-purple-400 text-base">Online Ödendi — Teslim Et</span>
                  {deliveringId !== null && <span className="text-xs text-muted-foreground">Kaydediliyor…</span>}
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <button
                    onClick={() => handleDeliver(confirmDeliverId!, "cash")}
                    disabled={deliveringId !== null}
                    className="flex flex-col items-center justify-center gap-2 py-5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/40 active:scale-95 transition-all disabled:opacity-60"
                  >
                    <span className="text-3xl">💵</span>
                    <span className="font-extrabold text-amber-700 dark:text-amber-400 text-base">Nakit</span>
                    {deliveringId !== null && <span className="text-xs text-muted-foreground">Kaydediliyor…</span>}
                  </button>
                  <button
                    onClick={() => handleDeliver(confirmDeliverId!, "card")}
                    disabled={deliveringId !== null}
                    className="flex flex-col items-center justify-center gap-2 py-5 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-900/40 active:scale-95 transition-all disabled:opacity-60"
                  >
                    <span className="text-3xl">💳</span>
                    <span className="font-extrabold text-blue-700 dark:text-blue-400 text-base">Kredi Kartı</span>
                    {deliveringId !== null && <span className="text-xs text-muted-foreground">Kaydediliyor…</span>}
                  </button>
                </div>
              )}
              <button
                onClick={() => setConfirmDeliverId(null)}
                disabled={deliveringId !== null}
                className="w-full py-3 font-bold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors text-sm disabled:opacity-50"
              >
                {isOnline ? "İptal Et" : "Vazgeç"}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Reject Confirmation Modal */}
      {confirmRejectId !== null && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center p-4">
          <div className="bg-card w-full max-w-sm rounded-3xl border border-border shadow-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-destructive/10 rounded-2xl flex items-center justify-center">
                <XCircle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Siparişi Reddet</h3>
                <p className="text-sm text-muted-foreground">#{confirmRejectId} numaralı sipariş</p>
              </div>
            </div>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Red sebebi (isteğe bağlı)"
              className="w-full border border-border rounded-xl px-3 py-2.5 text-sm bg-background text-foreground resize-none mb-4 outline-none focus:ring-2 focus:ring-primary/30"
              rows={2}
            />
            <div className="flex gap-3">
              <button
                onClick={() => { setConfirmRejectId(null); setRejectReason(""); }}
                className="flex-1 py-3 font-bold text-muted-foreground hover:text-foreground rounded-xl border border-border transition-colors"
              >
                Vazgeç
              </button>
              <button
                onClick={() => handleReject(confirmRejectId!)}
                disabled={rejectingId !== null}
                className="flex-1 py-3 bg-destructive text-white font-bold rounded-xl hover:bg-red-600 transition-colors disabled:opacity-70"
              >
                {rejectingId !== null ? "Reddediliyor..." : "Reddet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PastOrderCard({
  order,
  formatTime,
  formatCurrency,
  variant,
  onKmSaved,
}: {
  order: Order;
  formatTime: (s: string) => string;
  formatCurrency: (n: number) => string;
  variant: "delivered" | "cancelled";
  onKmSaved?: (orderId: number, km: number | null) => void;
}) {
  const isDelivered = variant === "delivered";
  const [kmInput, setKmInput] = useState(order.deliveryKm != null ? String(order.deliveryKm) : "");
  const [kmSaving, setKmSaving] = useState(false);
  const [kmEditing, setKmEditing] = useState(false);
  const { toast } = useToast();

  const saveKm = async () => {
    const val = kmInput.trim() === "" ? null : parseFloat(kmInput.replace(",", "."));
    if (val !== null && (isNaN(val) || val < 0)) {
      toast({ title: "Geçersiz km", variant: "destructive" });
      return;
    }
    setKmSaving(true);
    try {
      const res = await fetch(`${API}/orders/${order.id}/delivery-km`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deliveryKm: val }),
      });
      if (res.ok) {
        onKmSaved?.(order.id, val);
        setKmEditing(false);
        toast({ title: val != null ? `${val} km kaydedildi` : "Km silindi" });
      }
    } finally {
      setKmSaving(false);
    }
  };

  return (
    <div className={`bg-card rounded-xl border p-3 flex flex-col gap-1.5 ${isDelivered ? "border-green-200 dark:border-green-900/40" : "border-red-200 dark:border-red-900/40"}`}>
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm text-foreground">#{order.id}</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${isDelivered ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-destructive dark:bg-red-900/30"}`}>
          {isDelivered ? "✓ Teslim" : "✕ İptal"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-2 leading-tight">{order.deliveryAddress}</p>

      {/* Km — sadece teslim edildi için (otomatik hesaplanan, manuel düzeltilebilir) */}
      {isDelivered && (
        <div className="flex items-center gap-2 mt-0.5">
          <Route className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
          {kmEditing ? (
            <div className="flex items-center gap-1.5 flex-1">
              <input
                type="number"
                min="0"
                max="999"
                step="0.1"
                value={kmInput}
                onChange={e => setKmInput(e.target.value)}
                placeholder="km girin"
                className="w-24 text-xs border border-blue-300 dark:border-blue-700 rounded-lg px-2 py-1 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-blue-400"
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") saveKm(); if (e.key === "Escape") setKmEditing(false); }}
              />
              <span className="text-xs text-muted-foreground">km</span>
              <button
                onClick={saveKm}
                disabled={kmSaving}
                className="p-1 rounded-md bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50 transition-colors"
              >
                <Check className="w-3 h-3" />
              </button>
              <button
                onClick={() => setKmEditing(false)}
                className="p-1 rounded-md bg-secondary text-muted-foreground hover:bg-secondary/80 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 flex-1">
              {order.deliveryKm != null ? (
                <>
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded-full">
                    {order.deliveryKm} km
                  </span>
                  <span className="text-[10px] text-muted-foreground">otomatik</span>
                  <button onClick={() => setKmEditing(true)} className="ml-auto opacity-50 hover:opacity-100 transition-opacity">
                    <Pencil className="w-3 h-3 text-muted-foreground" />
                  </button>
                </>
              ) : (
                <span className="text-xs text-muted-foreground italic">GPS konumu alınamadı</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Fiyat ve ödeme yöntemi — sadece görüntüleme */}
      <div className="flex items-center justify-between mt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {order.discountPercent ? (
            <>
              <span className="text-xs text-muted-foreground line-through">{formatCurrency(order.totalPrice)}</span>
              <span className="text-sm font-black text-emerald-600">{formatCurrency(order.totalPrice * (1 - order.discountPercent / 100))}</span>
              <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded-full">%{order.discountPercent} İndirim</span>
            </>
          ) : (
            <span className={`text-sm font-black ${isDelivered ? "text-foreground" : "text-muted-foreground"}`}>{formatCurrency(order.totalPrice)}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-md ${order.paymentMethod === "cash" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : order.paymentMethod === "online" ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"}`}>
            {order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "online" ? "Online" : "Kart"}
          </span>
          <span className="text-xs text-muted-foreground">{formatTime(order.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

function HistoryOrderCard({
  order,
  formatTime,
  formatDate,
  formatCurrency,
}: {
  order: Order;
  formatTime: (s: string) => string;
  formatDate: (s: string) => string;
  formatCurrency: (n: number) => string;
}) {
  const isDelivered = order.status === "delivered";
  const isRejected = order.status === "rejected";

  return (
    <div className={`bg-secondary/50 rounded-xl border p-3 flex flex-col gap-1 ${isDelivered ? "border-green-200/50 dark:border-green-900/30" : isRejected ? "border-red-200/50 dark:border-red-900/30" : "border-border/50"}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-foreground">#{order.id}</span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
            isDelivered ? "bg-green-100 text-green-700" :
            isRejected ? "bg-red-100 text-destructive" :
            "bg-secondary text-muted-foreground"
          }`}>
            {isDelivered ? "Teslim" : isRejected ? "İptal" : order.status}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">{formatDate(order.createdAt)} {formatTime(order.createdAt)}</span>
      </div>
      <p className="text-xs text-muted-foreground line-clamp-1">{order.deliveryAddress}</p>
      <div className="flex items-center justify-between mt-0.5">
        {order.discountPercent ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground line-through">{formatCurrency(order.totalPrice)}</span>
            <span className="text-xs font-bold text-emerald-600">{formatCurrency(order.totalPrice * (1 - order.discountPercent / 100))}</span>
            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-1 rounded">%{order.discountPercent}</span>
          </div>
        ) : (
          <span className="text-xs font-bold text-foreground">{formatCurrency(order.totalPrice)}</span>
        )}
        <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-md ${order.paymentMethod === "cash" ? "bg-green-100 text-green-700" : order.paymentMethod === "online" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
          {order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "online" ? "Online" : "Kart"}
        </span>
      </div>
    </div>
  );
}

type OrderCardProps = {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  onRejectRequest: () => void;
  onDeliverRequest: () => void;
  onDepartRequest: () => void;
  formatTime: (s: string) => string;
  formatCurrency: (n: number) => string;
  statusLabel: Record<string, string>;
  statusColor: Record<string, string>;
  showReject: boolean;
  showDeliver: boolean;
  showDepart: boolean;
  departing: boolean;
};

function OrderCard({ order, expanded, onToggle, onRejectRequest, onDeliverRequest, onDepartRequest, formatTime, formatCurrency, statusLabel, statusColor, showReject, showDeliver, showDepart, departing }: OrderCardProps) {
  const items = (order.items ?? []) as OrderItem[];

  return (
    <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full px-4 py-4 text-left hover:bg-secondary/30 transition-colors"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {expanded ? <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-foreground">#{order.id}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${statusColor[order.status]}`}>
                  {statusLabel[order.status]}
                </span>
                {order.pendingCourierRejection && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 animate-pulse">
                    ⏳ Red Beklemede
                  </span>
                )}
                {(() => {
                  if (order.scheduledDeliveryTime) {
                    return <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400">🕐 {order.scheduledDeliveryTime}</span>;
                  }
                  if (order.estimatedDeliveryMinutes) {
                    const base = new Date(order.createdAt);
                    base.setMinutes(base.getMinutes() + order.estimatedDeliveryMinutes);
                    const hh = String(base.getHours()).padStart(2, "0");
                    const mm = String(base.getMinutes()).padStart(2, "0");
                    return <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400">🕐 {hh}:{mm}</span>;
                  }
                  return null;
                })()}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 max-w-[200px]">
                {order.deliveryAddress}
              </p>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            {order.discountPercent ? (
              <>
                <p className="text-xs text-muted-foreground line-through">{formatCurrency(order.totalPrice)}</p>
                <p className="font-black text-emerald-600 text-sm">{formatCurrency(order.totalPrice * (1 - order.discountPercent / 100))}</p>
                <span className="text-[10px] font-bold text-emerald-600">%{order.discountPercent} İndirim</span>
              </>
            ) : (
              <p className="font-black text-primary text-sm">{formatCurrency(order.totalPrice)}</p>
            )}
            <p className="text-xs text-muted-foreground">{formatTime(order.createdAt)}</p>
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border/60 px-4 pb-4 pt-3 space-y-4">
          {/* Address & Phone */}
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">{order.deliveryAddress}</p>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.deliveryAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-2.5 bg-primary text-white font-bold rounded-xl text-sm hover:bg-primary/90 active:scale-95 transition-all"
            >
              <Navigation className="w-4 h-4" />
              Haritada Gör
            </a>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-primary flex-shrink-0" />
              <a href={`tel:${order.phoneNumber}`} className="text-sm text-primary font-semibold">
                {formatPhone(order.phoneNumber)}
              </a>
            </div>
          </div>

          {/* Tahmini Teslimat Saati */}
          {(order.scheduledDeliveryTime || order.estimatedDeliveryMinutes) && (() => {
            let timeStr = "";
            let label = "";
            if (order.scheduledDeliveryTime) {
              timeStr = order.scheduledDeliveryTime;
            } else if (order.estimatedDeliveryMinutes) {
              const base = new Date(order.createdAt);
              base.setMinutes(base.getMinutes() + order.estimatedDeliveryMinutes);
              const hh = String(base.getHours()).padStart(2, "0");
              const mm = String(base.getMinutes()).padStart(2, "0");
              timeStr = `${hh}:${mm}`;
              label = order.estimatedDeliveryMinutes < 60 ? `${order.estimatedDeliveryMinutes} dk` : "1 saat";
            }
            return (
              <div className="flex items-center gap-2 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-xl px-3 py-2.5">
                <span className="text-lg">🕐</span>
                <div>
                  <p className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wide">Tahmini Teslimat</p>
                  <p className="text-base font-black text-orange-700 dark:text-orange-300">{timeStr}{label ? <span className="text-xs font-semibold ml-1.5 opacity-70">({label})</span> : null}</p>
                </div>
              </div>
            );
          })()}

          {/* Items */}
          <div className="bg-secondary/40 rounded-xl p-3 space-y-1.5">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">Sipariş İçeriği</p>
            {items.map((item, i) => (
              <div key={i} className="flex justify-between items-center text-sm">
                <span className="text-foreground">{item.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-muted-foreground">×{item.quantity}</span>
                  <span className="font-semibold text-foreground">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              </div>
            ))}
            <div className="flex justify-between items-center text-sm pt-2 border-t border-border/60">
              <span className="font-bold text-foreground">Toplam</span>
              <span className="font-black text-primary">{formatCurrency(order.totalPrice)}</span>
            </div>
          </div>

          {/* Payment */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Ödeme: <span className="font-semibold text-foreground">{order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "online" ? "Online" : "Kart"}</span></span>
            {order.note && <span className="text-amber-600 font-medium">Not: {order.note}</span>}
          </div>

          {/* Action buttons */}
          {(showDeliver || showReject || showDepart) && (
            <div className="flex gap-2 pt-1">
              {showDepart && (
                <button
                  onClick={onDepartRequest}
                  disabled={departing}
                  className="flex-1 py-3 bg-primary text-white font-bold rounded-xl hover:bg-primary/90 active:scale-95 transition-all text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-70"
                >
                  <Navigation className="w-4 h-4" />
                  {departing ? "Kaydediliyor..." : "Yola Çıkıyorum"}
                </button>
              )}
              {showDeliver && (
                <button
                  onClick={onDeliverRequest}
                  className="flex-1 py-3 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 active:scale-95 transition-all text-sm flex items-center justify-center gap-2 shadow-sm"
                >
                  <CheckCheck className="w-4 h-4" />
                  Teslim Edildi
                </button>
              )}
              {showReject && (
                <button
                  onClick={onRejectRequest}
                  className="flex-1 py-3 border border-destructive/40 text-destructive font-bold rounded-xl hover:bg-destructive/10 transition-colors text-sm"
                >
                  Reddet
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
