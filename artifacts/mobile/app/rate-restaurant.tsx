import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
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
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
const STAR_LABELS = ["", "Berbat", "Kötü", "İdare Eder", "İyi", "Mükemmel"];

function StarRow({ stars, onSelect }: { stars: number; onSelect: (n: number) => void }) {
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map(n => (
        <Pressable
          key={n}
          onPress={() => {
            onSelect(n);
            if (Platform.OS !== "web") Haptics.selectionAsync();
          }}
          style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={[styles.starIcon, n <= stars && styles.starActive]}>★</Text>
        </Pressable>
      ))}
    </View>
  );
}

function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return "Misafir";
  return `${d.slice(0, 2)}** *** **${d.slice(-2)}`;
}

export default function RateRestaurantScreen() {
  const insets = useSafeAreaInsets();
  const { phoneNumber } = useAuth();
  const params = useLocalSearchParams<{ orderId?: string; courierId?: string }>();
  const orderId = params.orderId ? Number(params.orderId) : null;
  const courierId = params.courierId ? Number(params.courierId) : null;

  const [restStars, setRestStars] = useState(0);
  const [courierStars, setCourierStars] = useState(0);
  const [comment, setComment] = useState("");
  const [courierComment, setCourierComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const hasCourier = !!courierId;

  const handleSubmit = async () => {
    if (restStars === 0) {
      Alert.alert("Puan Seçin", "Lütfen restoran için en az bir yıldız seçin.");
      return;
    }
    if (hasCourier && courierStars === 0) {
      Alert.alert("Puan Seçin", "Lütfen kurye için en az bir yıldız seçin.");
      return;
    }
    setSubmitting(true);
    try {
      const requests: Promise<Response>[] = [
        fetch(`${API_BASE}/api/ratings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: restStars,
            comment: comment.trim() || null,
            phoneNumber: phoneNumber ?? undefined,
            orderId: orderId ?? undefined,
          }),
        }),
      ];
      if (hasCourier && courierStars > 0) {
        requests.push(
          fetch(`${API_BASE}/api/courier-ratings`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              rating: courierStars,
              comment: courierComment.trim() || null,
              courierId,
              orderId: orderId ?? undefined,
            }),
          })
        );
      }
      const results = await Promise.all(requests);
      const allOk = results.every(r => r.ok);
      if (allOk) {
        setSubmitted(true);
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Alert.alert("Hata", "Değerlendirmeniz gönderilemedi, lütfen tekrar deneyin.");
      }
    } catch {
      Alert.alert("Bağlantı Hatası", "Sunucuya ulaşılamadı.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.successWrap}>
          <View style={styles.successIcon}>
            <Feather name="check-circle" size={64} color={C.success} />
          </View>
          <Text style={styles.successTitle}>Teşekkürler!</Text>
          <Text style={styles.successSub}>
            Değerlendirmeniz başarıyla gönderildi. Görüşleriniz bizim için çok değerli.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.doneBtn, { opacity: pressed ? 0.85 : 1 }]}
            onPress={() => router.replace("/")}
          >
            <Text style={styles.doneBtnText}>Ana Sayfaya Dön</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={C.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Değerlendirme</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Restoran Puanı ── */}
          <View style={styles.ratingCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardEmoji}>🍖</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>ÇD Döner</Text>
                <Text style={styles.cardSub}>Yemek ve genel deneyim</Text>
              </View>
            </View>
            <StarRow stars={restStars} onSelect={setRestStars} />
            {restStars > 0 && (
              <Text style={styles.starLabel}>{STAR_LABELS[restStars]}</Text>
            )}
          </View>

          {/* ── Kurye Puanı ── */}
          {hasCourier && (
            <View style={styles.ratingCard}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardEmoji}>🛵</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>Kurye</Text>
                  <Text style={styles.cardSub}>Teslimat hızı ve davranış</Text>
                </View>
              </View>
              <StarRow stars={courierStars} onSelect={setCourierStars} />
              {courierStars > 0 && (
                <Text style={styles.starLabel}>{STAR_LABELS[courierStars]}</Text>
              )}
            </View>
          )}

          {/* ── Yorum (opsiyonel) ── */}
          <View style={styles.commentSection}>
            <Text style={styles.sectionLabel}>
              Yorumunuz <Text style={styles.optionalTag}>(opsiyonel)</Text>
            </Text>
            <TextInput
              style={styles.textArea}
              value={comment}
              onChangeText={setComment}
              placeholder="Yemekler, teslimat, genel deneyiminiz hakkında düşüncelerinizi paylaşın..."
              placeholderTextColor={C.textMuted}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
            <Text style={styles.charCount}>{comment.length}/500</Text>
          </View>

          {/* Kimlik bilgisi */}
          <View style={styles.identityRow}>
            <Feather name="user" size={13} color={C.textMuted} />
            <Text style={styles.identityText}>
              {phoneNumber
                ? `Yorumunuz ${maskPhone(phoneNumber)} olarak görünecek`
                : 'Yorumunuz "Misafir" olarak görünecek'}
            </Text>
          </View>

          {/* Gönder */}
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              restStars === 0 && styles.submitBtnDisabled,
              { opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleSubmit}
            disabled={submitting || restStars === 0}
          >
            {submitting ? (
              <Text style={styles.submitBtnText}>Gönderiliyor...</Text>
            ) : (
              <>
                <Feather name="send" size={18} color="#fff" />
                <Text style={styles.submitBtnText}>Değerlendirmeyi Gönder</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center", justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  scroll: { padding: 20, gap: 12 },

  ratingCard: {
    backgroundColor: C.backgroundSecondary,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardEmoji: { fontSize: 32 },
  cardTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  cardSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 2 },

  starsRow: { flexDirection: "row", gap: 6, justifyContent: "center" },
  starIcon: { fontSize: 40, color: C.border },
  starActive: { color: "#FFA000" },
  starLabel: {
    textAlign: "center", fontSize: 14, fontFamily: "Inter_600SemiBold",
    color: "#FFA000",
  },

  commentSection: { gap: 8 },
  sectionLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginTop: 4 },
  optionalTag: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted },
  textArea: {
    backgroundColor: C.backgroundSecondary,
    borderRadius: 14, padding: 14,
    fontSize: 15, fontFamily: "Inter_400Regular", color: C.text,
    minHeight: 120, borderWidth: 1, borderColor: C.border,
  },
  charCount: {
    fontSize: 11, fontFamily: "Inter_400Regular",
    color: C.textMuted, textAlign: "right",
  },
  identityRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
    padding: 10, backgroundColor: C.backgroundSecondary, borderRadius: 10,
  },
  identityText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, flex: 1 },

  submitBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, backgroundColor: C.tint, borderRadius: 14,
    paddingVertical: 16, marginTop: 8,
    shadowColor: C.tint, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  submitBtnDisabled: { backgroundColor: C.textMuted, shadowOpacity: 0 },
  submitBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },

  successWrap: {
    flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16,
  },
  successIcon: {
    width: 120, height: 120, borderRadius: 60,
    backgroundColor: `${C.success}15`,
    alignItems: "center", justifyContent: "center",
  },
  successTitle: { fontSize: 28, fontFamily: "Inter_700Bold", color: C.text },
  successSub: {
    fontSize: 15, fontFamily: "Inter_400Regular",
    color: C.textSecondary, textAlign: "center", lineHeight: 22,
  },
  doneBtn: {
    backgroundColor: C.tint, borderRadius: 14,
    paddingVertical: 14, paddingHorizontal: 40, marginTop: 8,
  },
  doneBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
});
