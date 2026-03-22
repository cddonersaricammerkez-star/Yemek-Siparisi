import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

const C = Colors.light;

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected";
type OrderData = {
  status: OrderStatus;
  rejectionReason?: string | null;
  courierId?: number | null;
  courierFirstName?: string | null;
  courierLastName?: string | null;
  courierPhone?: string | null;
  estimatedDeliveryMinutes?: number | null;
};

const STATUS_STEPS: { key: OrderStatus; label: string; icon: string; color: string }[] = [
  { key: "pending", label: "Sipariş Alındı", icon: "check-circle", color: C.tint },
  { key: "preparing", label: "Hazırlanıyor", icon: "clock", color: "#F59E0B" },
  { key: "on-the-way", label: "Yolda", icon: "truck", color: "#3B82F6" },
  { key: "delivered", label: "Teslim Edildi", icon: "home", color: C.success },
];

function getStepIndex(status: OrderStatus) {
  if (status === "rejected") return -1;
  return STATUS_STEPS.findIndex((s) => s.key === status);
}

export default function OrderConfirmScreen() {
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

  const [status, setStatus] = useState<OrderStatus>("pending");
  const [rejected, setRejected] = useState(false);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [courier, setCourier] = useState<{ firstName: string; lastName: string; phone: string } | null>(null);
  const [estimatedMinutes, setEstimatedMinutes] = useState<number | null>(null);
  const [courierId, setCourierId] = useState<number | null>(null);
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const starScales = useRef([1, 2, 3, 4, 5].map(() => new Animated.Value(1))).current;
  const [selectedCourierRating, setSelectedCourierRating] = useState<number>(0);
  const [courierRatingSubmitted, setCourierRatingSubmitted] = useState(false);
  const [courierRatingSubmitting, setCourierRatingSubmitting] = useState(false);
  const courierStarScales = useRef([1, 2, 3, 4, 5].map(() => new Animated.Value(1))).current;

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await fetch(
        `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/orders/${orderId}`
      );
      if (!res.ok) return;
      const data: OrderData = await res.json();
      const s: OrderStatus = data.status;
      setStatus(s);
      if (s === "rejected") {
        setRejected(true);
        if (data.rejectionReason) setRejectionReason(data.rejectionReason);
      }
      if (data.courierId) setCourierId(data.courierId);
      if (data.courierFirstName && data.courierLastName && data.courierPhone) {
        setCourier({ firstName: data.courierFirstName, lastName: data.courierLastName, phone: data.courierPhone });
      }
      setEstimatedMinutes(data.estimatedDeliveryMinutes ?? null);
      if (s === "delivered" || s === "rejected") {
        if (pollRef.current) clearInterval(pollRef.current);
      }
    } catch {}
  }, [orderId]);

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

    fetchStatus();
    pollRef.current = setInterval(fetchStatus, 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [fetchStatus]);

  const stepIndex = getStepIndex(status);

  const submitRating = async (stars: number) => {
    if (ratingSubmitting || ratingSubmitted) return;
    setRatingSubmitting(true);
    try {
      await fetch(`https://${process.env.EXPO_PUBLIC_DOMAIN}/api/ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: stars, orderId: orderId ? Number(orderId) : undefined }),
      });
      setRatingSubmitted(true);
    } catch {}
    setRatingSubmitting(false);
  };

  const handleStarPress = (star: number) => {
    if (ratingSubmitted || ratingSubmitting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedRating(star);
    Animated.sequence([
      Animated.timing(starScales[star - 1], { toValue: 1.4, duration: 100, useNativeDriver: true }),
      Animated.timing(starScales[star - 1], { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start(() => submitRating(star));
  };

  const submitCourierRating = async (stars: number) => {
    if (courierRatingSubmitting || courierRatingSubmitted || !courierId) return;
    setCourierRatingSubmitting(true);
    try {
      await fetch(`https://${process.env.EXPO_PUBLIC_DOMAIN}/api/courier-ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating: stars, courierId, orderId: orderId ? Number(orderId) : undefined }),
      });
      setCourierRatingSubmitted(true);
    } catch {}
    setCourierRatingSubmitting(false);
  };

  const handleCourierStarPress = (star: number) => {
    if (courierRatingSubmitted || courierRatingSubmitting) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedCourierRating(star);
    Animated.sequence([
      Animated.timing(courierStarScales[star - 1], { toValue: 1.4, duration: 100, useNativeDriver: true }),
      Animated.timing(courierStarScales[star - 1], { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start(() => submitCourierRating(star));
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0),
          paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0),
        },
      ]}
    >
      <View style={styles.content}>
        {/* Animated icon */}
        <Animated.View
          style={[
            styles.iconWrap,
            {
              transform: [{ scale: scaleAnim }],
              backgroundColor: rejected ? `${C.error}15` : `${C.success}15`,
            },
          ]}
        >
          <Feather
            name={rejected ? "x-circle" : "check-circle"}
            size={72}
            color={rejected ? C.error : C.success}
          />
        </Animated.View>

        <Animated.View style={{ opacity: opacityAnim, alignItems: "center", gap: 10, width: "100%" }}>
          <Text style={styles.title}>
            {rejected ? "Sipariş Reddedildi" : "Siparişiniz Alındı!"}
          </Text>
          <Text style={styles.subtitle}>
            {rejected
              ? "Üzgünüz, siparişiniz kabul edilemedi."
              : "Siparişinizin durumunu aşağıdan takip edebilirsiniz."}
          </Text>

          {rejected && rejectionReason && (
            <View style={styles.rejectionBox}>
              <Feather name="alert-circle" size={15} color={C.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rejectionLabel}>Red Nedeni</Text>
                <Text style={styles.rejectionText}>{rejectionReason}</Text>
              </View>
            </View>
          )}

          {rejected && !rejectionReason && (
            <Text style={styles.rejectionHint}>Lütfen tekrar deneyin.</Text>
          )}

          {orderId && (
            <View style={styles.orderIdBadge}>
              <Text style={styles.orderIdLabel}>Sipariş No</Text>
              <Text style={styles.orderIdValue}>#{orderId}</Text>
            </View>
          )}

          {/* Estimated Delivery Time */}
          {!rejected && estimatedMinutes && status !== "delivered" && (
            <View style={styles.estimatedBox}>
              <Feather name="clock" size={16} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.estimatedLabel}>Tahmini Teslimat Süresi</Text>
                <Text style={styles.estimatedValue}>
                  yaklaşık {estimatedMinutes < 60 ? `${estimatedMinutes} dakika` : "1 saat"}
                </Text>
              </View>
            </View>
          )}

          {/* Courier info */}
          {!rejected && courier && (status === "on-the-way" || status === "delivered") && (
            <View style={styles.courierBox}>
              <View style={styles.courierAvatar}>
                <Text style={styles.courierInitials}>
                  {courier.firstName[0]}{courier.lastName[0]}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.courierName}>
                  {courier.firstName[0]}. {courier.lastName}
                </Text>
                <Text style={styles.courierLabel}>Kuryeniz</Text>
              </View>
              <Pressable
                onPress={() => {
                  const phone = courier.phone.replace(/\D/g, "");
                  const { Linking } = require("react-native");
                  Linking.openURL(`tel:${phone}`);
                }}
                style={({ pressed }) => [styles.callBtn, { opacity: pressed ? 0.8 : 1 }]}
              >
                <Feather name="phone" size={16} color="#fff" />
              </Pressable>
            </View>
          )}

          {/* Status tracker */}
          {!rejected && (
            <View style={styles.tracker}>
              {STATUS_STEPS.map((step, idx) => {
                const isCompleted = idx <= stepIndex;
                const isCurrent = idx === stepIndex;
                return (
                  <View key={step.key} style={styles.trackerStep}>
                    <View style={styles.trackerLeft}>
                      <View
                        style={[
                          styles.trackerDot,
                          isCompleted && { backgroundColor: step.color, borderColor: step.color },
                          isCurrent && styles.trackerDotCurrent,
                        ]}
                      >
                        {isCompleted && (
                          <Feather name={step.icon as any} size={14} color="#fff" />
                        )}
                      </View>
                      {idx < STATUS_STEPS.length - 1 && (
                        <View
                          style={[
                            styles.trackerLine,
                            idx < stepIndex && { backgroundColor: step.color },
                          ]}
                        />
                      )}
                    </View>
                    <View style={styles.trackerInfo}>
                      <Text
                        style={[
                          styles.trackerLabel,
                          isCompleted && { color: C.text, fontFamily: "Inter_600SemiBold" },
                        ]}
                      >
                        {step.label}
                      </Text>
                      {isCurrent && (
                        <Text style={styles.trackerCurrent}>Şu an bu aşamada</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>
      </View>

      {/* ── Puanlama Kartları ── */}
      {status === "delivered" && !rejected && (
        <View style={styles.ratingSection}>
          {/* Restoran Puanı */}
          <View style={styles.ratingCard}>
            <View style={styles.ratingCardHeader}>
              <Feather name="home" size={14} color="#E65100" />
              <Text style={styles.ratingCardTitle}>Restoranı Puanla</Text>
            </View>
            {ratingSubmitted ? (
              <View style={styles.ratingDoneRow}>
                <Feather name="check-circle" size={18} color={C.success} />
                <Text style={styles.ratingThanks}>Teşekkürler!</Text>
              </View>
            ) : (
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable key={star} onPress={() => handleStarPress(star)} disabled={ratingSubmitted || ratingSubmitting}>
                    <Animated.View style={{ transform: [{ scale: starScales[star - 1] }] }}>
                      <Feather name="star" size={32} color={star <= selectedRating ? "#F59E0B" : "#D1D5DB"} />
                    </Animated.View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Kurye Puanı */}
          {courierId && courier && (
            <View style={styles.ratingCard}>
              <View style={styles.ratingCardHeader}>
                <Feather name="truck" size={14} color="#3B82F6" />
                <Text style={styles.ratingCardTitle}>Kuryeyi Puanla</Text>
                <Text style={styles.ratingCardSub}>{courier.firstName[0]}. {courier.lastName}</Text>
              </View>
              {courierRatingSubmitted ? (
                <View style={styles.ratingDoneRow}>
                  <Feather name="check-circle" size={18} color={C.success} />
                  <Text style={styles.ratingThanks}>Teşekkürler!</Text>
                </View>
              ) : (
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable key={star} onPress={() => handleCourierStarPress(star)} disabled={courierRatingSubmitted || courierRatingSubmitting}>
                      <Animated.View style={{ transform: [{ scale: courierStarScales[star - 1] }] }}>
                        <Feather name="star" size={32} color={star <= selectedCourierRating ? "#F59E0B" : "#D1D5DB"} />
                      </Animated.View>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.historyBtn, { opacity: pressed ? 0.9 : 1 }]}
          onPress={() => router.replace("/orders-history")}
        >
          <Feather name="list" size={18} color={C.tint} />
          <Text style={styles.historyBtnText}>Siparişlerim</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.homeBtn, { opacity: pressed ? 0.9 : 1 }]}
          onPress={() => router.replace("/menu")}
        >
          <Feather name="home" size={18} color="#fff" />
          <Text style={styles.homeBtnText}>Menüye Dön</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "space-between",
  },
  ratingSection: {
    marginHorizontal: 16,
    marginBottom: 12,
    gap: 10,
  },
  ratingCard: {
    backgroundColor: "#FFF8F0",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#FFE0B2",
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: "center",
    gap: 10,
  },
  ratingCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ratingCardTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: "#1a1a1a",
  },
  ratingCardSub: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: "#888",
    marginLeft: 2,
  },
  ratingDoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  starsRow: {
    flexDirection: "row",
    gap: 6,
  },
  ratingThanks: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.success,
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 28,
  },
  iconWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 21,
  },
  orderIdBadge: {
    backgroundColor: C.backgroundTertiary,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 2,
  },
  orderIdLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  orderIdValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  tracker: {
    width: "100%",
    backgroundColor: C.backgroundSecondary,
    borderRadius: 16,
    padding: 20,
    gap: 0,
    marginTop: 4,
  },
  trackerStep: {
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
  },
  trackerLeft: {
    alignItems: "center",
    width: 28,
  },
  trackerDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: C.border,
    backgroundColor: C.background,
    alignItems: "center",
    justifyContent: "center",
  },
  trackerDotCurrent: {
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  trackerLine: {
    width: 2,
    height: 32,
    backgroundColor: C.border,
    marginVertical: 2,
  },
  trackerInfo: {
    paddingTop: 4,
    paddingBottom: 28,
    gap: 2,
  },
  trackerLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  trackerCurrent: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.tint,
  },
  rejectionBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: `${C.error}12`,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: `${C.error}30`,
    padding: 14,
    width: "100%",
  },
  rejectionLabel: {
    fontSize: 11,
    fontFamily: "Inter_700Bold",
    color: C.error,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  rejectionText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.error,
    lineHeight: 20,
  },
  rejectionHint: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
  estimatedBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 14,
    padding: 14,
    width: "100%",
  },
  estimatedLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: "#059669",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  estimatedValue: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#065F46",
  },
  courierBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: `${C.tint}30`,
    borderRadius: 14,
    padding: 14,
    width: "100%",
  },
  courierAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${C.tint}20`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  courierInitials: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  courierName: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  courierLabel: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginTop: 1,
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 12,
    gap: 10,
  },
  historyBtn: {
    borderWidth: 1.5,
    borderColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  historyBtnText: {
    color: C.tint,
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  homeBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  homeBtnText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
