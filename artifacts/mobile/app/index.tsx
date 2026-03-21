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
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";

const C = Colors.light;
const CD_LOGO = require("@/assets/images/cd-doner-logo.jpeg");

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { isLoggedIn, login } = useAuth();

  const [phone, setPhone] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Zaten giriş yapılmışsa direkt menüye yönlendir
  useEffect(() => {
    if (isLoggedIn) {
      router.replace("/menu");
    }
  }, [isLoggedIn]);

  const handleLogin = async () => {
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      Alert.alert("Hata", "Lütfen geçerli bir telefon numarası girin (en az 10 hane).");
      return;
    }
    setLoggingIn(true);
    await login(cleaned);
    setLoggingIn(false);
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        {
          paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0),
          paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 0),
        },
      ]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.content}>
        {/* Logo */}
        <Image source={CD_LOGO} style={styles.logo} resizeMode="cover" />

        <Text style={styles.brandName}>ÇD Döner</Text>
        <Text style={styles.slogan}>Gülümseten Lezzet...</Text>

        <View style={styles.divider} />

        <Text style={styles.loginTitle}>Sipariş vermek için giriş yapın</Text>
        <Text style={styles.loginSub}>Telefon numaranızı girin</Text>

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
            returnKeyType="done"
            onSubmitEditing={handleLogin}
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
            <Text style={styles.loginBtnText}>Siparişe Başla</Text>
          )}
        </Pressable>

        <Pressable onPress={() => router.push("/admin")} style={styles.adminLink}>
          <Feather name="settings" size={13} color={C.textMuted} />
          <Text style={styles.adminLinkText}>Admin Paneli</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 32,
    alignItems: "center",
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 60,
    marginBottom: 16,
  },
  brandName: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginBottom: 4,
  },
  slogan: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    fontStyle: "italic",
    marginBottom: 32,
  },
  divider: {
    width: 40,
    height: 3,
    borderRadius: 2,
    backgroundColor: C.tint,
    marginBottom: 32,
  },
  loginTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    marginBottom: 6,
    textAlign: "center",
  },
  loginSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    marginBottom: 20,
    textAlign: "center",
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
    marginBottom: 14,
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
    gap: 5,
    marginTop: 32,
  },
  adminLinkText: {
    fontSize: 12,
    color: C.textMuted,
    fontFamily: "Inter_400Regular",
  },
});
