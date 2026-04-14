import { useState, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, Copy, Printer, ExternalLink, Download, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const RESTAURANT_ID = 3;
const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

function getQrUrl(): string {
  const origin = window.location.origin;
  return `${origin}/siparis/masa/`;
}

export default function QrMenuPage() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const qrRef = useRef<SVGSVGElement>(null);
  const qrUrl = getQrUrl();

  const copyUrl = async () => {
    await navigator.clipboard.writeText(qrUrl);
    setCopied(true);
    toast({ title: "Link kopyalandı" });
    setTimeout(() => setCopied(false), 2000);
  };

  const printQr = () => {
    const svg = qrRef.current;
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(`
      <html><head><title>QR Menü — ÇD Döner</title>
      <style>
        body { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; margin:0; font-family:sans-serif; background:#fff; }
        h1 { font-size:28px; font-weight:bold; margin-bottom:8px; color:#111; }
        p { color:#666; margin-bottom:32px; font-size:14px; }
        .qr { border-radius:16px; padding:24px; background:#fff; box-shadow:0 0 0 2px #FF5722; }
        .url { margin-top:24px; font-size:12px; color:#999; word-break:break-all; text-align:center; max-width:300px; }
      </style></head>
      <body>
        <h1>ÇD Döner GO</h1>
        <p>QR kodu okutarak sipariş verin</p>
        <div class="qr">${svgData}</div>
        <p class="url">${qrUrl}</p>
        <script>window.onload = function(){ window.print(); setTimeout(()=>window.close(),1000); }</script>
      </body></html>
    `);
    win.document.close();
  };

  const downloadQr = () => {
    const svg = qrRef.current;
    if (!svg) return;
    const canvas = document.createElement("canvas");
    const size = 400;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "cd-doner-qr-menu.png";
      a.click();
    };
    img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)));
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <QrCode className="w-6 h-6 text-primary" />
          QR Menü
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Müşteriler QR kodu okutarak masadan sipariş verebilir.
        </p>
      </div>

      {/* QR Code Card */}
      <div className="bg-card border border-border rounded-2xl p-8 flex flex-col items-center gap-6">
        <div className="p-5 bg-white rounded-2xl shadow-sm border-2 border-primary/30">
          <QRCodeSVG
            ref={qrRef}
            value={qrUrl}
            size={220}
            bgColor="#ffffff"
            fgColor="#111111"
            level="M"
            includeMargin={false}
          />
        </div>

        <div className="text-center">
          <p className="font-semibold text-foreground mb-1">ÇD Döner GO — Masa Siparişi</p>
          <p className="text-xs text-muted-foreground">Bu QR kodu masalara yerleştirin</p>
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
      </div>

      {/* Info */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
        <p className="font-semibold text-amber-800 text-sm">Nasıl çalışır?</p>
        <ul className="text-sm text-amber-700 space-y-1.5 list-disc list-inside">
          <li>Müşteri QR kodu telefonu ile okutunca menü açılır.</li>
          <li>Masa numarasını girerek ürünleri sepete ekler ve sipariş verir.</li>
          <li>Sipariş admin panelinde <strong>sesli uyarı</strong> ile görünür.</li>
          <li>Admin onaylayıp yazıcıya gönderdikten sonra masa açılır.</li>
          <li>Garsonlar salon ekranında açık masayı anında görür.</li>
        </ul>
      </div>
    </div>
  );
}
