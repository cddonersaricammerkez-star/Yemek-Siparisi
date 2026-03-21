import { useState, useMemo } from "react";
import { useListAdminOrders } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import { isToday, isThisWeek, isThisMonth, format } from "date-fns";
import { tr } from "date-fns/locale";
import { Package, Phone, TrendingUp, Calendar, Bike, MapPin, ChevronDown, ChevronUp } from "lucide-react";

type Period = "today" | "week" | "month" | "all";

const PERIOD_LABELS: Record<Period, string> = {
  today: "Bugün",
  week: "Bu Hafta",
  month: "Bu Ay",
  all: "Tümü",
};

function filterByPeriod(date: Date, period: Period): boolean {
  if (period === "today") return isToday(date);
  if (period === "week") return isThisWeek(date, { weekStartsOn: 1 });
  if (period === "month") return isThisMonth(date);
  return true;
}

export default function CourierStats() {
  const [period, setPeriod] = useState<Period>("today");
  const [expandedAddresses, setExpandedAddresses] = useState<Set<number>>(new Set());

  const toggleAddress = (orderId: number) => {
    setExpandedAddresses((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const { data: allOrders = [], isLoading } = useListAdminOrders();

  const couriersData = useMemo(() => {
    const ordersWithCourier = allOrders.filter(
      (o) => o.courierId != null && o.status !== "rejected"
    );

    const map = new Map<
      number,
      {
        id: number;
        firstName: string;
        lastName: string;
        phone: string;
        allOrders: typeof ordersWithCourier;
        periodOrders: typeof ordersWithCourier;
        todayCount: number;
        weekCount: number;
        monthCount: number;
        totalCount: number;
      }
    >();

    for (const o of ordersWithCourier) {
      const cid = o.courierId!;
      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          firstName: o.courierFirstName ?? "",
          lastName: o.courierLastName ?? "",
          phone: o.courierPhone ?? "",
          allOrders: [],
          periodOrders: [],
          todayCount: 0,
          weekCount: 0,
          monthCount: 0,
          totalCount: 0,
        });
      }
      const entry = map.get(cid)!;
      const d = new Date(o.createdAt);
      entry.allOrders.push(o);
      entry.totalCount++;
      if (isToday(d)) entry.todayCount++;
      if (isThisWeek(d, { weekStartsOn: 1 })) entry.weekCount++;
      if (isThisMonth(d)) entry.monthCount++;
      if (filterByPeriod(d, period)) entry.periodOrders.push(o);
    }

    return Array.from(map.values()).sort((a, b) =>
      b.periodOrders.length - a.periodOrders.length
    );
  }, [allOrders, period]);

  const totalOrdersInPeriod = couriersData.reduce(
    (s, c) => s + c.periodOrders.length,
    0
  );
  const totalRevenueInPeriod = couriersData.reduce(
    (s, c) =>
      s + c.periodOrders.reduce((r, o) => r + Number(o.totalPrice), 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Kurye İstatistikleri</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Kuryeler bazında teslimat detayları ve özet sayılar
          </p>
        </div>

        <div className="flex items-center bg-secondary/50 rounded-xl p-1 gap-1 self-start">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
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

      {/* Summary row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Package className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Sipariş</p>
            <p className="text-xl font-bold text-foreground">{totalOrdersInPeriod}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
            <TrendingUp className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Toplam Ciro</p>
            <p className="text-xl font-bold text-foreground">{formatCurrency(totalRevenueInPeriod)}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 col-span-2 sm:col-span-1">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
            <Bike className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-medium">Aktif Kurye</p>
            <p className="text-xl font-bold text-foreground">{couriersData.filter(c => c.periodOrders.length > 0).length}</p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : couriersData.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center">
          <Bike className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium">
            {period === "today"
              ? "Bugün henüz teslimat yok"
              : period === "week"
              ? "Bu hafta henüz teslimat yok"
              : period === "month"
              ? "Bu ay henüz teslimat yok"
              : "Henüz teslimat yok"}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {couriersData.map((courier) => {
            const periodTotal = courier.periodOrders.reduce(
              (s, o) => s + Number(o.totalPrice),
              0
            );
            return (
              <div
                key={courier.id}
                className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm"
              >
                {/* Courier header */}
                <div className="px-6 py-4 border-b border-border/50 bg-secondary/20 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center font-bold text-sm text-primary">
                      {(courier.firstName[0] ?? "") + (courier.lastName[0] ?? "")}
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-base">
                        {courier.firstName} {courier.lastName}
                      </h3>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {courier.phone}
                      </p>
                    </div>
                  </div>

                  {/* Period counters */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <CountBadge label="Bugün" value={courier.todayCount} color="orange" />
                    <CountBadge label="Hafta" value={courier.weekCount} color="blue" />
                    <CountBadge label="Ay" value={courier.monthCount} color="purple" />
                    <CountBadge label="Toplam" value={courier.totalCount} color="gray" />
                  </div>
                </div>

                {/* Order list */}
                {courier.periodOrders.length === 0 ? (
                  <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                    Bu dönemde teslimat yok
                  </div>
                ) : (
                  <div className="divide-y divide-border/40">
                    {/* Table header */}
                    <div className="hidden sm:grid grid-cols-[1fr_2fr_1fr_1fr] gap-4 px-6 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide bg-secondary/10">
                      <span>Müşteri Tel</span>
                      <span>Adres</span>
                      <span>Ödeme</span>
                      <span className="text-right">Tutar</span>
                    </div>

                    {courier.periodOrders.map((order) => {
                      const isExpanded = expandedAddresses.has(order.id);
                      return (
                        <div
                          key={order.id}
                          className="px-6 py-3.5 grid grid-cols-1 sm:grid-cols-[1fr_2fr_1fr_1fr] gap-1 sm:gap-4 sm:items-center"
                        >
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span className="text-sm font-medium text-foreground">{order.phoneNumber}</span>
                            <span className="text-xs text-muted-foreground sm:hidden">
                              · {format(new Date(order.createdAt), "d MMM HH:mm", { locale: tr })}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <button
                              onClick={() => toggleAddress(order.id)}
                              className="flex items-center gap-1.5 w-full text-left group"
                            >
                              <MapPin className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
                              <span className={`text-sm text-muted-foreground group-hover:text-foreground transition-colors min-w-0 ${isExpanded ? "whitespace-normal break-words" : "truncate"}`}>
                                {order.deliveryAddress}
                              </span>
                              {isExpanded
                                ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0 ml-auto" />
                                : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0 ml-auto" />
                              }
                            </button>
                            <p className="hidden sm:flex text-xs text-muted-foreground mt-0.5 items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {format(new Date(order.createdAt), "d MMM HH:mm", { locale: tr })}
                            </p>
                          </div>
                          <div>
                            <span className={`inline-flex text-xs px-2 py-0.5 rounded-full font-medium ${
                              order.paymentMethod === "cash"
                                ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                            }`}>
                              {order.paymentMethod === "cash" ? "Nakit" : "Kart"}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-foreground">{formatCurrency(Number(order.totalPrice))}</span>
                          </div>
                        </div>
                      );
                    })}

                    {/* Subtotal */}
                    <div className="px-6 py-3.5 flex items-center justify-between bg-primary/5 border-t-2 border-primary/20">
                      <span className="text-sm font-semibold text-foreground">
                        {PERIOD_LABELS[period]} Toplamı ({courier.periodOrders.length} sipariş)
                      </span>
                      <span className="text-lg font-bold text-primary">
                        {formatCurrency(periodTotal)}
                      </span>
                    </div>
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

function CountBadge({
  label,
  value,
  color,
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
    <div className={`flex flex-col items-center px-3 py-1.5 rounded-xl text-xs font-semibold ${colors[color]}`}>
      <span className="text-base font-bold leading-none">{value}</span>
      <span className="font-medium opacity-80">{label}</span>
    </div>
  );
}
