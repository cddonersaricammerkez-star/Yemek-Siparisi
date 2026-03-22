import { useState, useEffect, useCallback } from "react";
import { Send, Trash2, Users, User, CheckCheck, Clock, MessageSquare, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = "/api";

type Courier = { id: number; firstName: string; lastName: string; isActive: boolean };

type ReadInfo = { courierId: number; courierName: string; readAt: string };

type Notification = {
  id: number;
  courierId: number | null;
  courierName: string | null;
  message: string;
  sentAt: string;
  reads: ReadInfo[];
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Messages() {
  const { toast } = useToast();
  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);

  const [selectedCourierId, setSelectedCourierId] = useState<number | "all">("all");
  const [message, setMessage] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      const [cRes, nRes] = await Promise.all([
        fetch(`${API}/couriers`),
        fetch(`${API}/courier-notifications`),
      ]);
      if (cRes.ok) setCouriers(await cRes.json());
      if (nRes.ok) setNotifications(await nRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, [fetchAll]);

  const handleSend = async () => {
    if (!message.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/courier-notifications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courierId: selectedCourierId === "all" ? null : selectedCourierId,
          message: message.trim(),
        }),
      });
      if (!res.ok) throw new Error();
      setMessage("");
      toast({ title: "Mesaj gönderildi ✓" });
      await fetchAll();
    } catch {
      toast({ title: "Mesaj gönderilemedi", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeleting(id);
    try {
      const res = await fetch(`${API}/courier-notifications/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setNotifications(prev => prev.filter(n => n.id !== id));
      toast({ title: "Mesaj silindi" });
    } catch {
      toast({ title: "Silinemedi", variant: "destructive" });
    } finally {
      setDeleting(null);
    }
  };

  const activeCouriers = couriers.filter(c => c.isActive);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-foreground">Kurye Mesajları</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Kuryeye anlık mesaj gönder</p>
        </div>
        <button
          onClick={fetchAll}
          className="p-2 rounded-xl hover:bg-secondary transition-colors text-muted-foreground"
          title="Yenile"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Mesaj Gönder Kartı */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle">
        <h2 className="font-bold text-base mb-4 flex items-center gap-2">
          <Send className="w-4 h-4 text-primary" />
          Yeni Mesaj
        </h2>

        {/* Alıcı seç */}
        <div className="mb-4">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide block mb-2">Alıcı</label>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedCourierId("all")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all ${
                selectedCourierId === "all"
                  ? "bg-primary text-white border-primary"
                  : "bg-secondary border-border text-foreground hover:border-primary/40"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Tüm Kuryeler
            </button>
            {activeCouriers.map(c => (
              <button
                key={c.id}
                onClick={() => setSelectedCourierId(c.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border-2 transition-all ${
                  selectedCourierId === c.id
                    ? "bg-primary text-white border-primary"
                    : "bg-secondary border-border text-foreground hover:border-primary/40"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                {c.firstName} {c.lastName}
              </button>
            ))}
          </div>
        </div>

        {/* Mesaj alanı */}
        <textarea
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Mesajınızı yazın..."
          rows={3}
          maxLength={500}
          className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-all"
        />
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-muted-foreground">{message.length}/500</span>
          <button
            onClick={handleSend}
            disabled={sending || !message.trim()}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sending ? (
              <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Gönder
          </button>
        </div>
      </div>

      {/* Gönderilen mesajlar */}
      <div className="bg-card border border-border/50 rounded-3xl p-6 shadow-subtle">
        <h2 className="font-bold text-base mb-4 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-primary" />
          Gönderilen Mesajlar
          {notifications.length > 0 && (
            <span className="ml-auto text-xs bg-secondary text-muted-foreground px-2 py-0.5 rounded-full font-semibold">
              {notifications.length}
            </span>
          )}
        </h2>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map(i => (
              <div key={i} className="h-20 rounded-2xl bg-secondary animate-pulse" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm">Henüz mesaj gönderilmedi</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(n => (
              <div key={n.id} className="border border-border/50 rounded-2xl p-4 hover:bg-secondary/20 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      {n.courierId ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 px-2 py-0.5 rounded-full">
                          <User className="w-3 h-3" />
                          {n.courierName}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400 px-2 py-0.5 rounded-full">
                          <Users className="w-3 h-3" />
                          Tüm Kuryeler
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(n.sentAt)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-foreground leading-snug">{n.message}</p>

                    {/* Okuyanlar */}
                    <div className="mt-2">
                      {n.reads.length === 0 ? (
                        <span className="text-xs text-muted-foreground">Henüz okunmadı</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {n.reads.map(r => (
                            <span key={r.courierId} className="inline-flex items-center gap-1 text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-2 py-0.5 rounded-full font-semibold">
                              <CheckCheck className="w-3 h-3" />
                              {r.courierName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(n.id)}
                    disabled={deleting === n.id}
                    className="flex-shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-40"
                  >
                    {deleting === n.id ? (
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
