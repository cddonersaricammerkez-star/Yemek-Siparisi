import { useState, useEffect } from "react";
import { Route, Bike, RefreshCw, ChevronLeft, ChevronRight, Calendar } from "lucide-react";

const API = "/api";

type CourierKmEntry = {
  courierId: number;
  courierName: string;
  totalKm: number;
  orderCount: number;
  orders: { id: number; km: number | null }[];
};

function todayStr() {
  const d = new Date();
  return d.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })
    .split(".").reverse().join("-");
}

function formatDate(str: string) {
  const [y, m, d] = str.split("-");
  return `${d}.${m}.${y}`;
}

export default function CourierKm() {
  const [date, setDate] = useState(todayStr());
  const [data, setData] = useState<CourierKmEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async (d: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/orders/courier-km-daily?date=${d}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(date); }, [date]);

  const shiftDate = (days: number) => {
    const d = new Date(date + "T12:00:00");
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().split("T")[0]);
  };

  const isToday = date === todayStr();
  const totalKm = data.reduce((s, c) => s + c.totalKm, 0);
  const totalOrders = data.reduce((s, c) => s + c.orderCount, 0);

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-5">
      {/* Başlık */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center flex-shrink-0">
          <Route className="w-5 h-5 text-blue-500" />
        </div>
        <div>
          <h1 className="text-xl font-black text-foreground">Kurye KM</h1>
          <p className="text-sm text-muted-foreground">Günlük teslimat mesafesi özeti</p>
        </div>
        <button
          onClick={() => load(date)}
          disabled={loading}
          className="ml-auto p-2 rounded-xl hover:bg-secondary transition-colors text-muted-foreground disabled:opacity-50"
          title="Yenile"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Tarih Seçici */}
      <div className="flex items-center gap-2 bg-card border border-border rounded-xl p-3">
        <button
          onClick={() => shiftDate(-1)}
          className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 flex items-center gap-2 justify-center">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <span className="font-bold text-sm text-foreground">{formatDate(date)}</span>
          {isToday && (
            <span className="text-xs bg-primary/10 text-primary font-semibold px-2 py-0.5 rounded-full">Bugün</span>
          )}
        </div>
        <button
          onClick={() => shiftDate(1)}
          disabled={isToday}
          className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground disabled:opacity-30"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Özet Kartlar */}
      {data.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50 rounded-xl p-4 text-center">
            <p className="text-3xl font-black text-blue-600 dark:text-blue-400">
              {totalKm % 1 === 0 ? totalKm : totalKm.toFixed(1)}
            </p>
            <p className="text-xs font-semibold text-blue-500 dark:text-blue-400 uppercase tracking-wide mt-1">Toplam KM</p>
          </div>
          <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800/50 rounded-xl p-4 text-center">
            <p className="text-3xl font-black text-green-600 dark:text-green-400">{totalOrders}</p>
            <p className="text-xs font-semibold text-green-500 dark:text-green-400 uppercase tracking-wide mt-1">Toplam Teslimat</p>
          </div>
        </div>
      )}

      {/* Kurye Listesi */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-secondary rounded-xl animate-pulse" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <div className="text-center py-16">
          <Route className="w-12 h-12 text-muted-foreground opacity-20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium">Bu gün için km kaydı yok</p>
          <p className="text-xs text-muted-foreground mt-1">Kuryeler teslimatlarda km girdikçe burada görünür</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((courier, idx) => {
            const enteredCount = courier.orders.filter(o => o.km != null).length;
            const missingCount = courier.orderCount - enteredCount;
            return (
              <div key={courier.courierId} className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-3">
                  {/* Sıralama */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black flex-shrink-0 ${
                    idx === 0 ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400" :
                    idx === 1 ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" :
                    "bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400"
                  }`}>
                    {idx + 1}
                  </div>

                  {/* Kurye İkonu */}
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Bike className="w-5 h-5 text-primary" />
                  </div>

                  {/* Bilgiler */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground text-sm">{courier.courierName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground">{courier.orderCount} teslimat</span>
                      {missingCount > 0 && (
                        <span className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 px-1.5 py-0.5 rounded-full">
                          {missingCount} km girilmemiş
                        </span>
                      )}
                    </div>
                  </div>

                  {/* KM Değeri */}
                  <div className="text-right flex-shrink-0">
                    <p className={`text-2xl font-black ${courier.totalKm > 0 ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`}>
                      {courier.totalKm % 1 === 0 ? courier.totalKm : courier.totalKm.toFixed(1)}
                    </p>
                    <p className="text-xs text-muted-foreground">km</p>
                  </div>
                </div>

                {/* Sipariş detayları */}
                <div className="mt-3 pt-3 border-t border-border/50 flex flex-wrap gap-1.5">
                  {courier.orders.map(o => (
                    <span
                      key={o.id}
                      className={`text-xs px-2 py-0.5 rounded-md font-medium ${
                        o.km != null
                          ? "bg-blue-50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50"
                          : "bg-secondary text-muted-foreground border border-border"
                      }`}
                    >
                      #{o.id} {o.km != null ? `${o.km} km` : "—"}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
