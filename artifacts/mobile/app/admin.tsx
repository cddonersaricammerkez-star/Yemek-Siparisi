import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";

import Colors from "@/constants/colors";

const C = Colors.light;

type OrderItem = {
  menuItemId: number;
  quantity: number;
  name: string;
  price: number;
};

type AdminOrder = {
  id: number;
  phoneNumber: string;
  deliveryAddress: string;
  restaurantName: string;
  items: OrderItem[];
  note: string | null;
  paymentMethod: string;
  totalPrice: number;
  status: string;
  createdAt: string;
};

function paymentLabel(method: string) {
  if (method === "cash") return "Kapıda Nakit";
  if (method === "card") return "Kredi Kartı";
  return method;
}

function statusLabel(status: string) {
  if (status === "pending") return "Beklemede";
  if (status === "preparing") return "Hazırlanıyor";
  if (status === "delivered") return "Teslim Edildi";
  return status;
}

function statusColor(status: string) {
  if (status === "pending") return C.warning;
  if (status === "preparing") return C.tint;
  if (status === "delivered") return C.success;
  return C.textMuted;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchAdminOrders(domain: string): Promise<AdminOrder[]> {
  const res = await fetch(`https://${domain}/api/orders/admin`);
  if (!res.ok) throw new Error("Siparişler yüklenemedi");
  return res.json();
}

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "";

  const {
    data: orders,
    isLoading,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => fetchAdminOrders(domain),
    refetchInterval: 30000,
  });

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Admin Paneli</Text>
        <Pressable onPress={() => refetch()} style={styles.iconBtn}>
          <Feather name="refresh-cw" size={20} color={C.textSecondary} />
        </Pressable>
      </View>

      {/* Summary */}
      {orders && (
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{orders.length}</Text>
            <Text style={styles.summaryLabel}>Toplam Sipariş</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>
              {orders.filter((o) => o.status === "pending").length}
            </Text>
            <Text style={styles.summaryLabel}>Bekleyen</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>
              {orders.reduce((s, o) => s + o.totalPrice, 0).toFixed(0)}₺
            </Text>
            <Text style={styles.summaryLabel}>Toplam Ciro</Text>
          </View>
        </View>
      )}

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={C.tint} />
          <Text style={styles.loadingText}>Siparişler yükleniyor...</Text>
        </View>
      ) : (
        <FlatList
          data={orders ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0) },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={C.tint}
            />
          }
          renderItem={({ item: order }) => (
            <View style={styles.orderCard}>
              {/* Order Header */}
              <View style={styles.orderHeader}>
                <View style={styles.orderIdRow}>
                  <Text style={styles.orderId}>#{order.id}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${statusColor(order.status)}20` },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: statusColor(order.status) },
                      ]}
                    />
                    <Text
                      style={[styles.statusText, { color: statusColor(order.status) }]}
                    >
                      {statusLabel(order.status)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.orderDate}>{formatDate(order.createdAt)}</Text>
              </View>

              {/* Restaurant */}
              <View style={styles.orderRow}>
                <Feather name="coffee" size={14} color={C.textMuted} />
                <Text style={styles.orderRowText}>{order.restaurantName}</Text>
              </View>

              {/* Phone */}
              <View style={styles.orderRow}>
                <Feather name="phone" size={14} color={C.textMuted} />
                <Text style={styles.orderRowText}>{order.phoneNumber}</Text>
              </View>
              <View style={styles.orderRow}>
                <Feather name="map-pin" size={14} color={C.textMuted} />
                <Text style={styles.orderRowText} numberOfLines={2}>{order.deliveryAddress || "Adres belirtilmemiş"}</Text>
              </View>

              {/* Items */}
              <View style={styles.itemsSection}>
                {order.items.map((item, idx) => (
                  <View key={idx} style={styles.itemRow}>
                    <Text style={styles.itemQty}>{item.quantity}x</Text>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemPrice}>
                      {(item.price * item.quantity).toFixed(2)}₺
                    </Text>
                  </View>
                ))}
              </View>

              {/* Note */}
              {order.note ? (
                <View style={styles.noteRow}>
                  <Feather name="file-text" size={13} color={C.textMuted} />
                  <Text style={styles.noteText}>{order.note}</Text>
                </View>
              ) : null}

              {/* Footer */}
              <View style={styles.orderFooter}>
                <View style={styles.paymentRow}>
                  <Feather name="credit-card" size={13} color={C.textMuted} />
                  <Text style={styles.paymentText}>{paymentLabel(order.paymentMethod)}</Text>
                </View>
                <Text style={styles.totalPrice}>{order.totalPrice.toFixed(2)}₺</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Feather name="inbox" size={48} color={C.textMuted} />
              <Text style={styles.emptyTitle}>Henüz sipariş yok</Text>
              <Text style={styles.emptySubtitle}>Siparişler burada görünecek</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.backgroundSecondary },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: C.background,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: C.text },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryRow: {
    flexDirection: "row",
    padding: 12,
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: C.background,
    borderRadius: 14,
    padding: 12,
    alignItems: "center",
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 1,
  },
  summaryValue: { fontSize: 20, fontFamily: "Inter_700Bold", color: C.text },
  summaryLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  listContent: { paddingHorizontal: 12, paddingTop: 4, gap: 10 },
  orderCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
    gap: 8,
  },
  orderHeader: { gap: 4 },
  orderIdRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderId: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  orderDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  orderRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  orderRowText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  itemsSection: {
    backgroundColor: C.backgroundSecondary,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemQty: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: C.tint, width: 24 },
  itemName: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.text, flex: 1 },
  itemPrice: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  noteRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: `${C.warning}10`,
    borderRadius: 8,
    padding: 8,
  },
  noteText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    flex: 1,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
    paddingTop: 8,
    marginTop: 2,
  },
  paymentRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  paymentText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted },
  totalPrice: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.tint },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: C.text },
  emptySubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted },
});
