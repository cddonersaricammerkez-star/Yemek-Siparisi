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

function makeCourierIcon(name: string, online: boolean) {
  const color = online ? "#22c55e" : "#94a3b8";
  const bg = online ? "#fff9f7" : "#f8fafc";
  const border = online ? "#FF5722" : "#cbd5e1";
  const pulse = online
    ? `<circle cx="22" cy="22" r="21" fill="none" stroke="#FF5722" stroke-width="2" opacity="0.35">
        <animate attributeName="r" from="21" to="30" dur="1.5s" repeatCount="indefinite"/>
        <animate attributeName="opacity" from="0.35" to="0" dur="1.5s" repeatCount="indefinite"/>
      </circle>`
    : "";
  const html = `<div style="position:relative;width:48px;height:56px">
    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="56" viewBox="0 0 48 56" style="overflow:visible">
      ${pulse}
      <filter id="sh${name.replace(/\s/g,"")}">
        <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="rgba(0,0,0,.22)"/>
      </filter>
      <g filter="url(#sh${name.replace(/\s/g,"")})">
        <circle cx="24" cy="24" r="21" fill="${bg}" stroke="${border}" stroke-width="2.5"/>
      </g>
      <text x="24" y="31" text-anchor="middle" font-size="22" font-family="system-ui">🛵</text>
      <path d="M24 45 L18 36 Q24 38.5 30 36 Z" fill="${border}"/>
    </svg>
    <div style="position:absolute;top:2px;right:2px;width:10px;height:10px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.2)"></div>
  </div>`;
  return L.divIcon({
    html,
    iconSize: [48, 56],
    iconAnchor: [24, 52],
    popupAnchor: [0, -54],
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
    const interval = setInterval(fetchLocations, 15000);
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
              {withLocation.map((loc) => {
                const online = isOnline(loc.updatedAt);
                const name = `${loc.firstName} ${loc.lastName}`;
                return (
                  <Marker
                    key={loc.courierId}
                    position={[loc.lat, loc.lng]}
                    icon={makeCourierIcon(name, online)}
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
                    <div key={loc.courierId} className="px-4 py-3 hover:bg-secondary/20 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ${
                          online
                            ? "ring-green-500 bg-green-500/10 text-green-700"
                            : hasGps
                            ? "ring-slate-300 bg-secondary text-muted-foreground"
                            : "ring-slate-200 bg-secondary/50 text-muted-foreground"
                        }`}>
                          {loc.firstName[0]}{loc.lastName[0]}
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
                15 saniyede bir güncelleniyor
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
