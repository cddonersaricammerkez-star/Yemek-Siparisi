import { useEffect, useRef, useCallback } from "react";

function playDingSound() {
  try {
    const ctx = new AudioContext();

    const playNote = (freq: number, startTime: number, duration: number, gain: number) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.start(startTime);
      osc.stop(startTime + duration);
    };

    const now = ctx.currentTime;
    // Three ascending notes: a friendly "ding ding ding"
    playNote(880, now, 0.4, 0.5);
    playNote(1100, now + 0.18, 0.4, 0.4);
    playNote(1320, now + 0.36, 0.6, 0.35);

    setTimeout(() => ctx.close(), 2000);
  } catch {
    // AudioContext blocked or unsupported — silently ignore
  }
}

export function useOrderNotification(
  orders: Array<{ id: number; status: string }> | undefined,
  onNewOrder?: () => void
) {
  const knownIdsRef = useRef<Set<number> | null>(null);
  const onNewOrderRef = useRef(onNewOrder);
  onNewOrderRef.current = onNewOrder;

  const checkNewOrders = useCallback(
    (currentOrders: Array<{ id: number; status: string }>) => {
      const currentPendingIds = new Set(
        currentOrders.filter((o) => o.status === "pending").map((o) => o.id)
      );

      // First load — just record the existing IDs, no alert
      if (knownIdsRef.current === null) {
        knownIdsRef.current = currentPendingIds;
        return;
      }

      const newIds: number[] = [];
      currentPendingIds.forEach((id) => {
        if (!knownIdsRef.current!.has(id)) {
          newIds.push(id);
        }
      });

      if (newIds.length > 0) {
        playDingSound();
        onNewOrderRef.current?.();
      }

      knownIdsRef.current = currentPendingIds;
    },
    []
  );

  useEffect(() => {
    if (!orders) return;
    checkNewOrders(orders);
  }, [orders, checkNewOrders]);
}
