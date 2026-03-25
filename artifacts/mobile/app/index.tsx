import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const cdLogoImg = require("../assets/images/cd-logo.jpeg");

const C = Colors.light;

const RESTAURANT_ID = 3;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { isLoggedIn, login } = useAuth();

  const [phone, setPhone] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState("");

  // Giriş yapıldıysa direk menüye yönlendir
  useEffect(() => {
    if (isLoggedIn) {
      router.replace({ pathname: "/restaurant/[id]", params: { id: RESTAURANT_ID } });
    }
  }, [isLoggedIn]);

  const formatPhoneDisplay = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 4) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
    if (digits.length <= 9) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 9)} ${digits.slice(9)}`;
  };

  const handleLogin = async () => {
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      setError("Lütfen geçerli bir telefon numarası girin.");
      return;
    }
    setError("");
    setLoggingIn(true);
    try {
      await login(cleaned);
    } catch {
      setError("Giriş yapılamadı. Lütfen tekrar deneyin.");
    }
    setLoggingIn(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Üst turuncu band */}
      <View style={[styles.heroBand, { paddingTop: insets.top + 36 }]}>
        <View style={styles.logoBox}>
          <Image source={cdLogoImg} style={styles.logoImg} resizeMode="cover" />
        </View>
        <Text style={styles.brandName}>ÇD - GO</Text>
        <Text style={styles.brandTagline}>Lezzetin adresi kapınızda</Text>
      </View>

      {/* Form kartı */}
      <View style={styles.formCard}>
        <Text style={styles.formTitle}>Giriş Yapın</Text>
        <Text style={styles.formSub}>Sipariş vermek için telefon numaranızı girin</Text>

        <View style={[styles.inputWrap, error ? styles.inputError : null]}>
          <Feather name="phone" size={18} color={error ? C.error : C.textMuted} style={styles.inputIcon} />
          <TextInput
            style={styles.phoneInput}
            placeholder="0555 123 45 67"
            placeholderTextColor={C.textMuted}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={v => { setError(""); setPhone(formatPhoneDisplay(v)); }}
            maxLength={14}
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />
        </View>

        <Text style={styles.addressHint}>📍 Gültele Mah. Elifsu Uludağ Cad. No: 138 Sarıçam / ADANA</Text>

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [styles.loginBtn, { opacity: pressed ? 0.88 : 1 }]}
          onPress={handleLogin}
          disabled={loggingIn}
        >
          {loggingIn ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Text style={styles.loginBtnText}>Devam Et</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </>
          )}
        </Pressable>

        <Text style={styles.privacyNote}>
          Giriş yaparak gizlilik politikamızı kabul etmiş olursunuz.
        </Text>
      </View>

      {/* Alt admin bağlantısı — çok küçük ve soluk */}
      <Pressable
        onPress={() => router.push("/admin")}
        style={[styles.adminLink, { paddingBottom: insets.bottom + 12 }]}
      >
        <Feather name="settings" size={12} color={C.textMuted} />
        <Text style={styles.adminLinkText}>Admin</Text>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.tint,
  },
  heroBand: {
    backgroundColor: C.tint,
    alignItems: "center",
    paddingBottom: 40,
  },
  logoBox: {
    width: 88,
    height: 88,
    borderRadius: 44,
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.35)",
  },
  logoImg: {
    width: 88,
    height: 88,
  },
  brandName: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  brandTagline: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.8)",
  },
  formCard: {
    flex: 1,
    backgroundColor: C.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 28,
    paddingTop: 32,
  },
  formTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 6,
  },
  formSub: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginBottom: 28,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.backgroundTertiary,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    paddingHorizontal: 16,
    height: 56,
    marginBottom: 8,
  },
  inputError: {
    borderColor: C.error,
    backgroundColor: "#FEF2F2",
  },
  inputIcon: {
    marginRight: 10,
  },
  phoneInput: {
    flex: 1,
    fontSize: 17,
    fontFamily: "Inter_500Medium",
    color: C.text,
    height: "100%",
  },
  errorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.error,
    marginBottom: 12,
    marginLeft: 4,
  },
  addressHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginTop: 8,
    marginBottom: 4,
    marginLeft: 4,
  },
  loginBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  loginBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  privacyNote: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
    marginTop: 20,
    lineHeight: 16,
  },
  adminLink: {
    backgroundColor: C.background,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  adminLinkText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
});
