import { useState } from "react";
import { useLocation } from "wouter";
import { logout } from "@/App";
import { useToast } from "@/hooks/use-toast";
import { QRCodeSVG, QRCodeCanvas } from "qrcode.react";
import {
  ShieldCheck, LogOut, LayoutDashboard, Globe,
  ExternalLink, Settings, Download, Copy, Check, QrCode,
  Smartphone, PanelLeftClose, PanelLeftOpen, BarChart3, Archive
} from "lucide-react";

const SIDEBAR_KEY = "administrator_sidebar_collapsed";

const PROD = "yemek-siparisi--cddonersaricamm.replit.app";
const PANEL_URL = `https://${PROD}/administrator-panel/`;

export default function SettingsPage() {
  const [, navigate] = useLocation();
  const [copied, setCopied] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === "1");
  const { toast } = useToast();

  const toggleSidebar = () => {
    setCollapsed(prev => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      return next;
    });
  };

  const handleLogout = () => { logout(); navigate("/login"); };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(PANEL_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Kopyalanamadı", variant: "destructive" });
    }
  };

  const downloadQR = () => {
    const canvas = document.getElementById("qr-canvas") as HTMLCanvasElement;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "administrator-panel-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast({ title: "QR kod indirildi ✓" });
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside className={`${collapsed ? "w-14" : "w-60"} bg-sidebar flex flex-col fixed top-0 left-0 h-full z-20 transition-all duration-300`}>
        <div className={`flex items-center border-b border-sidebar-border ${collapsed ? "justify-center px-0 py-5" : "gap-3 px-4 py-5"}`}>
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-sm leading-tight">Administrator</p>
              <p className="text-slate-400 text-xs">muratsen</p>
            </div>
          )}
          <button
            onClick={toggleSidebar}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-sidebar-accent transition-colors flex-shrink-0"
            title={collapsed ? "Menüyü Aç" : "Menüyü Kapat"}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 px-2 py-4 space-y-1">
          <div
            onClick={() => navigate("/")}
            title="Restoranlar"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Restoranlar"}
          </div>
          <div
            onClick={() => navigate("/reports")}
            title="Raporlar"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <BarChart3 className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Raporlar"}
          </div>
          <div
            onClick={() => navigate("/backup")}
            title="Yedek / Arşiv"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Archive className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Yedek / Arşiv"}
          </div>
          <div
            title="Ayarlar"
            className={`flex items-center rounded-xl bg-sidebar-accent text-white text-sm font-medium cursor-pointer transition-all ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Settings className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Ayarlar"}
          </div>
          <a
            href={`https://${PROD}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Canlı Site"
            className={`flex items-center rounded-xl text-slate-400 hover:text-white hover:bg-sidebar-accent text-sm cursor-pointer transition-all no-underline ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <Globe className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <><span>Canlı Site</span><ExternalLink className="w-3 h-3 ml-auto" /></>}
          </a>
        </nav>

        <div className="px-2 py-4 border-t border-sidebar-border">
          <button
            onClick={handleLogout}
            title="Çıkış Yap"
            className={`w-full flex items-center rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-900/20 text-sm transition-colors ${collapsed ? "justify-center px-0 py-2.5" : "gap-3 px-3 py-2.5"}`}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && "Çıkış Yap"}
          </button>
        </div>
      </aside>

      <main className={`${collapsed ? "ml-14" : "ml-60"} flex-1 p-8 transition-all duration-300`}>
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground">Ayarlar</h1>
            <p className="text-muted-foreground text-sm mt-1">Panel yapılandırması ve erişim araçları</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <QrCode className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Hızlı Erişim QR Kodu</h2>
                  <p className="text-xs text-muted-foreground">Telefon ile okutarak panele girin</p>
                </div>
              </div>

              <div className="flex justify-center mb-5">
                <div className="p-4 bg-white rounded-2xl shadow-inner border border-border">
                  <QRCodeSVG
                    value={PANEL_URL}
                    size={200}
                    level="H"
                    includeMargin={false}
                  />
                </div>
              </div>
              <div className="hidden">
                <QRCodeCanvas
                  id="qr-canvas"
                  value={PANEL_URL}
                  size={512}
                  level="H"
                  includeMargin={true}
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={downloadQR}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  PNG İndir
                </button>
                <button
                  onClick={copyUrl}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Kopyalandı!" : "URL"}
                </button>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <div>
                  <h2 className="font-bold text-base">Panel Erişim Bilgileri</h2>
                  <p className="text-xs text-muted-foreground">Giriş yapma talimatları</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Panel Adresi</p>
                  <p className="font-mono text-xs break-all text-foreground">{PANEL_URL}</p>
                </div>

                <div className="rounded-xl bg-muted/50 p-4 text-sm space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Giriş Bilgileri</p>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-xs">Kullanıcı</span>
                    <span className="font-semibold text-sm font-mono">muratsen</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-xs">Şifre</span>
                    <span className="font-semibold text-sm font-mono">••••••••••</span>
                  </div>
                </div>

                <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary/80 space-y-1">
                  <p className="font-semibold">Nasıl kullanılır?</p>
                  <ol className="list-decimal list-inside space-y-1 text-xs">
                    <li>QR kodu telefon kameranızla okutun</li>
                    <li>Açılan sayfada kullanıcı adı ve şifrenizi girin</li>
                    <li>Tüm restoranları yönetebilirsiniz</li>
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
