import { useState, useMemo } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { isToday, isThisWeek, isThisMonth, isThisYear, format } from "date-fns";
import { tr } from "date-fns/locale";
import {
  Package, TrendingUp, Bike, ChevronDown, ChevronUp,
  MapPin, Clock, CreditCard, Banknote, Phone,
} from "lucide-react";

type Period = "today" | "week" | "month" | "year";

const PERIOD_LABELS: Record<Period, string> = {
  today: "Günlük",
  week: "Haftalık",
  month: "Aylık",
  year: "Yıllık",
};

function filterByPeriod(date: Date, period: Period): boolean {
  if (period === "today") return isToday(date);
  if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
  if (period === "month") return isThisMonth(date);
  if (period === "year") return isThisYear(date);
  return true;
}

export default function CourierStats() {
  const [period, setPeriod] = useState<Period>("today");
  const [expandedCourier, setExpandedCourier] = useState<number | null>(null);

  const { data: allOrders = [], isLoading } = useListAdminOrders();

  const couriersData = useMemo(() => {
    const ordersWithCourier = allOrders.filter(
      (o) => o.courierId != null && o.status !== "rejected"
    );

    const map = new Map<number, {
      id: number;
      firstName: string;
      lastName: string;
      phone: string;
      periodOrders: typeof ordersWithCourier;
      todayCount: number;
      weekCount: number;
      monthCount: number;
      yearCount: number;
    }>();

    for (const o of ordersWithCourier) {
      const cid = o.courierId!;
      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          firstName: o.courierFirstName ?? "",
          lastName: o.courierLastName ?? "",
          phone: o.courierPhone ?? "",
          periodOrders: [],
          todayCount: 0,
          weekCount: 0,
          monthCount: 0,
          yearCount: 0,
        });
      }
      const entry = map.get(cid)!;
      const d = new Date(o.createdAt);
      if (isThisYear(d)) entry.yearCount++;
      if (isToday(d)) entry.todayCount++;
      if (isThisWeek(d, { weekStartsOn: 1 })) entry.weekCount++;
      if (isThisMonth(d)) entry.monthCount++;
      if (filterByPeriod(d, period)) entry.periodOrders.push(o);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.periodOrders.length - a.periodOrders.length
    );
  }, [allOrders, period]);

  const totalOrdersInPeriod = couriersData.reduce((s, c) => s + c.periodOrders.length, 0);
  const totalRevenueInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders.reduce((r, o) => r + Number(o.totalPrice), 0),
    0
  );
  const totalCashInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders
      .filter(o => o.paymentMethod === "cash")
      .reduce((r, o) => r + Number(o.totalPrice), 0),
    0
  );
  const totalCardInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders
      .filter(o => o.paymentMethod === "card")
      .reduce((r, o) => r + Number(o.totalPrice), 0),
    0
  );

  const toggle = (id: number) =>
    setExpandedCourier((prev) => (prev === id ? null : id));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kurye İstatistikleri</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Kuryeye tıklayarak sipariş detaylarını görüntüleyin
          </p>
        </div>
        <div className="flex items-center bg-secondary/50 rounded-xl p-1 gap-1 self-start">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => { setPeriod(p); setExpandedCourier(null); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                period === p
                  ? "bg-primary text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Sipariş</p>
            <p className="text-xl font-bold text-foreground">{totalOrdersInPeriod}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Ciro</p>
            <p className="text-xl font-bold text-foreground">{formatCurrency(totalRevenueInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Nakit Toplam</p>
            <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{formatCurrency(totalCashInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Kart Toplam</p>
            <p className="text-xl font-bold text-blue-700 dark:text-blue-400">{formatCurrency(totalCardInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Aktif Kurye</p>
            <p className="text-xl font-bold text-foreground">
              {couriersData.filter((c) => c.periodOrders.length > 0).length}
            </p>
          </div>
        </div>
      </div>

      {/* Courier list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : couriersData.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center">
          <Bike className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium">
            {period === "today" ? "Bugün henüz teslimat yok" :
             period === "week" ? "Bu hafta henüz teslimat yok" :
             period === "month" ? "Bu ay henüz teslimat yok" :
             "Bu yıl henüz teslimat yok"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {couriersData.map((courier) => {
            const isExpanded = expandedCourier === courier.id;
            const periodTotal = courier.periodOrders.reduce(
              (s, o) => s + Number(o.totalPrice), 0
            );
            const cashTotal = courier.periodOrders
              .filter(o => o.paymentMethod === "cash")
              .reduce((s, o) => s + Number(o.totalPrice), 0);
            const cardTotal = courier.periodOrders
              .filter(o => o.paymentMethod === "card")
              .reduce((s, o) => s + Number(o.totalPrice), 0);
            const cashCount = courier.periodOrders.filter(o => o.paymentMethod === "cash").length;
            const cardCount = courier.periodOrders.filter(o => o.paymentMethod === "card").length;
            const initials = (courier.firstName[0] ?? "") + (courier.lastName[0] ?? "");

            return (
              <div
                key={courier.id}
                className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm transition-shadow hover:shadow-md"
              >
                {/* Courier row — clickable */}
                <button
                  onClick={() => toggle(courier.id)}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-secondary/30 transition-colors"
                >
                  {/* Avatar */}
                  <div className="w-11 h-11 rounded-full bg-primary/10 border-2 border-primary/25 flex items-center justify-center font-bold text-primary text-sm shrink-0">
                    {initials}
                  </div>

                  {/* Name + phone */}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground text-base leading-tight">
                      {courier.firstName} {courier.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {courier.phone}
                    </p>
                  </div>

                  {/* Cash + Card totals — desktop */}
                  <div className="hidden sm:flex items-center gap-3 shrink-0">
                    {/* Cash */}
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center gap-1">
                        <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Nakit</span>
                      </div>
                      <span className="font-bold text-sm text-foreground">{formatCurrency(cashTotal)}</span>
                      <span className="text-[10px] text-muted-foreground">{cashCount} sipariş</span>
                    </div>
                    <div className="w-px h-10 bg-border" />
                    {/* Card */}
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                        <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">Kart</span>
                      </div>
                      <span className="font-bold text-sm text-foreground">{formatCurrency(cardTotal)}</span>
                      <span className="text-[10px] text-muted-foreground">{cardCount} sipariş</span>
                    </div>
                    <div className="w-px h-10 bg-border" />
                    {/* Period badges */}
                    <div className="flex items-center gap-2">
                      <StatBadge label="Bugün" value={courier.todayCount} color="orange" />
                      <StatBadge label="Hafta" value={courier.weekCount} color="blue" />
                      <StatBadge label="Ay" value={courier.monthCount} color="purple" />
                      <StatBadge label="Yıl" value={courier.yearCount} color="gray" />
                    </div>
                  </div>

                  {/* Mobile: cash + card inline */}
                  <div className="flex sm:hidden items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="flex items-center gap-1 justify-end">
                        <Banknote className="w-3 h-3 text-emerald-600" />
                        <span className="text-xs font-bold text-emerald-700">{formatCurrency(cashTotal)}</span>
                      </div>
                      <div className="flex items-center gap-1 justify-end mt-0.5">
                        <CreditCard className="w-3 h-3 text-blue-600" />
                        <span className="text-xs font-bold text-blue-700">{formatCurrency(cardTotal)}</span>
                      </div>
                    </div>
                    {isExpanded
                      ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
                      : <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    }
                  </div>

                  <div className="hidden sm:block shrink-0">
                    {isExpanded
                      ? <ChevronUp className="w-5 h-5 text-muted-foreground" />
                      : <ChevronDown className="w-5 h-5 text-muted-foreground" />
                    }
                  </div>
                </button>

                {/* Expanded order list */}
                {isExpanded && (
                  <div className="border-t border-border/60">
                    {courier.periodOrders.length === 0 ? (
                      <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                        Bu dönemde teslimat yok
                      </div>
                    ) : (
                      <>
                        {/* Table header */}
                        <div className="hidden sm:grid grid-cols-[2fr_3fr_90px_100px] gap-4 px-6 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide bg-secondary/20">
                          <span>Müşteri</span>
                          <span>Adres</span>
                          <span>Ödeme</span>
                          <span className="text-right">Tutar</span>
                        </div>

                        <div className="divide-y divide-border/40">
                          {courier.periodOrders
                            .slice()
                            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                            .map((order) => (
                              <div
                                key={order.id}
                                className="px-6 py-3.5 sm:grid sm:grid-cols-[2fr_3fr_90px_100px] sm:gap-4 sm:items-center flex flex-col gap-1"
                              >
                                {/* Müşteri */}
                                <div>
                                  <p className="text-sm font-semibold text-foreground">{order.phoneNumber}</p>
                                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                    <Clock className="w-3 h-3" />
                                    {format(new Date(order.createdAt), "d MMM, HH:mm", { locale: tr })}
                                  </p>
                                </div>

                                {/* Adres */}
                                <p className="text-sm text-muted-foreground flex items-start gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span className="break-words min-w-0">{order.deliveryAddress}</span>
                                </p>

                                {/* Ödeme */}
                                <div className="flex items-center gap-1.5">
                                  {order.paymentMethod === "cash"
                                    ? <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                                    : <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                                  }
                                  <span className={`text-xs font-medium ${
                                    order.paymentMethod === "cash"
                                      ? "text-emerald-700 dark:text-emerald-400"
                                      : "text-blue-700 dark:text-blue-400"
                                  }`}>
                                    {order.paymentMethod === "cash" ? "Nakit" : "Kart"}
                                  </span>
                                </div>

                                {/* Tutar */}
                                <p className="sm:text-right font-bold text-foreground">
                                  {formatCurrency(Number(order.totalPrice))}
                                </p>
                              </div>
                            ))}
                        </div>

                        {/* Subtotal — nakit / kart / toplam ayrı ayrı */}
                        <div className="border-t-2 border-primary/20 bg-primary/5">
                          <div className="px-6 py-3 grid grid-cols-3 gap-4 text-sm">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 text-emerald-600">
                                <Banknote className="w-4 h-4" />
                                <span className="font-semibold text-xs uppercase tracking-wide">Nakit</span>
                              </div>
                              <span className="font-bold text-base text-foreground">{formatCurrency(cashTotal)}</span>
                              <span className="text-xs text-muted-foreground">{cashCount} sipariş</span>
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5 text-blue-600">
                                <CreditCard className="w-4 h-4" />
                                <span className="font-semibold text-xs uppercase tracking-wide">Kart</span>
                              </div>
                              <span className="font-bold text-base text-foreground">{formatCurrency(cardTotal)}</span>
                              <span className="text-xs text-muted-foreground">{cardCount} sipariş</span>
                            </div>
                            <div className="flex flex-col gap-0.5 items-end">
                              <span className="font-semibold text-xs uppercase tracking-wide text-muted-foreground">{PERIOD_LABELS[period]} Toplamı</span>
                              <span className="font-bold text-lg text-primary">{formatCurrency(periodTotal)}</span>
                              <span className="text-xs text-muted-foreground">{courier.periodOrders.length} sipariş</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatBadge({
  label, value, color,
}: {
  label: string;
  value: number;
  color: "orange" | "blue" | "purple" | "gray";
}) {
  const colors = {
    orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
    blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    purple: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
    gray: "bg-secondary text-foreground",
  };
  return (
    <div className={`flex flex-col items-center px-3 py-1.5 rounded-xl text-xs font-semibold min-w-[48px] ${colors[color]}`}>
      <span className="text-base font-bold leading-none">{value}</span>
      <span className="font-medium opacity-80 mt-0.5">{label}</span>
    </div>
  );
}
