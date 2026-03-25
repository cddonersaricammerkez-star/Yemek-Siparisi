import { useState } from "react";
import type { CourierUser } from "@/App";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { Download, Sun, Moon } from "lucide-react";
import { formatPhone, rawPhone } from "@/lib/format";

const API = "/api";
const SAVED_PHONE_KEY = "cd_courier_last_phone";

type Props = { onLogin: (c: CourierUser) => void; darkMode: boolean; onToggleDark: () => void };

export default function Login({ onLogin, darkMode, onToggleDark }: Props) {
  const [phone, setPhone] = useState(() => {
    try { return localStorage.getItem(SAVED_PHONE_KEY) ?? ""; } catch { return ""; }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { canInstall, isInstalled, install } = usePwaInstall();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!phone.trim()) { setError("Telefon numarası girin"); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/couriers/login?phone=${encodeURIComponent(rawPhone(phone))}`);
      if (res.status === 404) { setError("Bu numarayla kayıtlı kurye bulunamadı."); return; }
      if (res.status === 403) { setError("Hesabınız aktif değil. Yönetici ile iletişime geçin."); return; }
      if (!res.ok) throw new Error();
      const courier = await res.json();
      try { localStorage.setItem(SAVED_PHONE_KEY, phone.trim()); } catch {}
      onLogin(courier);
    } catch {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 dark:from-zinc-950 dark:to-zinc-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Dark mode toggle — sağ üst köşe */}
        <div className="flex justify-end mb-4">
          <button
            onClick={onToggleDark}
            className="p-2 rounded-xl bg-white/70 dark:bg-zinc-800/70 text-muted-foreground hover:text-foreground border border-border shadow-sm transition-colors"
            title={darkMode ? "Aydınlık mod" : "Karanlık mod"}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-orange-200">
            <span className="text-3xl">🛵</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">ÇD Döner GO Kurye</h1>
          <p className="text-muted-foreground text-sm mt-1">Kurye paneline giriş yapın</p>
        </div>

        {/* Ana Ekrana Ekle Butonu */}
        {canInstall && (
          <button
            onClick={install}
            className="w-full flex items-center justify-center gap-2 mb-4 py-3 bg-white dark:bg-zinc-800 border-2 border-primary text-primary font-bold rounded-xl shadow-sm hover:bg-orange-50 dark:hover:bg-zinc-700 transition-all active:scale-95"
          >
            <Download className="w-5 h-5" />
            Telefona Kur (Ana Ekrana Ekle)
          </button>
        )}

        {isInstalled && (
          <div className="w-full flex items-center justify-center gap-2 mb-4 py-2.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 text-sm font-medium rounded-xl">
            ✓ Uygulama telefona kuruldu
          </div>
        )}

        <div className="bg-card rounded-2xl border border-border shadow-sm p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">Telefon Numarası</label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(formatPhone(e.target.value))}
                placeholder="0532 720 31 33"
                className="w-full px-4 py-3 bg-secondary border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                autoFocus
              />
            </div>

            {error && (
              <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary text-white font-bold rounded-xl shadow-md shadow-orange-200 hover:bg-orange-600 transition-all disabled:opacity-70 active:scale-95"
            >
              {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
            </button>
          </form>
        </div>

        {/* iOS için manuel talimat */}
        <p className="text-center text-xs text-muted-foreground mt-5 leading-relaxed">
          iPhone kullanıcıları: Safari'de açın →{" "}
          <span className="font-semibold">Paylaş</span> →{" "}
          <span className="font-semibold">Ana Ekrana Ekle</span>
        </p>
      </div>
    </div>
  );
}
