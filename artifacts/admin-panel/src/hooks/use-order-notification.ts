import { useEffect, useRef } from "react";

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
    // AudioContext not available
  }
}

const MAX_RINGS = 5;

export function useOrderNotification(
  orders: Array<{ id: number; status: string }> | undefined,
  onNewOrder?: () => void
) {
  const knownIdsRef = useRef<Set<number> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringCountRef = useRef<number>(0);
  const onNewOrderRef = useRef(onNewOrder);
  onNewOrderRef.current = onNewOrder;

  const stopAlert = () => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    ringCountRef.current = 0;
  };

  const startAlert = () => {
    stopAlert();
    playDingSound();
    onNewOrderRef.current?.();
    ringCountRef.current = 1;
    intervalRef.current = setInterval(() => {
      if (ringCountRef.current >= MAX_RINGS) {
        stopAlert();
        return;
      }
      playDingSound();
      ringCountRef.current += 1;
    }, 3000);
  };

  useEffect(() => {
    if (!orders) return;

    const pendingIds = new Set(
      orders.filter((o) => o.status === "pending").map((o) => o.id)
    );

    // First load: record current state, alert if already pending
    if (knownIdsRef.current === null) {
      knownIdsRef.current = pendingIds;
      if (pendingIds.size > 0) startAlert();
      return;
    }

    const hasNewOrder = [...pendingIds].some((id) => !knownIdsRef.current!.has(id));

    if (hasNewOrder) {
      // New pending order arrived → start alert
      startAlert();
    } else {
      // No new orders → stop any ongoing alert
      stopAlert();
    }

    knownIdsRef.current = pendingIds;
  }, [orders]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
    };
  }, []);
}
