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
    playNote(880, now, 0.4, 0.5);
    playNote(1100, now + 0.18, 0.4, 0.4);
    playNote(1320, now + 0.36, 0.6, 0.35);

    setTimeout(() => ctx.close(), 2000);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function useOrderNotification(
  orders: Array<{ id: number; status: string }> | undefined,
  onNewOrder?: () => void
) {
  const knownIdsRef = useRef<Set<number> | null>(null);
  const repeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onNewOrderRef = useRef(onNewOrder);
  onNewOrderRef.current = onNewOrder;

  const stopRepeating = useCallback(() => {
    if (repeatIntervalRef.current !== null) {
      clearInterval(repeatIntervalRef.current);
      repeatIntervalRef.current = null;
    }
  }, []);

  const startRepeating = useCallback(() => {
    if (repeatIntervalRef.current !== null) return;
    playDingSound();
    onNewOrderRef.current?.();
    repeatIntervalRef.current = setInterval(() => {
      playDingSound();
    }, 3000);
  }, []);

  const checkNewOrders = useCallback(
    (currentOrders: Array<{ id: number; status: string }>) => {
      const currentPendingIds = new Set(
        currentOrders.filter((o) => o.status === "pending").map((o) => o.id)
      );

      // First load — just record existing IDs, no alert
      if (knownIdsRef.current === null) {
        knownIdsRef.current = currentPendingIds;
        // If there are already pending orders on first load, start repeating
        if (currentPendingIds.size > 0) {
          startRepeating();
        }
        return;
      }

      const hasNew = [...currentPendingIds].some(
        (id) => !knownIdsRef.current!.has(id)
      );

      if (hasNew) {
        // New order arrived — start/restart the repeating alert
        stopRepeating();
        startRepeating();
      } else if (currentPendingIds.size === 0) {
        // All pending orders handled — stop alerts
        stopRepeating();
      }

      knownIdsRef.current = currentPendingIds;
    },
    [startRepeating, stopRepeating]
  );

  useEffect(() => {
    if (!orders) return;
    checkNewOrders(orders);
  }, [orders, checkNewOrders]);

  // Clean up interval on unmount
  useEffect(() => {
    return () => stopRepeating();
  }, [stopRepeating]);
}
