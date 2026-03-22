import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const C = Colors.light;
const API = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected";

const STATUS_MAP: Record<OrderStatus, { label: string; color: string; icon: string }> = {
  pending: { label: "Sipariş Alındı", color: C.tint, icon: "clock" },
  preparing: { label: "Hazırlanıyor", color: "#F59E0B", icon: "clock" },
  "on-the-way": { label: "Yolda", color: "#3B82F6", icon: "truck" },
  delivered: { label: "Teslim Edildi", color: C.success, icon: "check-circle" },
  rejected: { label: "Reddedildi", color: C.error, icon: "x-circle" },
};

type OrderItem = { menuItemId: number; quantity: number; name: string; price: number };
type Order = {
  id: number;
  phoneNumber: string;
  restaurantName: string;
  items: OrderItem[];
  deliveryAddress: string;
  note: string | null;
  paymentMethod: string;
  totalPrice: number;
  status: OrderStatus;
  rejectionReason: string | null;
  adminUpdated: boolean;
  courierFirstName: string | null;
  courierLastName: string | null;
  courierPhone: string | null;
  createdAt: string;
};

type ChatMessage = {
  id: number;
  orderId: number;
  sender: string;
  text: string;
  readByCustomer: boolean;
  createdAt: string;
};

function ChatSection({ orderId }: { orderId: number }) {
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [closed, setClosed] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const loadMessages = useCallback(async (markRead = false) => {
    try {
      const url = `${API}/api/orders/${orderId}/messages${markRead ? "?sender=customer" : ""}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      const msgs: ChatMessage[] = data.messages ?? [];
      setMessages(msgs);
      setClosed(data.messagingClosed ?? false);
      const unread = msgs.some(m => m.sender === "restaurant" && !m.readByCustomer);
      if (!markRead) setHasUnread(unread);
      else setHasUnread(false);
    } catch {}
  }, [orderId]);

  useEffect(() => {
    loadMessages(false);
  }, [loadMessages]);

  useEffect(() => {
    if (expanded) {
      loadMessages(true);
      intervalRef.current = setInterval(() => loadMessages(true), 5000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [expanded, loadMessages]);

  useEffect(() => {
    if (expanded && messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, expanded]);

  const sendMessage = async () => {
    if (!text.trim() || sending || closed) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/api/orders/${orderId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: "customer", text: text.trim() }),
      });
      if (res.ok) {
        setText("");
        Keyboard.dismiss();
        await loadMessages(true);
      }
    } finally {
      setSending(false);
    }
  };

  const handleOpen = () => {
    setExpanded(true);
    setHasUnread(false);
  };

  if (!expanded) {
    return (
      <Pressable
        onPress={handleOpen}
        style={({ pressed }) => [styles.chatToggle, { opacity: pressed ? 0.8 : 1 }]}
      >
        <Feather name="message-circle" size={14} color={hasUnread ? C.tint : C.textSecondary} />
        <Text style={[styles.chatToggleText, hasUnread && { color: C.tint }]}>
          {hasUnread ? "Restoranın cevabı var!" : "Restorana mesaj gönder"}
        </Text>
        {hasUnread && (
          <View style={styles.unreadDot} />
        )}
        <Feather name="chevron-down" size={14} color={hasUnread ? C.tint : C.textMuted} />
      </Pressable>
    );
  }

  return (
    <View style={styles.chatSection}>
      <View style={styles.chatHeader}>
        <Feather name="message-circle" size={14} color={C.tint} />
        <Text style={styles.chatHeaderText}>Restoran ile Mesajlaşma</Text>
        <Pressable onPress={() => setExpanded(false)} style={styles.chatCloseBtn}>
          <Feather name="chevron-up" size={16} color={C.textMuted} />
        </Pressable>
      </View>

      {loading && messages.length === 0 ? (
        <View style={styles.chatEmpty}>
          <ActivityIndicator size="small" color={C.tint} />
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.chatEmpty}>
          <Feather name="message-circle" size={28} color={C.borderLight} />
          <Text style={styles.chatEmptyText}>Henüz mesaj yok.{"\n"}Aşağıdan mesajınızı yazın.</Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={styles.chatMessages}
          contentContainerStyle={{ padding: 12, gap: 8 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map(msg => (
            <View
              key={msg.id}
              style={[
                styles.msgBubbleWrap,
                msg.sender === "customer" ? styles.msgRight : styles.msgLeft,
              ]}
            >
              <View
                style={[
                  styles.msgBubble,
                  msg.sender === "customer" ? styles.msgBubbleCustomer : styles.msgBubbleRestaurant,
                ]}
              >
                <Text style={[styles.msgText, msg.sender === "customer" ? styles.msgTextCustomer : styles.msgTextRestaurant]}>
                  {msg.text}
                </Text>
                <Text style={[styles.msgTime, msg.sender === "customer" ? styles.msgTimeCustomer : styles.msgTimeRestaurant]}>
                  {new Date(msg.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                </Text>
              </View>
            </View>
          ))}
          {closed && (
            <Text style={styles.closedNote}>Görüşme sonlandırıldı.</Text>
          )}
        </ScrollView>
      )}

      {!closed && (
        <View style={styles.chatInputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Mesajınızı yazın..."
            placeholderTextColor={C.textMuted}
            style={styles.chatInput}
            multiline
            maxLength={500}
            returnKeyType="send"
          />
          <Pressable
            onPress={sendMessage}
            disabled={!text.trim() || sending}
            style={({ pressed }) => [
              styles.sendBtn,
              { opacity: !text.trim() || sending ? 0.5 : pressed ? 0.85 : 1 },
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="send" size={16} color="#fff" />
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function OrdersHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { phoneNumber } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [messagingEnabled, setMessagingEnabled] = useState(true);

  const fetchOrders = useCallback(async (isRefresh = false) => {
    if (!phoneNumber) return;
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch(
        `${API}/api/orders/history?phone=${encodeURIComponent(phoneNumber)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data);
    } catch {}
    finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [phoneNumber]);

  useEffect(() => {
    fetchOrders();
    const id = setInterval(() => fetchOrders(), 5000);
    return () => clearInterval(id);
  }, [fetchOrders]);

  useEffect(() => {
    const fetchStatus = () => {
      fetch(`${API}/api/restaurant-status`)
        .then(r => r.json())
        .then(d => setMessagingEnabled(d.messagingEnabled ?? true))
        .catch(() => {});
    };
    fetchStatus();
    const id = setInterval(fetchStatus, 15000);
    return () => clearInterval(id);
  }, []);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const paymentLabel = (method: string) =>
    method === "cash" ? "Kapıda Nakit" : "Kredi Kartı";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={[
          styles.container,
          { paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0) },
        ]}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.iconBtn}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Siparişlerim</Text>
          <View style={{ width: 44 }} />
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={C.tint} />
            <Text style={styles.loadingText}>Siparişler yükleniyor...</Text>
          </View>
        ) : (
          <FlatList
            data={orders}
            keyExtractor={(o) => String(o.id)}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchOrders(true)}
                tintColor={C.tint}
              />
            }
            contentContainerStyle={[
              styles.listContent,
              {
                paddingBottom:
                  insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0),
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Feather name="shopping-bag" size={52} color={C.textMuted} />
                <Text style={styles.emptyTitle}>Henüz siparişiniz yok</Text>
                <Text style={styles.emptySubtitle}>
                  İlk siparişinizi vermek için menüye dönün.
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.menuBtn, { opacity: pressed ? 0.9 : 1 }]}
                  onPress={() => router.replace("/menu")}
                >
                  <Text style={styles.menuBtnText}>Menüye Git</Text>
                </Pressable>
              </View>
            }
            renderItem={({ item: order }) => {
              const st = STATUS_MAP[order.status] ?? STATUS_MAP.pending;
              const canMessage = order.status !== "rejected";
              return (
                <View style={styles.card}>
                  {/* Card header */}
                  <View style={styles.cardHeader}>
                    <View>
                      <Text style={styles.cardOrderId}>Sipariş #{order.id}</Text>
                      <Text style={styles.cardDate}>{formatDate(order.createdAt)}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${st.color}18` }]}>
                      <Feather name={st.icon as any} size={12} color={st.color} />
                      <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                    </View>
                  </View>

                  {/* Items */}
                  <View style={styles.itemsList}>
                    {order.items.map((item, idx) => (
                      <View key={idx} style={styles.itemRow}>
                        <Text style={styles.itemName}>
                          {item.quantity}x {item.name}
                        </Text>
                        <Text style={styles.itemPrice}>
                          {(item.price * item.quantity).toFixed(2)}₺
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* Rejection Reason */}
                  {order.status === "rejected" && order.rejectionReason && (
                    <View style={styles.rejectionBox}>
                      <Feather name="alert-circle" size={13} color={C.error} />
                      <View style={styles.rejectionContent}>
                        <Text style={styles.rejectionLabel}>Red Nedeni</Text>
                        <Text style={styles.rejectionText}>{order.rejectionReason}</Text>
                      </View>
                    </View>
                  )}

                  {/* Admin Updated Notice */}
                  {order.adminUpdated && (
                    <View style={styles.adminUpdatedBox}>
                      <Feather name="check-circle" size={13} color="#2563EB" />
                      <Text style={styles.adminUpdatedText}>Sipariş admin tarafından güncellendi</Text>
                    </View>
                  )}

                  {/* Courier info */}
                  {(order.status === "on-the-way" || order.status === "delivered") && order.courierFirstName && (
                    <View style={styles.courierBox}>
                      <View style={styles.courierAvatar}>
                        <Text style={styles.courierInitials}>
                          {order.courierFirstName[0]}{order.courierLastName?.[0]}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.courierName}>
                          {order.courierFirstName[0]}. {order.courierLastName}
                        </Text>
                        <Text style={styles.courierLabel}>Kuryeniz</Text>
                      </View>
                      {order.status === "on-the-way" && order.courierPhone && (
                        <Pressable
                          onPress={() => {
                            const phone = (order.courierPhone as string).replace(/\D/g, "");
                            const { Linking } = require("react-native");
                            Linking.openURL(`tel:${phone}`);
                          }}
                          style={({ pressed }) => [styles.callBtn, { opacity: pressed ? 0.8 : 1 }]}
                        >
                          <Feather name="phone" size={14} color="#fff" />
                        </Pressable>
                      )}
                    </View>
                  )}

                  {/* Chat Section */}
                  {canMessage && messagingEnabled && (
                    <ChatSection orderId={order.id} />
                  )}

                  <View style={styles.divider} />

                  {/* Footer */}
                  <View style={styles.cardFooter}>
                    <View style={styles.footerRow}>
                      <Feather name="map-pin" size={13} color={C.textMuted} />
                      <Text style={styles.footerText} numberOfLines={1}>
                        {order.deliveryAddress}
                      </Text>
                    </View>
                    <View style={styles.footerRow}>
                      <Feather name="credit-card" size={13} color={C.textMuted} />
                      <Text style={styles.footerText}>{paymentLabel(order.paymentMethod)}</Text>
                    </View>
                    <View style={[styles.footerRow, styles.totalRow]}>
                      <Text style={styles.totalLabel}>Toplam</Text>
                      <Text style={styles.totalValue}>{order.totalPrice.toFixed(2)}₺</Text>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </KeyboardAvoidingView>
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  listContent: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  emptyWrap: { alignItems: "center", paddingTop: 80, gap: 10, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginTop: 8 },
  emptySubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center" },
  menuBtn: {
    backgroundColor: C.tint,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  menuBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  cardOrderId: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  cardDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  itemsList: { gap: 6, marginBottom: 12 },
  itemRow: { flexDirection: "row", justifyContent: "space-between" },
  itemName: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  itemPrice: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  divider: { height: 1, backgroundColor: C.borderLight, marginBottom: 12 },
  cardFooter: { gap: 6 },
  footerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  footerText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, flex: 1 },
  totalRow: { justifyContent: "space-between", marginTop: 4 },
  totalLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary },
  totalValue: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.tint },
  adminUpdatedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  adminUpdatedText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: "#2563EB",
    flex: 1,
  },
  rejectionBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: `${C.error}10`,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: `${C.error}25`,
    padding: 10,
    marginBottom: 10,
  },
  rejectionContent: { flex: 1 },
  rejectionLabel: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: C.error,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  rejectionText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
    lineHeight: 17,
  },
  courierBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: `${C.tint}25`,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  courierAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: `${C.tint}20`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  courierInitials: {
    fontSize: 12,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  courierName: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  courierLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginTop: 1,
  },
  callBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  // Chat styles
  chatToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.backgroundTertiary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  chatToggleText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
    flex: 1,
  },
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.tint,
  },
  chatSection: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: `${C.tint}30`,
    backgroundColor: "#FFF7ED",
    marginBottom: 10,
    overflow: "hidden",
  },
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: `${C.tint}20`,
    backgroundColor: `${C.tint}08`,
  },
  chatHeaderText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
    flex: 1,
  },
  chatCloseBtn: {
    padding: 2,
  },
  chatEmpty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
    gap: 6,
  },
  chatEmptyText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 16,
  },
  chatMessages: {
    maxHeight: 220,
  },
  msgBubbleWrap: {
    flexDirection: "row",
    marginBottom: 4,
  },
  msgLeft: {
    justifyContent: "flex-start",
  },
  msgRight: {
    justifyContent: "flex-end",
  },
  msgBubble: {
    maxWidth: "82%",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  msgBubbleCustomer: {
    backgroundColor: C.tint,
    borderBottomRightRadius: 4,
  },
  msgBubbleRestaurant: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: C.border,
  },
  msgText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  msgTextCustomer: { color: "#fff" },
  msgTextRestaurant: { color: C.text },
  msgTime: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    marginTop: 3,
  },
  msgTimeCustomer: { color: "rgba(255,255,255,0.7)", textAlign: "right" },
  msgTimeRestaurant: { color: C.textMuted },
  closedNote: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: C.borderLight,
    marginTop: 4,
  },
  chatInputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: `${C.tint}20`,
    backgroundColor: C.card,
  },
  chatInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.text,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxHeight: 80,
    backgroundColor: C.background,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
});
