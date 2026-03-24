import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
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

export default function OrderConfirmScreen() {
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();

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

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0),
          paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0),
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
});
