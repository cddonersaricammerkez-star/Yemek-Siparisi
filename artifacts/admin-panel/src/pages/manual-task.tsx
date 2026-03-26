import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Send, PackageCheck, Hourglass, Clock, Trash2 } from "lucide-react";

type Courier = { id: number; firstName: string; lastName: string; isActive: boolean };
type ManualTask = { id: number; courierId: number; amount: number; note: string | null; status: string; createdAt: string };

export default function ManualTask() {
  const { toast } = useToast();
  const [allCouriers, setAllCouriers] = useState<Courier[]>([]);
  const [manualCourierId, setManualCourierId] = useState("");
  const [manualAmount, setManualAmount] = useState("");
  const [manualNote, setManualNote] = useState("");
  const [sendingTask, setSendingTask] = useState(false);
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);
  const [manualTasks, setManualTasks] = useState<ManualTask[]>([]);

  const loadManualTasks = useCallback(async () => {
    const res = await fetch("/api/couriers/manual-tasks", { cache: "no-cache" });
    if (res.ok) setManualTasks(await res.json());
  }, []);

  useEffect(() => {
    fetch("/api/couriers").then(r => r.ok ? r.json() : []).then(setAllCouriers);
    loadManualTasks();
  }, [loadManualTasks]);

  const sendManualTask = async () => {
    if (!manualCourierId || !manualAmount || Number(manualAmount) <= 0) return;
    setSendingTask(true);
    try {
      const res = await fetch("/api/couriers/manual-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courierId: Number(manualCourierId),
          amount: Number(manualAmount),
          note: manualNote || undefined,
        }),
      });
      if (res.ok) {
        toast({ title: "Görev gönderildi" });
        setManualAmount("");
        setManualNote("");
        loadManualTasks();
      } else {
        toast({ title: "Hata", description: "Görev gönderilemedi", variant: "destructive" });
      }
    } finally {
      setSendingTask(false);
    }
  };

  const deleteManualTask = async (id: number) => {
    setDeletingTaskId(id);
    try {
      const res = await fetch(`/api/couriers/manual-tasks/${id}`, { method: "DELETE" });
      if (res.ok) {
        toast({ title: "Görev silindi" });
        loadManualTasks();
      }
    } finally {
      setDeletingTaskId(null);
    }
  };

  const pendingTasks = manualTasks.filter(t => t.status === "pending");
  const acceptedTasks = manualTasks.filter(t => t.status === "accepted");
  const deliveredTasks = manualTasks.filter(t => t.status === "delivered");

  function TaskRow({ task }: { task: ManualTask }) {
    const courier = allCouriers.find(c => c.id === task.courierId);
    const statusIcon =
      task.status === "delivered" ? <PackageCheck className="w-4 h-4 text-green-500" /> :
      task.status === "accepted"  ? <Hourglass className="w-4 h-4 text-blue-500" /> :
                                    <Clock className="w-4 h-4 text-amber-500" />;
    const statusLabel =
      task.status === "delivered" ? "Teslim edildi" :
      task.status === "accepted"  ? "Kabul edildi"  : "Bekliyor";

    return (
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-secondary/40 text-sm">
        {statusIcon}
        <span className="font-semibold">
          {courier ? `${courier.firstName} ${courier.lastName}` : `Kurye #${task.courierId}`}
        </span>
        <span className="font-bold text-primary">₺{Number(task.amount).toFixed(2)}</span>
        {task.note && (
          <span className="text-muted-foreground truncate flex-1">{task.note}</span>
        )}
        <span className="ml-auto text-xs text-muted-foreground whitespace-nowrap">{statusLabel}</span>
        <button
          onClick={() => deleteManualTask(task.id)}
          disabled={deletingTaskId === task.id}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40 flex-shrink-0"
          title="Görevi Sil"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto py-2">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Send className="w-6 h-6 text-primary" /> Manuel Paket Gönder
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Kuryelere manuel paket görevi atayın.
        </p>
      </div>

      {/* Form */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <h2 className="font-semibold text-foreground">Yeni Görev</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <select
            value={manualCourierId}
            onChange={e => setManualCourierId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Kurye seç…</option>
            {allCouriers.filter(c => c.isActive).map(c => (
              <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Tutar (₺)"
            value={manualAmount}
            onChange={e => setManualAmount(e.target.value)}
            className="w-36 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <input
            type="text"
            placeholder="Not (opsiyonel)"
            value={manualNote}
            onChange={e => setManualNote(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <button
            onClick={sendManualTask}
            disabled={sendingTask || !manualCourierId || !manualAmount || Number(manualAmount) <= 0}
            className="px-5 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl font-semibold text-sm transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            {sendingTask ? "Gönderiliyor…" : "Gönder"}
          </button>
        </div>
      </div>

      {/* Bekleyen */}
      {pendingTasks.length > 0 && (
        <div className="bg-card border border-amber-200 dark:border-amber-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Clock className="w-4 h-4" /> Bekleyen Görevler
            <span className="ml-auto text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full">
              {pendingTasks.length}
            </span>
          </h2>
          <div className="space-y-2">
            {pendingTasks.map(t => <TaskRow key={t.id} task={t} />)}
          </div>
        </div>
      )}

      {/* Kabul Edildi */}
      {acceptedTasks.length > 0 && (
        <div className="bg-card border border-blue-200 dark:border-blue-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-2">
            <Hourglass className="w-4 h-4" /> Kabul Edilen Görevler
            <span className="ml-auto text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
              {acceptedTasks.length}
            </span>
          </h2>
          <div className="space-y-2">
            {acceptedTasks.map(t => <TaskRow key={t.id} task={t} />)}
          </div>
        </div>
      )}

      {/* Teslim Edildi */}
      {deliveredTasks.length > 0 && (
        <div className="bg-card border border-green-200 dark:border-green-800 rounded-2xl p-5 space-y-3">
          <h2 className="font-semibold text-green-700 dark:text-green-400 flex items-center gap-2">
            <PackageCheck className="w-4 h-4" /> Teslim Edilen Görevler
            <span className="ml-auto text-xs bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">
              {deliveredTasks.length}
            </span>
          </h2>
          <div className="space-y-2">
            {deliveredTasks.map(t => <TaskRow key={t.id} task={t} />)}
          </div>
        </div>
      )}

      {manualTasks.length === 0 && (
        <div className="text-center py-16 text-muted-foreground text-sm">
          Henüz manuel görev yok.
        </div>
      )}
    </div>
  );
}
