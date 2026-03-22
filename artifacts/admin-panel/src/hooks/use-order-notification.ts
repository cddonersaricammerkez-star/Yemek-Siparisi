import { useEffect, useRef } from "react";

function playDingSound() {
  try {
    const ctx = new AudioContext();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -6;
    compressor.knee.value = 3;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.002;
    compressor.release.value = 0.15;
    compressor.connect(ctx.destination);

    const playNote = (freq: number, startTime: number, duration: number, vol: number) => {
      // Square + sine layered for punch + tone
      ["square", "sine"].forEach((type, i) => {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.connect(gainNode);
        gainNode.connect(compressor);
        osc.type = type as OscillatorType;
        osc.frequency.setValueAtTime(freq, startTime);
        const g = i === 0 ? vol * 0.75 : vol * 0.5;
        gainNode.gain.setValueAtTime(0, startTime);
        gainNode.gain.linearRampToValueAtTime(g, startTime + 0.015);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.02);
      });
    };

    const now = ctx.currentTime;
    // Three ascending notes, higher volume
    playNote(880,  now,       0.35, 0.9);
    playNote(1100, now + 0.2, 0.35, 0.85);
    playNote(1320, now + 0.4, 0.55, 0.8);
    // Repeat once after a short pause for extra attention
    playNote(880,  now + 0.85, 0.3, 0.85);
    playNote(1100, now + 1.05, 0.3, 0.8);
    playNote(1320, now + 1.25, 0.5, 0.75);

    setTimeout(() => ctx.close(), 3000);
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
