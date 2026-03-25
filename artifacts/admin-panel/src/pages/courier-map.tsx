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
  lat: number;
  lng: number;
  accuracy: number | null;
  updatedAt: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

function makeCourierIcon(name: string, isOnline: boolean) {
  const initials = name.slice(0, 2).toUpperCase();
  const color = isOnline ? "#22c55e" : "#94a3b8";
  const bg = isOnline ? "#dcfce7" : "#f1f5f9";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
    <filter id="sh">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="rgba(0,0,0,.25)"/>
    </filter>
    <g filter="url(#sh)">
      <circle cx="22" cy="22" r="19" fill="${bg}" stroke="${color}" stroke-width="3"/>
      <text x="22" y="27" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" font-weight="700" fill="${color}">${initials}</text>
      <path d="M22 41 L16 33 Q22 35 28 33 Z" fill="${color}"/>
    </g>
    <circle cx="35" cy="9" r="7" fill="${isOnline ? "#22c55e" : "#94a3b8"}"/>
  </svg>`;
  return L.divIcon({
    html: svg,
    iconSize: [44, 54],
    iconAnchor: [22, 50],
    popupAnchor: [0, -52],
    className: "",
  });
}

function AutoFitBounds({ locations }: { locations: CourierLocation[] }) {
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

function isOnline(dateStr: string): boolean {
  return Date.now() - new Date(dateStr).getTime() < 2 * 60 * 1000;
}

export default function CourierMap() {
  const [locations, setLocations] = useState<CourierLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchLocations = async () => {
    try {
      const r = await fetch("/api/couriers/locations");
      if (!r.ok) return;
      const data = await r.json();
      setLocations(Array.isArray(data) ? data : []);
    } catch {}
    finally { setLoading(false); setLastRefresh(new Date()); }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(fetchLocations, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const onlineCount = locations.filter(l => isOnline(l.updatedAt)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Kurye Haritası</h1>
          <p className="text-muted-foreground mt-1">
            {locations.length} kurye konumda · <span className="text-green-600 font-semibold">{onlineCount} çevrimiçi</span>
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
          {loading && locations.length === 0 ? (
            <div className="flex items-center justify-center h-full gap-3 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin" />
              <span>Harita yükleniyor...</span>
            </div>
          ) : locations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
              <MapPin className="w-12 h-12 opacity-20" />
              <p className="font-medium">Henüz konum verisi yok</p>
              <p className="text-sm">Kuryeler uygulamayı açtıklarında burada görünür</p>
            </div>
          ) : (
            <MapContainer
              center={[locations[0]?.lat ?? 37.02, locations[0]?.lng ?? 35.91]}
              zoom={13}
              style={{ height: "100%", width: "100%" }}
              zoomControl={true}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              <AutoFitBounds locations={locations} />
              {locations.map((loc) => (
                <Marker
                  key={loc.courierId}
                  position={[loc.lat, loc.lng]}
                  icon={makeCourierIcon(`${loc.firstName} ${loc.lastName}`, isOnline(loc.updatedAt))}
                >
                  <Popup>
                    <div className="text-sm min-w-[150px]">
                      <p className="font-bold text-base mb-1">{loc.firstName} {loc.lastName}</p>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className={`w-2 h-2 rounded-full ${isOnline(loc.updatedAt) ? "bg-green-500" : "bg-slate-400"}`} />
                        <span className={`text-xs font-semibold ${isOnline(loc.updatedAt) ? "text-green-600" : "text-slate-500"}`}>
                          {isOnline(loc.updatedAt) ? "Çevrimiçi" : "Çevrimdışı"}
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
              ))}
            </MapContainer>
          )}
        </div>

        {/* Kurye listesi */}
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-border bg-secondary/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-primary" />
              <span className="font-bold text-sm text-foreground">Kuryeler</span>
            </div>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {lastRefresh.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border">
            {locations.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-2">
                <MapPin className="w-8 h-8 opacity-20" />
                <p className="text-sm">Konum yok</p>
              </div>
            ) : (
              [...locations].sort((a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
              ).map((loc) => {
                const online = isOnline(loc.updatedAt);
                return (
                  <div key={loc.courierId} className="px-4 py-3 hover:bg-secondary/20 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ring-2 ${
                        online ? "ring-green-500 bg-green-500/10 text-green-700" : "ring-slate-200 bg-secondary text-muted-foreground"
                      }`}>
                        {loc.firstName[0]}{loc.lastName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{loc.firstName} {loc.lastName}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${online ? "bg-green-500" : "bg-slate-400"}`} />
                          <p className={`text-xs ${online ? "text-green-600 font-medium" : "text-muted-foreground"}`}>
                            {minutesAgo(loc.updatedAt)}
                          </p>
                        </div>
                      </div>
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
