import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";

function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, "").substring(0, 11);
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return digits.slice(0, 4) + " " + digits.slice(4);
  return digits.slice(0, 4) + " " + digits.slice(4, 7) + " " + digits.slice(7);
}

export default function Login() {
  const [, navigate] = useLocation();
  const { setPhone } = useAuth();
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const digits = input.replace(/\D/g, "");
  const isValid = digits.length === 11 && digits.startsWith("05");

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "").substring(0, 11);
    setInput(raw);
    setError("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) {
      setError("Lütfen geçerli bir telefon numarası girin (05XXXXXXXXX)");
      return;
    }
    setPhone(digits);
    navigate("/menu");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div
            className="w-24 h-24 rounded-3xl flex items-center justify-center mb-5 shadow-lg"
            style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
          >
            <span className="text-white font-bold text-4xl" style={{ fontFamily: "Inter, sans-serif" }}>ÇD</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">ÇD Döner GO</h1>
          <p className="text-muted-foreground text-sm mt-1">Online sipariş uygulaması</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Telefon Numaranız
            </label>
            <input
              type="tel"
              inputMode="numeric"
              placeholder="05XX XXX XXXX"
              value={formatPhoneDisplay(digits)}
              onChange={handleInput}
              className={`w-full h-14 px-4 text-lg rounded-2xl border-2 bg-card outline-none transition-all font-medium tracking-wider ${
                error
                  ? "border-destructive"
                  : digits.length > 0
                  ? isValid
                    ? "border-emerald-500"
                    : "border-primary"
                  : "border-border focus:border-primary"
              }`}
              autoFocus
            />
            {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={!isValid}
            className="w-full h-14 rounded-2xl text-white font-bold text-base transition-all disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98]"
            style={{ background: isValid ? "linear-gradient(135deg, #FF5722, #E64A19)" : "#ccc" }}
          >
            Devam Et
          </button>
        </form>

        <p className="text-center text-xs text-muted-foreground mt-8">
          Sipariş durumunuzu takip etmek için telefon numaranız kullanılır.
        </p>
      </div>
    </div>
  );
}
