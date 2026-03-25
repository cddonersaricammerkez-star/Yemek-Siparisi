import { useEffect, useRef } from "react";

// Admin panelinden manuel girilen siparişlerin ID'leri — bunlar için ses çalınmaz
const _adminCreatedIds = new Set<number>();
export function addAdminCreatedOrder(id: number) {
  _adminCreatedIds.add(id);
}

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
    playNote(880,  now,       0.35, 0.9);
    playNote(1100, now + 0.2, 0.35, 0.85);
    playNote(1320, now + 0.4, 0.55, 0.8);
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
  onNewOrder?: () => void,
  muted?: boolean
) {
  const knownIdsRef = useRef<Set<number> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringCountRef = useRef<number>(0);
  const onNewOrderRef = useRef(onNewOrder);
  const mutedRef = useRef(muted);
  onNewOrderRef.current = onNewOrder;
  mutedRef.current = muted;

  const stopAlert = () => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    ringCountRef.current = 0;
  };

  const startAlert = () => {
    stopAlert();
    if (!mutedRef.current) playDingSound();
    onNewOrderRef.current?.();
    ringCountRef.current = 1;
    intervalRef.current = setInterval(() => {
      if (ringCountRef.current >= MAX_RINGS) {
        stopAlert();
        return;
      }
      if (!mutedRef.current) playDingSound();
      ringCountRef.current += 1;
    }, 3000);
  };

  useEffect(() => {
    if (!orders) return;

    const pendingIds = new Set(
      orders
        .filter((o) => o.status === "pending" && !_adminCreatedIds.has(o.id))
        .map((o) => o.id)
    );

    if (knownIdsRef.current === null) {
      knownIdsRef.current = pendingIds;
      if (pendingIds.size > 0) startAlert();
      return;
    }

    const hasNewOrder = [...pendingIds].some((id) => !knownIdsRef.current!.has(id));

    if (hasNewOrder) {
      startAlert();
    } else {
      stopAlert();
    }

    knownIdsRef.current = pendingIds;
  }, [orders]);

  useEffect(() => {
    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
    };
  }, []);
}
