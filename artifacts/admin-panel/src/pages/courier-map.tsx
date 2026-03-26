import { useState, useEffect, useRef } from "react";
import { MapPin, RefreshCw, Navigation, Clock, Wifi, WifiOff } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

type CourierLocation = {
  courierId: number;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  updatedAt: string | null;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

type CourierWithLocation = CourierLocation & { lat: number; lng: number; updatedAt: string };

function hasLocation(c: CourierLocation): c is CourierWithLocation {
  return c.lat !== null && c.lng !== null && c.updatedAt !== null;
}

const COURIER_COLORS = [
  { main: "#FF5722", light: "#fff3ee", glow: "rgba(255,87,34,0.4)" },
  { main: "#6366f1", light: "#eef2ff", glow: "rgba(99,102,241,0.4)" },
  { main: "#0ea5e9", light: "#e0f2fe", glow: "rgba(14,165,233,0.4)" },
  { main: "#10b981", light: "#d1fae5", glow: "rgba(16,185,129,0.4)" },
  { main: "#f59e0b", light: "#fef3c7", glow: "rgba(245,158,11,0.4)" },
  { main: "#ec4899", light: "#fce7f3", glow: "rgba(236,72,153,0.4)" },
  { main: "#8b5cf6", light: "#ede9fe", glow: "rgba(139,92,246,0.4)" },
  { main: "#14b8a6", light: "#ccfbf1", glow: "rgba(20,184,166,0.4)" },
];

function getCourierColor(courierId: number) {
  return COURIER_COLORS[courierId % COURIER_COLORS.length];
}

const CAR_COURIERS = new Set(["murat şen", "hüseyin gültekin"]);

function getCourierEmoji(name: string) {
  return CAR_COURIERS.has(name.toLowerCase()) ? "🚗" : "🛵";
}

function makeCourierIcon(name: string, online: boolean, courierId: number) {
  const palette = getCourierColor(courierId);
  const filterId = `sh${courierId}`;
  const dotColor = online ? "#22c55e" : "#94a3b8";
  const border = online ? palette.main : "#cbd5e1";
  const bg = online ? palette.light : "#f8fafc";
  const emoji = getCourierEmoji(name);

  const pulseRings = online ? `
    <circle cx="24" cy="24" r="22" fill="none" stroke="${palette.main}" stroke-width="2.5" opacity="0">
      <animate attributeName="r"       values="22;36"   dur="1.8s" begin="0s"    repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.6;0"   dur="1.8s" begin="0s"    repeatCount="indefinite"/>
    </circle>
    <circle cx="24" cy="24" r="22" fill="none" stroke="${palette.main}" stroke-width="2" opacity="0">
      <animate attributeName="r"       values="22;36"   dur="1.8s" begin="0.6s"  repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.4;0"   dur="1.8s" begin="0.6s"  repeatCount="indefinite"/>
    </circle>
    <circle cx="24" cy="24" r="22" fill="none" stroke="${palette.main}" stroke-width="1.5" opacity="0">
      <animate attributeName="r"       values="22;36"   dur="1.8s" begin="1.2s"  repeatCount="indefinite"/>
      <animate attributeName="opacity" values="0.3;0"   dur="1.8s" begin="1.2s"  repeatCount="indefinite"/>
    </circle>` : "";

  const bikeAnim = online ? `
    <animateTransform attributeName="transform" type="translate"
      values="0,0; 0,-2; 0,0; 0,-1; 0,0"
      dur="2s" repeatCount="indefinite" additive="sum"/>` : "";

  const html = `
    <div style="position:relative;width:56px;height:64px">
      <svg xmlns="http://www.w3.org/2000/svg" width="56" height="64" viewBox="0 0 56 64" style="overflow:visible">
        <defs>
          <filter id="${filterId}" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="${palette.glow}"/>
          </filter>
        </defs>

        ${pulseRings}

        <g filter="url(#${filterId})">
          <circle cx="28" cy="26" r="22" fill="${bg}" stroke="${border}" stroke-width="3"/>
        </g>

        <g transform="translate(28,26)">
          <text x="0" y="8" text-anchor="middle" font-size="24" font-family="system-ui" dominant-baseline="middle">${emoji}</text>
          ${bikeAnim}
        </g>

        <path d="M28 48 L21 38 Q28 41 35 38 Z" fill="${border}" opacity="0.9"/>
      </svg>

      <div style="
        position:absolute;top:1px;right:1px;
        width:12px;height:12px;border-radius:50%;
        background:${dotColor};border:2.5px solid #fff;
        box-shadow:0 1px 4px rgba(0,0,0,.25);
      "></div>
    </div>`;

  return L.divIcon({
    html,
    iconSize: [56, 64],
    iconAnchor: [28, 60],
    popupAnchor: [0, -62],
    className: "",
  });
}

function AutoFitBounds({ locations }: { locations: CourierWithLocation[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (locations.length > 0 && !fitted.current) {
      const bounds = L.latLngBounds(locations.map(l => [l.lat, l.lng]));
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 15 });
      fitted.current = true;
    }
  }, [locations, map]);
  return null;
}

