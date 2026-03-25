import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const C = Colors.light;
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

type OrderItem = { name: string; quantity: number; price: number };

type HistoryOrder = {
  id: number;
  dailyNumber: number | null;
  items: OrderItem[];
  totalPrice: number;
  status: string;
  rejectionReason: string | null;
  deliveryAddress: string;
  createdAt: string;
  orderType: string | null;
  paymentMethod: string | null;
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  pending:    { label: "Beklemede",      color: "#F57C00", bg: "#FFF3E0", icon: "clock" },
  preparing:  { label: "Hazırlanıyor",   color: "#1565C0", bg: "#E3F2FD", icon: "tool" },
  "on-the-way": { label: "Yolda",        color: "#2E7D32", bg: "#E8F5E9", icon: "navigation" },
  delivered:  { label: "Teslim Edildi",  color: "#2E7D32", bg: "#E8F5E9", icon: "check-circle" },
  rejected:   { label: "İptal Edildi",   color: "#C62828", bg: "#FFEBEE", icon: "x-circle" },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  const day   = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year  = d.getFullYear();
  const hour  = String(d.getHours()).padStart(2, "0");
  const min   = String(d.getMinutes()).padStart(2, "0");
  return `${day}.${month}.${year} ${hour}:${min}`;
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, color: C.textMuted, bg: C.backgroundSecondary, icon: "help-circle" };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Feather name={cfg.icon as any} size={11} color={cfg.color} />
      <Text style={[styles.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
    </View>
  );
}

function OrderCard({ order }: { order: HistoryOrder }) {
  const [expanded, setExpanded] = useState(false);
  const isRejected = order.status === "rejected";

  return (
    <Pressable
      style={[styles.card, isRejected && styles.cardRejected]}
      onPress={() => setExpanded((v) => !v)}
    >
      {/* Üst satır */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderLeft}>
          <Text style={styles.cardOrderNo}>
            #{order.dailyNumber ?? order.id}
          </Text>
          <Text style={styles.cardDate}>{formatDate(order.createdAt)}</Text>
        </View>
        <View style={styles.cardHeaderRight}>
          <StatusBadge status={order.status} />
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={C.textMuted}
            style={{ marginLeft: 8 }}
          />
        </View>
      </View>

      {/* Fiyat + ürün özeti */}
      <View style={styles.cardSummary}>
        <Text style={styles.cardItems}>
          {order.items.slice(0, 2).map((i) => `${i.quantity}x ${i.name}`).join(", ")}
          {order.items.length > 2 ? ` +${order.items.length - 2} ürün` : ""}
        </Text>
        <Text style={styles.cardTotal}>{order.totalPrice.toFixed(2)}₺</Text>
      </View>

      {/* Açılır detay */}
      {expanded && (
        <View style={styles.detail}>
          <View style={styles.divider} />

          {/* Ürünler */}
          {order.items.map((item, i) => (
            <View key={i} style={styles.detailRow}>
              <Text style={styles.detailQty}>{item.quantity}x</Text>
              <Text style={styles.detailName}>{item.name}</Text>
              <Text style={styles.detailPrice}>{(item.price * item.quantity).toFixed(2)}₺</Text>
            </View>
          ))}

          <View style={styles.divider} />

          {/* Toplam */}
          <View style={styles.detailRow}>
            <Text style={[styles.detailName, { fontFamily: "Inter_600SemiBold" }]}>Toplam</Text>
            <Text style={[styles.detailPrice, { fontFamily: "Inter_700Bold", color: C.tint }]}>
              {order.totalPrice.toFixed(2)}₺
            </Text>
          </View>

          {/* Teslimat adresi */}
          {order.deliveryAddress ? (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={C.textMuted} />
              <Text style={styles.metaText}>{order.deliveryAddress}</Text>
            </View>
          ) : null}

          {/* Ödeme yöntemi */}
          {order.paymentMethod ? (
            <View style={styles.metaRow}>
              <Feather name="credit-card" size={13} color={C.textMuted} />
              <Text style={styles.metaText}>
                {order.paymentMethod === "cash" ? "Nakit" : order.paymentMethod === "card" ? "Kart" : order.paymentMethod}
              </Text>
            </View>
          ) : null}

          {/* İptal sebebi */}
          {isRejected && order.rejectionReason ? (
            <View style={styles.rejectionBox}>
              <Feather name="alert-circle" size={14} color="#C62828" />
              <View style={{ flex: 1 }}>
                <Text style={styles.rejectionLabel}>İptal Sebebi</Text>
                <Text style={styles.rejectionText}>{order.rejectionReason}</Text>
              </View>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

export default function OrderHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { phoneNumber } = useAuth();
  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!phoneNumber) { setLoading(false); return; }
    fetch(`${API_BASE}/api/orders/history?phone=${encodeURIComponent(phoneNumber)}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setOrders(data);
        else setError("Siparişler alınamadı.");
      })
      .catch(() => setError("Sunucuya bağlanılamadı."))
      .finally(() => setLoading(false));
  }, [phoneNumber]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Sipariş Geçmişim</Text>
        <View style={{ width: 40 }} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.tint} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Feather name="wifi-off" size={48} color={C.textMuted} />
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : !phoneNumber ? (
        <View style={styles.center}>
          <Feather name="user" size={48} color={C.textMuted} />
          <Text style={styles.emptyText}>Geçmişi görmek için giriş yapmanız gerekiyor.</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>🛵</Text>
          <Text style={styles.emptyTitle}>Henüz sipariş vermediniz</Text>
          <Text style={styles.emptyText}>İlk siparişinizi verdikten sonra burada görünecek.</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => String(o.id)}
          renderItem={({ item }) => <OrderCard order={item} />}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={styles.listCount}>{orders.length} sipariş</Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    backgroundColor: C.background,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
  },
  emptyIcon: { fontSize: 56 },
  emptyTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
  list: {
    padding: 16,
    gap: 12,
  },
  listCount: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginBottom: 8,
  },

  // Card
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: C.border,
    ...(Platform.OS === "web"
      ? { boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }
      : {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.06,
          shadowRadius: 6,
          elevation: 2,
        }),
  },
  cardRejected: {
    borderColor: "#FFCDD2",
    backgroundColor: "#FFFAFA",
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardHeaderLeft: { gap: 2 },
  cardHeaderRight: { flexDirection: "row", alignItems: "center" },
  cardOrderNo: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  cardDate: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  cardSummary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardItems: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    flex: 1,
    marginRight: 8,
  },
  cardTotal: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },

  // Badge
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },

  // Detail
  detail: { marginTop: 12, gap: 6 },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 6 },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  detailQty: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textMuted,
    minWidth: 24,
  },
  detailName: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.text,
    flex: 1,
  },
  detailPrice: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    flex: 1,
    lineHeight: 18,
  },

  // Rejection
  rejectionBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#FFEBEE",
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    alignItems: "flex-start",
  },
  rejectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: "#C62828",
    marginBottom: 2,
  },
  rejectionText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "#B71C1C",
    lineHeight: 18,
  },
});
