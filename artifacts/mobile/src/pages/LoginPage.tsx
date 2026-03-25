import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function LoginPage() {
  const { login } = useAuth();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 11);
    setPhone(raw);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Geçerli bir telefon numarası girin");
      return;
    }
    const normalized = digits.startsWith("0") ? digits.slice(1) : digits;
    setLoading(true);
    try {
      await new Promise((res) => setTimeout(res, 300));
      login(normalized);
    } finally {
      setLoading(false);
    }
  }

  const digits = phone.replace(/\D/g, "");
  const isValid = digits.length >= 10;

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--primary)" }}>
      <div className="flex-1 flex flex-col items-center justify-center px-6 pb-16">
        <div className="mb-10 text-center">
          <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <span className="text-4xl">🥙</span>
          </div>
          <h1 className="text-3xl font-bold text-white">ÇD Döner GO</h1>
          <p className="text-orange-100 mt-2 text-base">Hızlı ve lezzetli sipariş</p>
        </div>

        <div className="w-full bg-white rounded-3xl p-6 shadow-xl">
          <h2 className="text-xl font-bold text-gray-800 mb-1">Giriş Yap</h2>
          <p className="text-gray-500 text-sm mb-6">Telefon numaranızla devam edin</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Telefon Numarası
              </label>
              <div className="flex items-center border-2 border-gray-200 rounded-2xl px-4 py-3 focus-within:border-orange-500 transition-colors">
                <span className="text-gray-500 font-medium mr-2">🇹🇷 +90</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="5XX XXX XX XX"
                  value={phone}
                  onChange={handlePhoneChange}
                  className="flex-1 outline-none text-gray-800 font-medium text-base bg-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!isValid || loading}
              className="w-full py-4 rounded-2xl font-bold text-white text-base transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: isValid ? "var(--primary)" : "#ccc" }}
            >
              {loading ? "Giriş yapılıyor..." : "Devam Et"}
            </button>
          </form>

          <p className="text-xs text-gray-400 text-center mt-4">
            Sipariş takibi için telefon numaranız kullanılır
          </p>
        </div>
      </div>
    </div>
  );
}