function FlyToMarker({ locations, selectedId }: { locations: CourierWithLocation[]; selectedId: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (selectedId === null) return;
    const loc = locations.find(l => l.courierId === selectedId);
    if (loc) {
      map.flyTo([loc.lat, loc.lng], 17, { duration: 1.2 });
    }
  }, [selectedId, locations, map]);
  return null;
}

function minutesAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (diff < 1) return "Az önce";
  if (diff === 1) return "1 dk önce";
  return `${diff} dk önce`;
}

function isOnline(dateStr: string | null): boolean {
  if (!dateStr) return false;
  return Date.now() - new Date(dateStr).getTime() < 2 * 60 * 1000;
}

export default function CourierMap() {
  const [couriers, setCouriers] = useState<CourierLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [selectedCourierId, setSelectedCourierId] = useState<number | null>(null);

  const fetchLocations = async () => {
    try {
      const r = await fetch("/api/couriers/locations");
      if (!r.ok) return;
      const data = await r.json();
      setCouriers(Array.isArray(data) ? data : []);
    } catch {}
    finally { setLoading(false); setLastRefresh(new Date()); }
  };

  useEffect(() => { fetchLocations(); }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchLocations, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const withLocation = couriers.filter(hasLocation);
  const onlineCount = couriers.filter(c => isOnline(c.updatedAt)).length;
  const defaultCenter: [number, number] = [37.02, 35.91];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Kurye Haritası</h1>
          <p className="text-muted-foreground mt-1">
            {couriers.length} kurye ·{" "}
            <span className="text-green-600 font-semibold">{onlineCount} çevrimiçi</span>
            {withLocation.length > 0 && (
              <span className="text-muted-foreground"> · {withLocation.length} konum aktif</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoRefresh(v => !v)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
              autoRefresh
                ? "bg-green-500/10 border-green-500/30 text-green-700 hover:bg-green-500/20"
                : "border-border text-muted-foreground hover:border-primary/40"
            }`}
          >
            {autoRefresh ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {autoRefresh ? "Canlı" : "Duraklat"}
          </button>
          <button
            onClick={fetchLocations}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Yenile
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Harita */}
        <div className="lg:col-span-3 bg-card rounded-2xl border border-border shadow-sm overflow-hidden" style={{ height: 520 }}>
          {loading && couriers.length === 0 ? (
            <div className="flex items-center justify-center h-full gap-3 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Harita yükleniyor...</span>
            </div>
          ) : (
            <MapContainer
              center={withLocation.length > 0 ? [withLocation[0].lat, withLocation[0].lng] : defaultCenter}
              zoom={13}
              style={{ height: "100%", width: "100%" }}
              zoomControl={true}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <AutoFitBounds locations={withLocation} />
              <FlyToMarker locations={withLocation} selectedId={selectedCourierId} />
              {withLocation.map((loc) => {
                const online = isOnline(loc.updatedAt);
                const name = `${loc.firstName} ${loc.lastName}`;
                return (
                  <Marker
                    key={loc.courierId}
                    position={[loc.lat, loc.lng]}
                    icon={makeCourierIcon(name, online, loc.courierId)}
                  >
                    <Popup>
                      <div className="text-sm min-w-[150px]">
                        <p className="font-bold text-base mb-1">{name}</p>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`w-2 h-2 rounded-full ${online ? "bg-green-500" : "bg-slate-400"}`} />
                          <span className={`text-xs font-semibold ${online ? "text-green-600" : "text-slate-500"}`}>
                            {online ? "Çevrimiçi" : "Çevrimdışı"}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                          <span>🕐</span> {minutesAgo(loc.updatedAt)}
                        </p>
                        {loc.accuracy && (
                          <p className="text-xs text-gray-400 mt-0.5">±{Math.round(loc.accuracy)}m</p>
                        )}
                      </div>
                    </Popup>
                  </Marker>
                );
              })}

              {/* GPS'siz kurye mesajı harita üzerinde */}
              {withLocation.length === 0 && !loading && (
                <div
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    transform: "translate(-50%,-50%)",
                    zIndex: 1000,
                    background: "white",
                    borderRadius: 12,
                    padding: "16px 24px",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.15)",
                    textAlign: "center",
                    pointerEvents: "none",
                  }}
                >
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🛵</div>
                  <p style={{ fontWeight: 600, fontSize: 14, color: "#374151" }}>GPS konumu yok</p>
                  <p style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                    Kuryeler uygulamayı açtığında burada görünür
                  </p>
                </div>
              )}
            </MapContainer>
          )}
        </div>

        {/* Kurye listesi */}
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-border bg-secondary/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-primary" />
              <span className="font-bold text-sm text-foreground">
                Kuryeler ({couriers.length})
              </span>
            </div>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {lastRefresh.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {couriers.length === 0 && !loading ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
                <MapPin className="w-8 h-8 opacity-20" />
                <p className="text-sm">Aktif kurye yok</p>
              </div>
            ) : (
              [...couriers]
                .sort((a, b) => {
                  const aOnline = isOnline(a.updatedAt) ? 1 : 0;
                  const bOnline = isOnline(b.updatedAt) ? 1 : 0;
                  if (bOnline !== aOnline) return bOnline - aOnline;
                  if (a.updatedAt && b.updatedAt)
                    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
                  return 0;
                })
                .map((loc) => {
                  const online = isOnline(loc.updatedAt);
                  const hasGps = loc.lat !== null;
                  return (
                    <div
                      key={loc.courierId}
                      onClick={() => { if (hasGps) setSelectedCourierId(loc.courierId); }}
                      className={`px-4 py-3 transition-colors ${hasGps ? "cursor-pointer hover:bg-primary/10 active:bg-primary/20" : "hover:bg-secondary/20"} ${selectedCourierId === loc.courierId ? "bg-primary/10 border-l-2 border-primary" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-sm flex-shrink-0"
                          style={{
                            background: online ? getCourierColor(loc.courierId).light : "#f1f5f9",
                            border: `2.5px solid ${online ? getCourierColor(loc.courierId).main : "#e2e8f0"}`,
                            boxShadow: online ? `0 0 0 3px ${getCourierColor(loc.courierId).glow}` : "none",
                          }}
                        >
                          {getCourierEmoji(`${loc.firstName} ${loc.lastName}`)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {loc.firstName} {loc.lastName}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {hasGps ? (
                              <>
                                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${online ? "bg-green-500" : "bg-slate-400"}`} />
                                <p className={`text-xs ${online ? "text-green-600 font-medium" : "text-muted-foreground"}`}>
                                  {loc.updatedAt ? minutesAgo(loc.updatedAt) : ""}
                                </p>
                              </>
                            ) : (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-slate-300" />
                                <p className="text-xs text-muted-foreground">GPS yok</p>
                              </>
                            )}
                          </div>
                        </div>
                        {hasGps && (
                          <span title="Haritada göster">
                            <MapPin className="w-3.5 h-3.5 text-primary/60" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
            )}
          </div>

          {autoRefresh && (
            <div className="px-4 py-2.5 border-t border-border bg-green-500/5">
              <div className="flex items-center gap-2 text-xs text-green-700 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                10 saniyede bir güncelleniyor
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
