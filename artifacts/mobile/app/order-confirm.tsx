import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { createElement, useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

const C = Colors.light;
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected" | "unknown";

function playAlertSound() {
  if (Platform.OS !== "web") return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const times = [0, 0.35, 0.7];
    times.forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime + t);
      osc.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + t + 0.25);
      gain.gain.setValueAtTime(0.6, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.28);
    });
  } catch {}
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Sipariş Bekleniyor",
  preparing: "Hazırlanıyor",
  "on-the-way": "Yolda",
  delivered: "Teslim Edildi",
  rejected: "İptal Edildi",
  unknown: "Durum Bilinmiyor",
};

export default function OrderConfirmScreen() {
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [showMap, setShowMap] = useState(false);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>("pending");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [deliveredCourierId, setDeliveredCourierId] = useState<number | null>(null);

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const alertShownRef = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 80,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Sipariş durumu polling
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const checkStatus = async () => {
      if (cancelled) return;
      try {
        const res = await fetch(`${API_BASE}/api/orders/${orderId}/courier-location`);
        if (!res.ok) return;
        const data = await res.json();
        const status: OrderStatus = data.status ?? "unknown";

        if (!cancelled) setOrderStatus(status);

        if (status === "rejected" && !alertShownRef.current) {
          alertShownRef.current = true;
          const reason = data.rejectionReason ?? "Restoran tarafından iptal edildi.";
          if (!cancelled) setRejectionReason(reason);
          playAlertSound();
          // Sarsma animasyonu
          Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
          ]).start();
          if (interval) { clearInterval(interval); interval = null; }
        }

        if (status === "delivered") {
          if (interval) { clearInterval(interval); interval = null; }
          if (!cancelled && data.courierId) setDeliveredCourierId(data.courierId);
        }
      } catch {}
    };

    checkStatus();
    interval = setInterval(checkStatus, 10000);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [orderId]);

  const isRejected = orderStatus === "rejected";
  const isDelivered = orderStatus === "delivered";

  const trackingUrl = Platform.OS === "web" && typeof window !== "undefined"
    ? `${window.location.origin}/courier-track.html?orderId=${orderId}&apiBase=${encodeURIComponent(API_BASE)}`
    : null;

  return (
    <View
      style={[
        styles.container,
        isRejected && styles.containerRejected,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.iconWrap,
            isRejected && styles.iconWrapRejected,
            isDelivered && styles.iconWrapDelivered,
            { transform: [{ scale: scaleAnim }, { translateX: shakeAnim }] },
          ]}
        >
          {isRejected ? (
            <Feather name="x-circle" size={72} color="#E53935" />
          ) : isDelivered ? (
            <Feather name="package" size={72} color={C.success} />
          ) : (
            <Feather name="check-circle" size={72} color={C.success} />
          )}
        </Animated.View>

        <Animated.View style={{ opacity: opacityAnim, alignItems: "center", gap: 12 }}>
          <Text style={[styles.title, isRejected && styles.titleRejected]}>
            {isRejected ? "Siparişiniz İptal Edildi" : isDelivered ? "Siparişiniz Teslim Edildi!" : "Siparişiniz Alındı!"}
          </Text>

          {isRejected && rejectionReason ? (
            <View style={styles.rejectionCard}>
              <View style={styles.rejectionHeader}>
                <Feather name="alert-circle" size={18} color="#E53935" />
                <Text style={styles.rejectionTitle}>İptal Sebebi</Text>
              </View>
              <Text style={styles.rejectionReason}>{rejectionReason}</Text>
              <Text style={styles.rejectionNote}>
                Yeni bir sipariş vermek veya bizimle iletişime geçmek için ana sayfaya dönebilirsiniz.
              </Text>
            </View>
          ) : (
            <Text style={styles.subtitle}>
              {isDelivered
                ? "Siparişiniz teslim edildi. Afiyet olsun!"
                : "Siparişiniz hazırlanmaya başlandı. Kısa süre içinde kapınızda olacak."}
            </Text>
          )}

          {orderId && (
            <View style={[styles.orderIdBadge, isRejected && styles.orderIdBadgeRejected]}>
              <Text style={styles.orderIdLabel}>Sipariş No</Text>
              <Text style={[styles.orderIdValue, isRejected && styles.orderIdValueRejected]}>#{orderId}</Text>
            </View>
          )}

          {!isRejected && (
            <View style={styles.infoRow}>
              <View style={styles.infoItem}>
                <Feather name="clock" size={20} color={C.tint} />
                <Text style={styles.infoText}>Tahmini Teslimat</Text>
                <Text style={styles.infoValue}>30-45 dk</Text>
              </View>
              <View style={styles.infoDivider} />
              <View style={styles.infoItem}>
                <Feather name="activity" size={20} color={C.tint} />
                <Text style={styles.infoText}>Durum</Text>
                <Text style={styles.infoValue}>{STATUS_LABELS[orderStatus]}</Text>
              </View>
            </View>
          )}

          {orderId && !isRejected && (
            <Pressable
              style={({ pressed }) => [styles.trackBtn, { opacity: pressed ? 0.85 : 1 }]}
              onPress={() => setShowMap(true)}
            >
              <Text style={styles.trackBtnIcon}>🛵</Text>
              <Text style={styles.trackBtnText}>Siparişim Nerede?</Text>
            </Pressable>
          )}
        </Animated.View>
      </View>

      <View style={styles.actions}>
        {isDelivered && (
          <Pressable
            style={({ pressed }) => [styles.rateBtn, { opacity: pressed ? 0.88 : 1 }]}
            onPress={() => router.push({
              pathname: "/rate-restaurant",
              params: {
                orderId: orderId ?? "",
                courierId: deliveredCourierId ? String(deliveredCourierId) : "",
              },
            })}
          >
            <Text style={styles.rateBtnText}>⭐ Değerlendirme Yap</Text>
          </Pressable>
        )}
        <Pressable
          style={({ pressed }) => [
            styles.homeBtn,
            isRejected && styles.homeBtnRejected,
            { opacity: pressed ? 0.9 : 1 },
          ]}
          onPress={() => router.replace("/")}
        >
          <Feather name="home" size={20} color="#fff" />
          <Text style={styles.homeBtnText}>
            {isRejected ? "Yeni Sipariş Ver" : "Ana Sayfaya Dön"}
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={showMap}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowMap(false)}
      >
        <View style={[styles.modalContainer, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Kurye Takibi</Text>
            <Pressable onPress={() => setShowMap(false)} style={styles.closeBtn}>
              <Feather name="x" size={22} color={C.text} />
            </Pressable>
          </View>

          <View style={styles.mapWrapper}>
            {Platform.OS === "web" && trackingUrl
              ? createElement("iframe", {
                  src: trackingUrl,
                  style: {
                    width: "100%",
                    height: "100%",
                    border: "none",
                  },
                  allow: "geolocation",
                })
              : (
                <View style={styles.noMapContainer}>
                  <Text style={styles.noMapIcon}>🗺️</Text>
                  <Text style={styles.noMapText}>Harita yalnızca web tarayıcısında görüntülenebilir.</Text>
                </View>
              )
            }
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "space-between",
  },
  containerRejected: {
    backgroundColor: "#FFF5F5",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 32,
  },
  iconWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: `${C.success}15`,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapRejected: {
    backgroundColor: "#FFEBEE",
  },
  iconWrapDelivered: {
    backgroundColor: `${C.success}20`,
  },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  titleRejected: {
    color: "#E53935",
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  rejectionCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FFCDD2",
    padding: 20,
    width: "100%",
    gap: 10,
    shadowColor: "#E53935",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  rejectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rejectionTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#E53935",
  },
  rejectionReason: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#B71C1C",
    lineHeight: 24,
  },
  rejectionNote: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 20,
    marginTop: 4,
  },
  orderIdBadge: {
    backgroundColor: C.backgroundTertiary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  orderIdBadgeRejected: {
    backgroundColor: "#FFEBEE",
  },
  orderIdLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  orderIdValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  orderIdValueRejected: {
    color: "#E53935",
  },
  infoRow: {
    flexDirection: "row",
    backgroundColor: C.backgroundSecondary,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    marginTop: 8,
  },
  infoItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  infoDivider: {
    width: 1,
    backgroundColor: C.border,
    marginHorizontal: 12,
  },
  infoText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  infoValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  trackBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFF3EE",
    borderWidth: 1.5,
    borderColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginTop: 4,
    width: "100%",
  },
  trackBtnIcon: {
    fontSize: 20,
  },
  trackBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  rateBtn: {
    backgroundColor: "#FFF8E1",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#FFA000",
  },
  rateBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#E65100",
  },
  homeBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  homeBtnRejected: {
    backgroundColor: "#E53935",
    shadowColor: "#E53935",
  },
  homeBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: C.background,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  mapWrapper: {
    flex: 1,
  },
  noMapContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
  },
  noMapIcon: {
    fontSize: 48,
  },
  noMapText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
});
