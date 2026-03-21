import { useState, useEffect } from "react";
import { Lock, RefreshCw, Delete } from "lucide-react";

const API = "/api";

const ROWS = [["1","2","3"],["4","5","6"],["7","8","9"],["⌫","0",""]];

export function PinScreen({ title, onUnlock }: { title: string; onUnlock: () => void }) {
  const [digits, setDigits] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "checking" | "error">("idle");

  const verify = async (pin: string) => {
    setStatus("checking");
    try {
      const res = await fetch(`${API}/admin/cost-pin/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (data.success) {
        onUnlock();
      } else {
        setStatus("error");
        setTimeout(() => { setStatus("idle"); setDigits([]); }, 800);
      }
    } catch {
      setStatus("error");
      setTimeout(() => { setStatus("idle"); setDigits([]); }, 800);
    }
  };

  const addDigit = (d: string) => {
    if (status !== "idle") return;
    setDigits((prev) => {
      if (prev.length >= 5) return prev;
      const next = [...prev, d];
      if (next.length === 5) setTimeout(() => verify(next.join("")), 0);
      return next;
    });
  };

  const removeDigit = () => {
    if (status !== "idle") return;
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") addDigit(e.key);
      else if (e.key === "Backspace") removeDigit();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [status]);

  const isError = status === "error";
  const isChecking = status === "checking";

  return (
    <div className="fixed inset-0 bg-background flex flex-col items-center justify-center z-50">
      <div className="flex flex-col items-center gap-7 w-full max-w-xs px-6">
        <div className="w-14 h-14 rounded-2xl bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
          <Lock className="w-7 h-7 text-orange-500" />
        </div>

        <div className="text-center">
          <h2 className="text-xl font-extrabold text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground mt-1">5 haneli şifreyi girin</p>
        </div>

        <div className="flex gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all duration-150
                ${isError
                  ? "border-red-500 bg-red-500"
                  : isChecking
                    ? "border-orange-300 bg-orange-300 animate-pulse"
                    : i < digits.length
                      ? "border-orange-500 bg-orange-500"
                      : "border-border bg-secondary/50"
                }`}
            >
              {i < digits.length && !isError && (
                <span className="w-2.5 h-2.5 rounded-full bg-white block" />
              )}
            </div>
          ))}
        </div>

        {isError && (
          <p className="text-sm text-red-500 font-semibold -mt-3">Hatalı şifre, tekrar deneyin</p>
        )}
        {isChecking && (
          <p className="text-sm text-muted-foreground -mt-3 flex items-center gap-1">
            <RefreshCw className="w-3 h-3 animate-spin" /> Doğrulanıyor…
          </p>
        )}

        <div className="grid grid-cols-3 gap-3 w-full">
          {ROWS.flat().map((k, i) => {
            if (k === "") return <div key={i} />;
            return (
              <button
                key={k}
                onClick={() => k === "⌫" ? removeDigit() : addDigit(k)}
                disabled={status !== "idle"}
                className={`h-14 rounded-2xl text-xl font-bold transition-all active:scale-95 disabled:opacity-40
                  ${k === "⌫"
                    ? "bg-secondary hover:bg-secondary/80 text-muted-foreground"
                    : "bg-card border border-border hover:bg-orange-50 dark:hover:bg-orange-900/20 hover:border-orange-400 hover:text-orange-600 text-foreground shadow-sm"
                  }`}
              >
                {k === "⌫" ? <Delete className="w-5 h-5 mx-auto" /> : k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function PinProtected({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [pinEnabled, setPinEnabled] = useState<boolean | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    fetch(`${API}/admin/cost-pin`)
      .then((r) => r.json())
      .then((d) => setPinEnabled(d.enabled))
      .catch(() => setPinEnabled(false));
  }, []);

  if (pinEnabled === null) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Yükleniyor…
      </div>
    );
  }

  if (pinEnabled && !unlocked) {
    return <PinScreen title={title} onUnlock={() => setUnlocked(true)} />;
  }

  return <>{children}</>;
}
