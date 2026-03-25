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

export default function OrderConfirmScreen() {
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [showMap, setShowMap] = useState(false);

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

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

  const trackingUrl = Platform.OS === "web" && typeof window !== "undefined"
    ? `${window.location.origin}/courier-track.html?orderId=${orderId}&apiBase=${encodeURIComponent(API_BASE)}`
    : null;

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={styles.content}>
        <Animated.View style={[styles.iconWrap, { transform: [{ scale: scaleAnim }] }]}>
          <Feather name="check-circle" size={72} color={C.success} />
        </Animated.View>

        <Animated.View style={{ opacity: opacityAnim, alignItems: "center", gap: 12 }}>
          <Text style={styles.title}>Siparişiniz Alındı!</Text>
          <Text style={styles.subtitle}>
            Siparişiniz hazırlanmaya başlandı. Kısa süre içinde kapınızda olacak.
          </Text>

          {orderId && (
            <View style={styles.orderIdBadge}>
              <Text style={styles.orderIdLabel}>Sipariş No</Text>
              <Text style={styles.orderIdValue}>#{orderId}</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <Feather name="clock" size={20} color={C.tint} />
              <Text style={styles.infoText}>Tahmini Teslimat</Text>
              <Text style={styles.infoValue}>30-45 dk</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoItem}>
              <Feather name="map-pin" size={20} color={C.tint} />
              <Text style={styles.infoText}>Takip</Text>
              <Text style={styles.infoValue}>Hazırlanıyor</Text>
            </View>
          </View>

          {orderId && (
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
        <Pressable
          style={({ pressed }) => [styles.homeBtn, { opacity: pressed ? 0.9 : 1 }]}
          onPress={() => router.replace("/")}
        >
          <Feather name="home" size={20} color="#fff" />
          <Text style={styles.homeBtnText}>Ana Sayfaya Dön</Text>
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
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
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
