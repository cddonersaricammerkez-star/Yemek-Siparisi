import { useState } from "react";
import { useListAdminOrders, useUpdateOrderStatus, getListAdminOrdersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency, formatDate } from "@/lib/format";
import { StatusBadge } from "./dashboard";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, Phone, CreditCard, MessageSquare, AlertCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

type FilterStatus = "all" | "pending" | "preparing" | "on-the-way" | "delivered" | "rejected";

const FILTERS: { value: FilterStatus; label: string }[] = [
  { value: "all", label: "Tümü" },
  { value: "pending", label: "Bekliyor" },
  { value: "preparing", label: "Hazırlanıyor" },
  { value: "on-the-way", label: "Yolda" },
  { value: "delivered", label: "Teslim Edildi" },
  { value: "rejected", label: "Reddedildi" },
];

export default function Orders() {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: orders = [], isLoading } = useListAdminOrders({
    query: { refetchInterval: 30000 } // Auto refresh every 30s
  });

  const { mutate: updateStatus, isPending: isUpdating } = useUpdateOrderStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAdminOrdersQueryKey() });
        toast({ title: "Sipariş durumu başarıyla güncellendi." });
      },
      onError: () => {
        toast({ title: "Hata", description: "Durum güncellenemedi.", variant: "destructive" });
      }
    }
  });

  const filteredOrders = filter === "all" ? orders : orders.filter(o => o.status === filter);

  const handleAction = (id: number, status: string) => {
    updateStatus({ id, data: { status: status as any } });
  };

  return (
    <div className="space-y-8">
      {/* Header & Filters */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Sipariş Yönetimi</h1>
          <p className="text-muted-foreground mt-1">Gelen siparişleri takip edin ve yönetin.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 bg-secondary p-1.5 rounded-xl border border-border">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${
                filter === f.value 
                  ? "bg-background text-foreground shadow-sm" 
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              }`}
            >
              {f.label}
              {f.value === "pending" && orders.filter(o => o.status === "pending").length > 0 && (
                <span className="ml-2 inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                  {orders.filter(o => o.status === "pending").length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-72 rounded-2xl" />)}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-24 text-center border-2 border-dashed border-border rounded-2xl bg-secondary/20">
          <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h3 className="text-lg font-bold text-foreground">Sipariş Bulunamadı</h3>
          <p className="text-muted-foreground mt-1">Bu filtreye uygun sipariş yok.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredOrders.map((order) => (
              <motion.div
                key={order.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className={`bg-card rounded-2xl p-6 border shadow-subtle flex flex-col gap-5 ${
                  order.status === 'pending' ? 'border-primary/50 shadow-primary/5' : 'border-border/60'
                }`}
              >
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-xl font-bold text-foreground">Sipariş #{order.id}</h3>
                    <p className="text-sm text-muted-foreground mt-1">{formatDate(order.createdAt)}</p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                <div className="h-px w-full bg-border/60" />

                {/* Info Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Phone className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase">Telefon</p>
                        <p className="text-sm font-semibold mt-0.5">{order.phoneNumber}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase">Adres</p>
                        <p className="text-sm font-medium mt-0.5 leading-snug">{order.deliveryAddress}</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <CreditCard className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-muted-foreground uppercase">Ödeme</p>
                        <p className="text-sm font-semibold mt-0.5">
                          {order.paymentMethod === 'cash' ? 'Kapıda Nakit' : 'Kredi Kartı'}
                        </p>
                      </div>
                    </div>
                    {order.note && (
                      <div className="flex items-start gap-3">
                        <MessageSquare className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-amber-600/70 dark:text-amber-500/70 uppercase">Müşteri Notu</p>
                          <p className="text-sm font-medium mt-0.5 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 p-2 rounded-lg border border-amber-200/50 dark:border-amber-500/20">{order.note}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="bg-secondary/30 rounded-xl p-4 border border-border/50">
                  <p className="text-xs font-bold text-muted-foreground uppercase mb-3">Sipariş İçeriği</p>
                  <ul className="space-y-2">
                    {order.items?.map((item: any, i: number) => (
                      <li key={i} className="flex justify-between items-center text-sm">
                        <span className="font-medium"><span className="text-primary mr-2">{item.quantity}x</span> {item.name}</span>
                        <span className="text-muted-foreground">{formatCurrency(item.price * item.quantity)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 pt-3 border-t border-border flex justify-between items-center">
                    <span className="font-bold text-foreground">Toplam Tutar</span>
                    <span className="text-xl font-bold text-primary">{formatCurrency(order.totalPrice)}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-auto pt-2 flex gap-3">
                  {order.status === "pending" && (
                    <>
                      <button 
                        onClick={() => handleAction(order.id, "preparing")}
                        disabled={isUpdating}
                        className="flex-1 py-3 px-4 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-amber-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center"
                      >
                        {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Hazırlamaya Başla"}
                      </button>
                      <button 
                        onClick={() => handleAction(order.id, "rejected")}
                        disabled={isUpdating}
                        className="py-3 px-6 bg-destructive/10 text-destructive hover:bg-destructive hover:text-white border border-destructive/20 hover:border-destructive rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-70"
                      >
                        Reddet
                      </button>
                    </>
                  )}
                  {order.status === "preparing" && (
                    <button 
                      onClick={() => handleAction(order.id, "on-the-way")}
                      disabled={isUpdating}
                      className="w-full py-3 px-4 bg-blue-500 hover:bg-blue-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center"
                    >
                      {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Yola Çıktı Olarak İşaretle"}
                    </button>
                  )}
                  {order.status === "on-the-way" && (
                    <button 
                      onClick={() => handleAction(order.id, "delivered")}
                      disabled={isUpdating}
                      className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98] disabled:opacity-70 flex justify-center items-center"
                    >
                      {isUpdating ? <Loader2 className="w-5 h-5 animate-spin" /> : "Teslim Edildi Olarak İşaretle"}
                    </button>
                  )}
                </div>

              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
