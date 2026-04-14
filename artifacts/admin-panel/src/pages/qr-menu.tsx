import { useState, useRef, useEffect } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  QrCode, Copy, Printer, ExternalLink, Download, Check,
  RefreshCw, Trash2, Lock, ShieldCheck, KeyRound, X, AlertTriangle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const RESTAURANT_ID = 3;

function getQrUrl(token: string | null): string {
  const origin = window.location.origin;
  const base = `${origin}/siparis/masa/`;
  return token ? `${base}?t=${token}` : base;
}

type ModalMode = "auth" | "actions" | "delete-confirm" | "change-code";

export default function QrMenuPage() {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLDivElement>(null);

  const [qrToken, setQrToken] = useState<string | null>(null);
  const [hasManageCode, setHasManageCode] = useState(false);
  const [loading, setLoading] = useState(true);

  const [copied, setCopied] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ModalMode>("auth");
  const [codeInput, setCodeInput] = useState("");
  const [newCodeInput, setNewCodeInput] = useState("");
  const [confirmCodeInput, setConfirmCodeInput] = useState("");
  const [authedCode, setAuthedCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const qrUrl = getQrUrl(qrToken);

  useEffect(() => {
    fetch(`/api/restaurants/${RESTAURANT_ID}/qr`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) {
          setQrToken(d.qrToken ?? null);
          setHasManageCode(d.hasManageCode ?? false);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyUrl = async () => {
    await navigator.clipboard.writeText(qrUrl);
    setCopied(true);
    toast({ title: "Link kopyalandı" });
    setTimeout(() => setCopied(false), 2000);
  };

  const getCanvas = (): HTMLCanvasElement | null => {
    return canvasRef.current?.querySelector("canvas") ?? null;
  };

  const printQr = () => {
    const canvas = getCanvas();
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html><head><title>QR Menü — ÇD Döner</title>
      <style>
        body { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; margin:0; font-family:sans-serif; background:#fff; }
        h1 { font-size:28px; font-weight:bold; margin-bottom:8px; color:#111; }
        p { color:#666; margin-bottom:24px; font-size:14px; }
        img { border-radius:12px; border: 2px solid #FF5722; padding:16px; }
        .url { margin-top:20px; font-size:11px; color:#999; word-break:break-all; text-align:center; max-width:320px; }
      </style></head>
      <body>
        <h1>ÇD Döner GO</h1>
        <p>QR kodu okutarak masadan sipariş verin</p>
        <img src="${dataUrl}" width="240" height="240" />
        <p class="url">${qrUrl}</p>
        <script>window.onload = function(){ window.print(); setTimeout(()=>window.close(),1200); }<\/script>
      </body></html>
    `);
    win.document.close();
  };

  const downloadQr = () => {
    const canvas = getCanvas();
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "cd-doner-qr-menu.png";
    a.click();
  };

  const openManageModal = () => {
    setCodeInput("");
    setCodeError("");
    setAuthedCode(null);
    setModalMode("auth");
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setCodeInput("");
    setNewCodeInput("");
    setConfirmCodeInput("");
    setCodeError("");
    setAuthedCode(null);
  };

  const handleAuth = async () => {
    const code = codeInput.trim();
    if (code.length !== 10) { setCodeError("Kod tam 10 haneli olmalıdır."); return; }

    setActionLoading(true);
    setCodeError("");
    try {
      const res = await fetch(`/api/restaurants/${RESTAURANT_ID}/qr`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageCode: code, action: "generate" }),
      });

      if (res.status === 403) {
        setCodeError("Yanlış kod. Lütfen tekrar deneyin.");
        return;
      }

      if (!hasManageCode) {
        const data = await res.json();
        setQrToken(data.qrToken);
        setHasManageCode(true);
        setAuthedCode(code);
        toast({ title: "QR oluşturuldu", description: "İlk yönetim kodunuz kaydedildi." });
        setModalMode("actions");
      } else {
        const data = await res.json();
        setQrToken(data.qrToken);
        setAuthedCode(code);
        setModalMode("actions");
        toast({ title: "Yeni QR oluşturuldu" });
      }
    } catch {
      setCodeError("Bir hata oluştu, tekrar deneyin.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleGenerateNew = async () => {
    if (!authedCode) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/restaurants/${RESTAURANT_ID}/qr`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageCode: authedCode, action: "generate" }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setQrToken(data.qrToken);
      toast({ title: "Yeni QR oluşturuldu", description: "Eski QR kodlar artık geçersiz." });
      setModalMode("actions");
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!authedCode) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/restaurants/${RESTAURANT_ID}/qr`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageCode: authedCode, action: "delete" }),
      });
      if (!res.ok) throw new Error();
      setQrToken(null);
      toast({ title: "QR silindi", description: "Masa siparişi devre dışı." });
      closeModal();
    } catch {
      toast({ title: "Hata", variant: "destructive" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangeCode = async () => {
    const nc = newCodeInput.trim();
    const cc = confirmCodeInput.trim();
    if (nc.length !== 10 || !/^\d{10}$/.test(nc)) { setCodeError("Yeni kod tam 10 rakamdan oluşmalıdır."); return; }
    if (nc !== cc) { setCodeError("Kodlar eşleşmiyor."); return; }
    if (!authedCode) return;
    setActionLoading(true);
    setCodeError("");
    try {
      const res = await fetch(`/api/restaurants/${RESTAURANT_ID}/qr`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manageCode: authedCode, action: "set-code", newCode: nc }),
      });
      if (!res.ok) throw new Error();
      setAuthedCode(nc);
      setHasManageCode(true);
      toast({ title: "Yönetim kodu güncellendi" });
      setModalMode("actions");
    } catch {
      setCodeError("Bir hata oluştu.");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-2xl mx-auto flex items-center justify-center h-64">
        <div className="w-8 h-8 rounded-full border-4 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <QrCode className="w-6 h-6 text-primary" />
            QR Menü
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Müşteriler QR kodu okutarak masadan sipariş verebilir.
          </p>
        </div>
        <button
          onClick={openManageModal}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-sm transition-colors border border-primary/20"
        >
          <RefreshCw className="w-4 h-4" />
          QR Değiş
        </button>
      </div>

      {/* QR Code Card */}
      <div className="bg-card border border-border rounded-2xl p-8 flex flex-col items-center gap-6">
        {qrToken ? (
          <>
            {/* Light-isolated container prevents dark-mode color inversion */}
            <div
              className="p-5 rounded-2xl shadow-sm border-2 border-primary/30"
              style={{ background: "#ffffff", colorScheme: "light" }}
            >
              <div ref={canvasRef}>
                <QRCodeCanvas
                  value={qrUrl}
                  size={220}
                  bgColor="#ffffff"
                  fgColor="#111111"
                  level="M"
                />
              </div>
            </div>

            <div className="text-center">
              <p className="font-semibold text-foreground mb-1">ÇD Döner GO — Masa Siparişi</p>
              <p className="text-xs text-muted-foreground">Bu QR kodu masalara yerleştirin</p>
              <p className="text-[10px] text-muted-foreground/60 mt-1 font-mono">Token: {qrToken}</p>
            </div>

            {/* URL */}
            <div className="w-full bg-secondary rounded-xl px-4 py-3 flex items-center gap-3">
              <p className="text-xs text-muted-foreground flex-1 font-mono break-all">{qrUrl}</p>
              <button
                onClick={copyUrl}
                className="flex-shrink-0 p-1.5 rounded-lg hover:bg-primary/10 transition-colors"
                title="Linki Kopyala"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
              </button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <button
                onClick={printQr}
                className="flex items-center gap-2 px-4 py-2.5 bg-foreground text-background rounded-xl font-semibold text-sm hover:opacity-90 transition-opacity"
              >
                <Printer className="w-4 h-4" />
                Yazdır
              </button>
              <button
                onClick={downloadQr}
                className="flex items-center gap-2 px-4 py-2.5 border-2 border-border rounded-xl font-semibold text-sm hover:bg-secondary transition-colors"
              >
                <Download className="w-4 h-4" />
                İndir (PNG)
              </button>
              <a
                href={qrUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2.5 border-2 border-primary text-primary rounded-xl font-semibold text-sm hover:bg-primary/10 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Önizle
              </a>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-4 py-8">
            <div className="w-20 h-20 rounded-2xl bg-secondary flex items-center justify-center">
              <QrCode className="w-10 h-10 text-muted-foreground/40" />
            </div>
            <p className="text-muted-foreground text-sm text-center">
              QR kodu henüz oluşturulmadı.<br />
              <span className="text-xs">"QR Değiş" butonuna tıklayarak oluşturabilirsiniz.</span>
            </p>
            <button
              onClick={openManageModal}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-white font-semibold text-sm"
              style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
            >
              <QrCode className="w-4 h-4" />
              QR Oluştur
            </button>
          </div>
        )}
      </div>

      {/* Info */}
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-2">
        <p className="font-semibold text-amber-800 dark:text-amber-300 text-sm">Nasıl çalışır?</p>
        <ul className="text-sm text-amber-700 dark:text-amber-400 space-y-1.5 list-disc list-inside">
          <li>Müşteri QR kodu telefonu ile okutunca menü açılır.</li>
          <li>Masa numarasını girerek ürünleri sepete ekler ve sipariş verir.</li>
          <li>Sipariş admin panelinde <strong>sesli uyarı</strong> ile görünür.</li>
          <li>Admin onaylayıp yazıcıya gönderdikten sonra masa açılır.</li>
          <li>Garsonlar salon ekranında açık masayı anında görür.</li>
          <li><strong>QR Değiş</strong> ile eski QR kodları geçersiz kılabilirsiniz.</li>
        </ul>
      </div>

      {/* Manage Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeModal} />
          <div className="relative bg-card border border-border rounded-3xl shadow-2xl w-full max-w-sm p-6 space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-base">QR Yönetimi</h3>
                  <p className="text-xs text-muted-foreground">
                    {modalMode === "auth" ? "10 haneli yönetim kodunu girin" :
                     modalMode === "change-code" ? "Yeni kod belirleyin" :
                     modalMode === "delete-confirm" ? "Silmeyi onaylayın" :
                     "İşlem seçin"}
                  </p>
                </div>
              </div>
              <button onClick={closeModal} className="w-8 h-8 rounded-lg hover:bg-secondary flex items-center justify-center transition-colors">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            {/* AUTH: Enter 10-digit code */}
            {modalMode === "auth" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">
                    <Lock className="w-3.5 h-3.5 inline mr-1.5" />
                    Yönetim Kodu {!hasManageCode && <span className="text-xs text-muted-foreground font-normal">(ilk kullanım — istediğiniz 10 haneyi girin)</span>}
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="••••••••••"
                    value={codeInput}
                    onChange={e => { setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 10)); setCodeError(""); }}
                    className="w-full h-12 px-4 text-xl tracking-widest font-mono rounded-xl border-2 border-border focus:border-primary bg-background outline-none transition-all"
                    onKeyDown={e => e.key === "Enter" && handleAuth()}
                    autoFocus
                  />
                  {codeError && <p className="text-xs text-destructive mt-1.5">{codeError}</p>}
                  {!hasManageCode && !codeError && (
                    <p className="text-xs text-muted-foreground mt-1.5">Bu kod ileriki QR değişimlerinde sorulacak. Saklamayı unutmayın.</p>
                  )}
                </div>
                <div className="flex gap-2.5">
                  <button onClick={closeModal} className="flex-1 py-3 rounded-xl border border-border font-semibold text-sm text-muted-foreground hover:bg-secondary transition-colors">
                    Vazgeç
                  </button>
                  <button
                    onClick={handleAuth}
                    disabled={codeInput.length !== 10 || actionLoading}
                    className="flex-1 py-3 rounded-xl text-white font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2"
                    style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
                  >
                    {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><KeyRound className="w-4 h-4" /> Doğrula & Uygula</>}
                  </button>
                </div>
              </div>
            )}

            {/* ACTIONS: Authenticated */}
            {modalMode === "actions" && (
              <div className="space-y-3">
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Kimlik doğrulandı. İşlem seçin.</p>
                </div>

                <button
                  onClick={handleGenerateNew}
                  disabled={actionLoading}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all text-left group"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 group-hover:bg-primary/20 flex items-center justify-center transition-colors flex-shrink-0">
                    <RefreshCw className={`w-5 h-5 text-primary ${actionLoading ? "animate-spin" : ""}`} />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">Yeni QR Oluştur</p>
                    <p className="text-xs text-muted-foreground">Eski QR kodlar geçersiz olur</p>
                  </div>
                </button>

                <button
                  onClick={() => setModalMode("change-code")}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-all text-left group"
                >
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/30 group-hover:bg-amber-200 dark:group-hover:bg-amber-900/50 flex items-center justify-center transition-colors flex-shrink-0">
                    <KeyRound className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-foreground">Yönetim Kodunu Değiştir</p>
                    <p className="text-xs text-muted-foreground">Mevcut kodu yeni bir kodla değiştir</p>
                  </div>
                </button>

                <button
                  onClick={() => setModalMode("delete-confirm")}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border-2 border-border hover:border-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-all text-left group"
                >
                  <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/30 group-hover:bg-red-200 dark:group-hover:bg-red-900/50 flex items-center justify-center transition-colors flex-shrink-0">
                    <Trash2 className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-red-600">QR Kodu Sil</p>
                    <p className="text-xs text-muted-foreground">Masa siparişini devre dışı bırakır</p>
                  </div>
                </button>
              </div>
            )}

            {/* CHANGE CODE */}
            {modalMode === "change-code" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-2">Yeni Yönetim Kodu (10 rakam)</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="••••••••••"
                    value={newCodeInput}
                    onChange={e => { setNewCodeInput(e.target.value.replace(/\D/g, "").slice(0, 10)); setCodeError(""); }}
                    className="w-full h-12 px-4 text-xl tracking-widest font-mono rounded-xl border-2 border-border focus:border-primary bg-background outline-none transition-all mb-2.5"
                    autoFocus
                  />
                  <label className="block text-sm font-semibold text-foreground mb-2">Yeni Kodu Tekrar Girin</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="••••••••••"
                    value={confirmCodeInput}
                    onChange={e => { setConfirmCodeInput(e.target.value.replace(/\D/g, "").slice(0, 10)); setCodeError(""); }}
                    className="w-full h-12 px-4 text-xl tracking-widest font-mono rounded-xl border-2 border-border focus:border-primary bg-background outline-none transition-all"
                    onKeyDown={e => e.key === "Enter" && handleChangeCode()}
                  />
                  {codeError && <p className="text-xs text-destructive mt-1.5">{codeError}</p>}
                </div>
                <div className="flex gap-2.5">
                  <button onClick={() => { setModalMode("actions"); setCodeError(""); }} className="flex-1 py-3 rounded-xl border border-border font-semibold text-sm text-muted-foreground hover:bg-secondary transition-colors">
                    Geri
                  </button>
                  <button
                    onClick={handleChangeCode}
                    disabled={newCodeInput.length !== 10 || confirmCodeInput.length !== 10 || actionLoading}
                    className="flex-1 py-3 rounded-xl text-white font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2"
                    style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
                  >
                    {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Kaydet"}
                  </button>
                </div>
              </div>
            )}

            {/* DELETE CONFIRM */}
            {modalMode === "delete-confirm" && (
              <div className="space-y-4">
                <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-red-700 dark:text-red-400 text-sm">QR kodu silinecek</p>
                    <p className="text-xs text-red-600/80 dark:text-red-500 mt-0.5">Tüm basılı QR kodlar geçersiz olur. Masa siparişi devre dışı kalır.</p>
                  </div>
                </div>
                <div className="flex gap-2.5">
                  <button onClick={() => setModalMode("actions")} className="flex-1 py-3 rounded-xl border border-border font-semibold text-sm text-muted-foreground hover:bg-secondary transition-colors">
                    Vazgeç
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={actionLoading}
                    className="flex-1 py-3 rounded-xl bg-destructive hover:bg-destructive/90 text-white font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2"
                  >
                    {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><Trash2 className="w-4 h-4" /> Sil</>}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
