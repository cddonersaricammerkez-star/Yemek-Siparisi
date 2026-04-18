import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Phone, Mail, ShieldCheck } from "lucide-react";

type Props = { onLogin: (user: { id: number; username: string; restaurantId: number | null }) => void };

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [appName, setAppName] = useState<string>("Admin Paneli");
  const [supportPhone, setSupportPhone] = useState<string | null>(null);
  const [supportEmail, setSupportEmail] = useState<string | null>(null);

  useEffect(() => {
    // Fallback: try localStorage first (fast, may already be set from previous session)
    const storedLogo = localStorage.getItem("cd_logo_url");
    const storedName = localStorage.getItem("cd_app_name");
    if (storedLogo) setLogoUrl(storedLogo);
    if (storedName) setAppName(storedName);

    // Load branding from admin-panel app config DB (restaurant 3)
    fetch("/api/app-config?restaurantId=3&scope=admin-panel")
      .then(r => r.json())
      .then((data: { configs: { configKey: string; configValue: string | null }[] }) => {
        const configs = data?.configs ?? [];
        const logo = configs.find(r => r.configKey === "logoUrl")?.configValue;
        const name = configs.find(r => r.configKey === "appName")?.configValue;
        if (logo) { setLogoUrl(logo); localStorage.setItem("cd_logo_url", logo); }
        if (name) { setAppName(name); localStorage.setItem("cd_app_name", name); }
      })
      .catch(() => {});

    // Support contact info
    fetch("/api/system/support-phone")
      .then(r => r.json())
      .then(d => { if (d.supportPhone) setSupportPhone(d.supportPhone); })
      .catch(() => {});

    fetch("/api/system/support-email")
      .then(r => r.json())
      .then(d => { if (d.supportEmail) setSupportEmail(d.supportEmail); })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!username.trim() || !password.trim()) {
      setError("Kullanıcı adı ve şifre gereklidir.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (res.status === 401) { setError("Kullanıcı adı veya şifre hatalı."); return; }
      if (!res.ok) throw new Error();
      const user = await res.json();
      toast({ title: "Giriş başarılı", description: `Hoş geldiniz, ${user.username}!` });
      onLogin(user);
    } catch {
      setError("Bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Logo & Brand */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 rounded-3xl overflow-hidden flex items-center justify-center mx-auto mb-5 shadow-xl shadow-primary/20 bg-primary">
            {logoUrl ? (
              <img src={logoUrl} alt="logo" className="w-full h-full object-cover" />
            ) : (
              <ShieldCheck className="w-9 h-9 text-white" />
            )}
          </div>
          <h1 className="text-2xl font-bold text-foreground">{appName}</h1>
          <p className="text-muted-foreground text-sm mt-1">Yönetim paneline giriş yapın</p>
        </div>

        {/* Login Card */}
        <div className="bg-card rounded-3xl border border-border shadow-xl shadow-black/5 p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">Kullanıcı Adı</label>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Kullanıcı adınızı girin"
                autoComplete="username"
                autoFocus
                className="w-full px-4 py-3 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-foreground">Şifre</label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Şifrenizi girin"
                  autoComplete="current-password"
                  className="w-full px-4 py-3 pr-11 bg-secondary/50 border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary text-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-xl px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-xl shadow-lg shadow-primary/25 transition-all disabled:opacity-70 active:scale-[0.98] mt-2"
            >
              {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
            </button>
          </form>
        </div>

        {/* Support Info */}
        {(supportPhone || supportEmail) && (
          <div className="mt-6 rounded-2xl border border-border bg-card/80 px-5 py-4 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Destek Hattı</p>
            {supportPhone && (
              <a
                href={`tel:${supportPhone}`}
                className="flex items-center gap-2.5 text-sm text-foreground hover:text-primary transition-colors"
              >
                <Phone className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="font-semibold">{supportPhone}</span>
              </a>
            )}
            {supportEmail && (
              <a
                href={`mailto:${supportEmail}`}
                className="flex items-center gap-2.5 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                <Mail className="w-4 h-4 text-primary flex-shrink-0" />
                <span>{supportEmail}</span>
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
