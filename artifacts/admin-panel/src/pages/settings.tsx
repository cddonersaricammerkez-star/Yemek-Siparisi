import { useEffect, useState } from "react";
import { Star, Users, Store, TrendingUp, RefreshCw } from "lucide-react";

const API = "/api";

type RatingStats = {
  average: number;
  count: number;
  distribution: Record<number, number>;
};

type CourierStat = {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  average: number;
  count: number;
  distribution: Record<number, number>;
};

function StarDisplay({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          className={s <= Math.round(value) ? "fill-amber-400 text-amber-400" : "fill-muted text-muted-foreground/30"}
        />
      ))}
    </div>
  );
}

function DistributionBar({ distribution, count }: { distribution: Record<number, number>; count: number }) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {[5, 4, 3, 2, 1].map((star) => {
        const n = distribution[star] ?? 0;
        const pct = count > 0 ? (n / count) * 100 : 0;
        return (
          <div key={star} className="flex items-center gap-2 text-xs">
            <span className="w-3 text-right text-muted-foreground font-medium">{star}</span>
            <Star size={11} className="fill-amber-400 text-amber-400 flex-shrink-0" />
            <div className="flex-1 bg-muted rounded-full h-2 overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="w-8 text-right text-muted-foreground">{n}</span>
          </div>
        );
      })}
    </div>
  );
}

function RatingCard({
  title,
  icon: Icon,
  stats,
  color,
}: {
  title: string;
  icon: React.ElementType;
  stats: RatingStats | null;
  color: string;
}) {
  const avg = stats?.average ?? 0;
  const count = stats?.count ?? 0;

  return (
    <div className="bg-card border border-border rounded-2xl p-6 flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-base text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground">{count} değerlendirme</p>
        </div>
      </div>

      {count === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Henüz değerlendirme yok</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <span className="text-5xl font-black text-foreground">{avg.toFixed(1)}</span>
            <div className="flex flex-col gap-1">
              <StarDisplay value={avg} size={18} />
              <span className="text-xs text-muted-foreground">{count} kişi puanladı</span>
            </div>
          </div>
          <DistributionBar distribution={stats!.distribution} count={count} />
        </>
      )}
    </div>
  );
}

export default function Settings() {
  const [restaurantStats, setRestaurantStats] = useState<RatingStats | null>(null);
  const [courierStats, setCourierStats] = useState<CourierStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAll = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    try {
      const [rsRes, couriersRes] = await Promise.all([
        fetch(`${API}/ratings/stats`),
        fetch(`${API}/couriers`),
      ]);
      if (rsRes.ok) setRestaurantStats(await rsRes.json());

      if (couriersRes.ok) {
        const couriers: { id: number; firstName: string; lastName: string; phone: string }[] = await couriersRes.json();
        const courierStatsList = await Promise.all(
          couriers.map(async (c) => {
            const res = await fetch(`${API}/courier-ratings/stats?courierId=${c.id}`);
            const stats: RatingStats = res.ok ? await res.json() : { average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
            return { ...c, ...stats };
          })
        );
        setCourierStats(courierStatsList);
      }
    } catch {}
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { fetchAll(); }, []);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black text-foreground">Ayarlar & Puanlamalar</h1>
          <p className="text-sm text-muted-foreground mt-1">Müşteri değerlendirmeleri ve genel istatistikler</p>
        </div>
        <button
          onClick={() => fetchAll(true)}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary text-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          Yenile
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Restoran Puanı */}
          <div>
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">Restoran Puanı</h2>
            <RatingCard
              title="Restoran Genel Puanı"
              icon={Store}
              stats={restaurantStats}
              color="bg-amber-500/10 text-amber-600"
            />
          </div>

          {/* Kurye Puanları */}
          <div>
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider mb-3">Kurye Puanları</h2>
            {courierStats.length === 0 ? (
              <div className="bg-card border border-border rounded-2xl p-8 text-center text-muted-foreground text-sm">
                Henüz kurye kaydı bulunmuyor
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {courierStats.map((c) => (
                  <RatingCard
                    key={c.id}
                    title={`${c.firstName} ${c.lastName}`}
                    icon={Users}
                    stats={{ average: c.average, count: c.count, distribution: c.distribution }}
                    color="bg-blue-500/10 text-blue-600"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Genel Özet */}
          {(restaurantStats?.count ?? 0) > 0 && (
            <div className="bg-gradient-to-br from-primary/5 to-primary/10 border border-primary/20 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-primary">Genel Özet</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-black text-foreground">{restaurantStats?.average.toFixed(1)}</p>
                  <p className="text-xs text-muted-foreground">Restoran Puanı</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black text-foreground">{restaurantStats?.count}</p>
                  <p className="text-xs text-muted-foreground">Toplam Değerlendirme</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-black text-foreground">
                    {courierStats.length > 0
                      ? (courierStats.filter(c => c.count > 0).reduce((a, c) => a + c.average, 0) /
                          Math.max(1, courierStats.filter(c => c.count > 0).length)).toFixed(1)
                      : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">Ortalama Kurye Puanı</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
