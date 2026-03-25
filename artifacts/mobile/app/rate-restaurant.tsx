import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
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

export default function RateRestaurantScreen() {
  const insets = useSafeAreaInsets();
  const { phoneNumber } = useAuth();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleStar = (n: number) => {
    setStars(n);
    if (Platform.OS !== "web") Haptics.selectionAsync();
  };

  const handleSubmit = async () => {
    if (stars === 0) {
      Alert.alert("Puan Seçin", "Lütfen en az bir yıldız seçin.");
      return;
    }
    if (comment.trim().length < 5) {
      Alert.alert("Yorum Eksik", "Lütfen en az 5 karakterlik bir yorum yazın.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: stars,
          comment: comment.trim(),
          phoneNumber: phoneNumber ?? undefined,
        }),
      });
      if (res.ok) {
        setSubmitted(true);
        if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Alert.alert("Hata", "Yorumunuz gönderilemedi, lütfen tekrar deneyin.");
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
            Yorumunuz başarıyla gönderildi. Görüşleriniz bizim için çok değerli.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.doneBtn, { opacity: pressed ? 0.85 : 1 }]}
            onPress={() => router.back()}
          >
            <Text style={styles.doneBtnText}>Geri Dön</Text>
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
          <Text style={styles.headerTitle}>Değerlendirme Yaz</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Restoran başlığı */}
          <View style={styles.restaurantTag}>
            <Text style={styles.restaurantEmoji}>🍖</Text>
            <Text style={styles.restaurantName}>ÇD Döner</Text>
          </View>

          {/* Yıldız seçimi */}
          <Text style={styles.sectionLabel}>Puanınız</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => handleStar(n)}
                style={({ pressed }) => [styles.starBtn, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.starIcon, n <= stars && styles.starActive]}>★</Text>
              </Pressable>
            ))}
          </View>
          {stars > 0 && (
            <Text style={styles.starLabel}>{STAR_LABELS[stars]}</Text>
          )}

          {/* Yorum alanı */}
          <Text style={styles.sectionLabel}>Yorumunuz</Text>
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

          {/* Kimlik bilgisi */}
          {phoneNumber ? (
            <View style={styles.identityRow}>
              <Feather name="user" size={13} color={C.textMuted} />
              <Text style={styles.identityText}>
                Yorumunuz {maskPhone(phoneNumber)} olarak görünecek
              </Text>
            </View>
          ) : (
            <View style={styles.identityRow}>
              <Feather name="user" size={13} color={C.textMuted} />
              <Text style={styles.identityText}>Yorumunuz "Misafir" olarak görünecek</Text>
            </View>
          )}

          {/* Gönder */}
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              stars === 0 && styles.submitBtnDisabled,
              { opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleSubmit}
            disabled={submitting || stars === 0}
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

function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return "Misafir";
  return `${d.slice(0, 2)}** *** **${d.slice(-2)}`;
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
  scroll: {
    padding: 24,
    gap: 8,
  },
  restaurantTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  restaurantEmoji: { fontSize: 28 },
  restaurantName: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  sectionLabel: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginTop: 16,
    marginBottom: 10,
  },
  starsRow: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  starBtn: {
    padding: 4,
  },
  starIcon: {
    fontSize: 44,
    color: C.border,
  },
  starActive: {
    color: "#FFA000",
  },
  starLabel: {
    textAlign: "center",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#FFA000",
    marginTop: 4,
  },
  textArea: {
    backgroundColor: C.backgroundSecondary,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
    minHeight: 140,
    borderWidth: 1,
    borderColor: C.border,
  },
  charCount: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "right",
    marginTop: 4,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
    padding: 10,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 10,
  },
  identityText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    flex: 1,
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 20,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnDisabled: {
    backgroundColor: C.textMuted,
    shadowOpacity: 0,
  },
  submitBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },

  // Success state
  successWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 16,
  },
  successIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: `${C.success}15`,
    alignItems: "center",
    justifyContent: "center",
  },
  successTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  successSub: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  doneBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 40,
    marginTop: 8,
  },
  doneBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
