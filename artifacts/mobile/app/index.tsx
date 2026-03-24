import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  Alert,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useListRestaurants } from "@workspace/api-client-react";

const C = Colors.light;

const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { phoneNumber, isLoggedIn, login } = useAuth();
  const { totalItems } = useCart();

  const [phone, setPhone] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const { data: restaurants, isLoading } = useListRestaurants({
    query: { enabled: isLoggedIn },
  });

  const startCooldown = () => {
    setResendCooldown(60);
    const timer = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const handleLogin = async () => {
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      Alert.alert("Hata", "Lütfen geçerli bir telefon numarası girin.");
      return;
    }
    setLoggingIn(true);
    try {
      const checkRes = await fetch(`${API_BASE}/api/auth/check-phone?phone=${cleaned}`);
      const checkData = await checkRes.json();
      if (checkData.verified) {
        await login(cleaned);
      } else {
        const sendRes = await fetch(`${API_BASE}/api/auth/send-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: cleaned }),
        });
        const sendData = await sendRes.json();
        if (sendData.alreadyVerified) {
          await login(cleaned);
        } else if (sendData.sent) {
          setOtpStep(true);
          startCooldown();
        } else {
          Alert.alert("Hata", "Kod gönderilemedi. Lütfen tekrar deneyin.");
        }
      }
    } catch {
      Alert.alert("Hata", "Bağlantı hatası. İnternet bağlantınızı kontrol edin.");
    }
    setLoggingIn(false);
  };

  const handleVerifyOtp = async () => {
    const cleaned = phone.replace(/\D/g, "");
    if (otp.length !== 6) {
      Alert.alert("Hata", "Lütfen 6 haneli kodu girin.");
      return;
    }
    setVerifying(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleaned, code: otp }),
      });
      const data = await res.json();
      if (data.verified) {
        await login(cleaned);
      } else {
        Alert.alert("Hata", data.error ?? "Yanlış doğrulama kodu.");
      }
    } catch {
      Alert.alert("Hata", "Bağlantı hatası.");
    }
    setVerifying(false);
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    const cleaned = phone.replace(/\D/g, "");
    try {
      await fetch(`${API_BASE}/api/auth/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleaned }),
      });
      startCooldown();
      Alert.alert("Tamam", "Yeni doğrulama kodu gönderildi.");
    } catch {
      Alert.alert("Hata", "Kod gönderilemedi.");
    }
  };

  if (!isLoggedIn) {
    return (
      <KeyboardAvoidingView
        style={[styles.loginContainer, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.loginContent}>
          <View style={styles.logoWrap}>
            <Feather name="shopping-bag" size={48} color={C.tint} />
          </View>
          <Text style={styles.loginTitle}>Yemek Sipariş</Text>

          {!otpStep ? (
            <>
              <Text style={styles.loginSubtitle}>Telefon numaranızla giriş yapın</Text>

              <View style={styles.inputWrap}>
                <Feather name="phone" size={18} color={C.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.phoneInput}
                  placeholder="05xx xxx xx xx"
                  placeholderTextColor={C.textMuted}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  maxLength={15}
                />
              </View>

              <Pressable
                style={({ pressed }) => [styles.loginBtn, { opacity: pressed ? 0.85 : 1 }]}
                onPress={handleLogin}
                disabled={loggingIn}
              >
                {loggingIn ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loginBtnText}>Devam Et</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.loginSubtitle}>
                <Text style={{ color: C.tint, fontFamily: "Inter_600SemiBold" }}>{phone}</Text>
                {" "}numarasına SMS ile gönderilen 6 haneli kodu girin
              </Text>

              <View style={styles.inputWrap}>
                <Feather name="lock" size={18} color={C.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.phoneInput, { letterSpacing: 6, fontSize: 20, fontFamily: "Inter_700Bold" }]}
                  placeholder="• • • • • •"
                  placeholderTextColor={C.textMuted}
                  keyboardType="number-pad"
                  value={otp}
                  onChangeText={(t) => setOtp(t.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  autoFocus
                />
              </View>

              <Pressable
                style={({ pressed }) => [styles.loginBtn, { opacity: pressed ? 0.85 : 1 }]}
                onPress={handleVerifyOtp}
                disabled={verifying}
              >
                {verifying ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.loginBtnText}>Doğrula ve Giriş Yap</Text>
                )}
              </Pressable>

              <Pressable
                onPress={handleResendOtp}
                disabled={resendCooldown > 0}
                style={styles.resendWrap}
              >
                <Text style={[styles.resendText, resendCooldown > 0 && { color: C.textMuted }]}>
                  {resendCooldown > 0 ? `Tekrar gönder (${resendCooldown}s)` : "Kodu tekrar gönder"}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => { setOtpStep(false); setOtp(""); }}
                style={styles.backLink}
              >
                <Feather name="arrow-left" size={14} color={C.textMuted} />
                <Text style={styles.adminLinkText}>Numarayı değiştir</Text>
              </Pressable>
            </>
          )}

          {!otpStep && (
            <Pressable onPress={() => router.push("/admin")} style={styles.adminLink}>
              <Feather name="settings" size={14} color={C.textMuted} />
              <Text style={styles.adminLinkText}>Admin Paneli</Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Merhaba 👋</Text>
          <Text style={styles.phoneDisplay}>{phoneNumber}</Text>
        </View>
        <View style={styles.headerRight}>
          <Pressable onPress={() => router.push("/cart")} style={styles.cartBtn}>
            <Feather name="shopping-cart" size={22} color={C.text} />
            {totalItems > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalItems}</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={() => router.push("/admin")} style={styles.adminBtn}>
            <Feather name="settings" size={20} color={C.textSecondary} />
          </Pressable>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Restoranlar</Text>

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={C.tint} />
          <Text style={styles.loadingText}>Yükleniyor...</Text>
        </View>
      ) : (
        <FlatList
          data={restaurants ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0) }]}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.card, { opacity: pressed ? 0.92 : 1 }]}
              onPress={() => router.push({ pathname: "/restaurant/[id]", params: { id: item.id } })}
            >
              <View style={styles.cardImagePlaceholder}>
                <Feather name="coffee" size={36} color={C.tint} />
              </View>
              <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardName}>{item.name}</Text>
                  <View style={styles.ratingWrap}>
                    <Feather name="star" size={12} color={C.warning} />
                    <Text style={styles.ratingText}>{item.rating.toFixed(1)}</Text>
                  </View>
                </View>
                <Text style={styles.cardDesc} numberOfLines={1}>{item.description}</Text>
                <View style={styles.cardMeta}>
                  <View style={styles.metaItem}>
                    <Feather name="clock" size={12} color={C.textMuted} />
                    <Text style={styles.metaText}>{item.deliveryTime}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Feather name="shopping-bag" size={12} color={C.textMuted} />
                    <Text style={styles.metaText}>Min. {item.minOrder}₺</Text>
                  </View>
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryText}>{item.category}</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Feather name="alert-circle" size={40} color={C.textMuted} />
              <Text style={styles.emptyText}>Restoran bulunamadı</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.backgroundSecondary,
  },
  loginContainer: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "center",
  },
  loginContent: {
    paddingHorizontal: 32,
    alignItems: "center",
  },
  logoWrap: {
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: `${C.tint}15`,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  loginTitle: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 8,
  },
  loginSubtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginBottom: 40,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.backgroundTertiary,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 16,
    width: "100%",
    marginBottom: 16,
    height: 56,
  },
  inputIcon: {
    marginRight: 10,
  },
  phoneInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    color: C.text,
  },
  loginBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    marginTop: 8,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  loginBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  adminLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 32,
  },
  adminLinkText: {
    fontSize: 13,
    color: C.textMuted,
    fontFamily: "Inter_400Regular",
  },
  resendWrap: {
    marginTop: 16,
    paddingVertical: 8,
  },
  resendText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    color: C.tint,
    textAlign: "center",
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: C.background,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  greeting: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  phoneDisplay: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cartBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontFamily: "Inter_700Bold",
  },
  adminBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
    flexDirection: "row",
  },
  cardImagePlaceholder: {
    width: 90,
    height: 90,
    backgroundColor: `${C.tint}12`,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
    padding: 12,
    gap: 4,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    flex: 1,
  },
  ratingWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: `${C.warning}15`,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ratingText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    color: C.warning,
  },
  cardDesc: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    flexWrap: "wrap",
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  metaText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  categoryPill: {
    backgroundColor: `${C.tint}15`,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  categoryText: {
    fontSize: 10,
    fontFamily: "Inter_500Medium",
    color: C.tint,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
  },
  emptyWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
});
