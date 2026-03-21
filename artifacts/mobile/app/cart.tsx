import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

const C = Colors.light;

type PaymentMethod = "cash" | "card";

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, restaurantName, totalPrice, totalItems, updateQuantity, removeItem, clearCart, restaurantId } = useCart();
  const { phoneNumber } = useAuth();

  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [placing, setPlacing] = useState(false);

  const handleOrder = async () => {
    if (items.length === 0) {
      Alert.alert("Sepet Boş", "Lütfen sepete ürün ekleyin.");
      return;
    }
    if (!phoneNumber) {
      Alert.alert("Hata", "Giriş yapmanız gerekiyor.");
      return;
    }
    if (address.trim().length < 5) {
      Alert.alert("Adres Gerekli", "Lütfen teslimat adresinizi girin.");
      return;
    }

    setPlacing(true);
    try {
      const response = await fetch(`https://${process.env.EXPO_PUBLIC_DOMAIN}/api/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber,
          restaurantId,
          items: items.map((i) => ({
            menuItemId: i.menuItemId,
            quantity: i.quantity,
            name: i.name,
            price: i.price,
          })),
          deliveryAddress: address.trim(),
          note: note.trim() || null,
          paymentMethod,
          totalPrice,
        }),
      });

      if (!response.ok) {
        throw new Error("Sipariş oluşturulamadı");
      }

      const order = await response.json();
      clearCart();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: "/order-confirm", params: { orderId: order.id } });
    } catch (err) {
      Alert.alert("Hata", "Sipariş oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.");
    } finally {
      setPlacing(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Sepetim</Text>
        <View style={{ width: 44 }} />
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Feather name="shopping-cart" size={56} color={C.textMuted} />
          <Text style={styles.emptyTitle}>Sepetiniz boş</Text>
          <Text style={styles.emptySubtitle}>Menüden ürün ekleyin</Text>
          <Pressable
            style={({ pressed }) => [styles.browseBtn, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => router.back()}
          >
            <Text style={styles.browseBtnText}>Menüye Dön</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 160 + (Platform.OS === "web" ? 34 : 0) },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Restaurant Name */}
          <View style={styles.restaurantTag}>
            <Feather name="coffee" size={14} color={C.tint} />
            <Text style={styles.restaurantTagText}>{restaurantName}</Text>
          </View>

          {/* Delivery Address — shown at top so it's always visible */}
          <View style={[styles.section, styles.addressSection]}>
            <View style={styles.addressLabelRow}>
              <Feather name="map-pin" size={15} color={C.tint} />
              <Text style={styles.sectionLabel}>Teslimat Adresi</Text>
              <Text style={styles.requiredBadge}>Zorunlu</Text>
            </View>
            <View style={[styles.noteWrap, address.trim().length > 0 && styles.noteWrapFilled]}>
              <TextInput
                style={[styles.noteInput, { height: 72 }]}
                placeholder="Mahalle, sokak, bina no, kat, daire..."
                placeholderTextColor={C.textMuted}
                multiline
                numberOfLines={3}
                value={address}
                onChangeText={setAddress}
                textAlignVertical="top"
              />
            </View>
          </View>

          {/* Cart Items */}
          <Text style={styles.itemsLabel}>Sepetteki Ürünler</Text>
          {items.map((item) => (
            <View key={item.menuItemId} style={styles.cartItem}>
              <View style={styles.cartItemInfo}>
                <Text style={styles.cartItemName}>{item.name}</Text>
                <Text style={styles.cartItemPrice}>{(item.price * item.quantity).toFixed(2)}₺</Text>
              </View>
              <View style={styles.cartItemActions}>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    updateQuantity(item.menuItemId, item.quantity - 1);
                  }}
                >
                  <Feather
                    name={item.quantity === 1 ? "trash-2" : "minus"}
                    size={14}
                    color={item.quantity === 1 ? C.error : C.tint}
                  />
                </Pressable>
                <Text style={styles.qtyText}>{item.quantity}</Text>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    updateQuantity(item.menuItemId, item.quantity + 1);
                  }}
                >
                  <Feather name="plus" size={14} color={C.tint} />
                </Pressable>
              </View>
            </View>
          ))}

          {/* Note */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Sipariş Notu (İsteğe Bağlı)</Text>
            <View style={styles.noteWrap}>
              <TextInput
                style={[styles.noteInput, { height: 64 }]}
                placeholder="Özel isteklerinizi yazın..."
                placeholderTextColor={C.textMuted}
                multiline
                numberOfLines={3}
                value={note}
                onChangeText={setNote}
                textAlignVertical="top"
              />
            </View>
          </View>

          {/* Payment Method */}
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Ödeme Yöntemi</Text>
            <View style={styles.paymentRow}>
              <Pressable
                style={[
                  styles.paymentBtn,
                  paymentMethod === "cash" && styles.paymentBtnActive,
                ]}
                onPress={() => setPaymentMethod("cash")}
              >
                <Feather
                  name="dollar-sign"
                  size={18}
                  color={paymentMethod === "cash" ? "#fff" : C.textSecondary}
                />
                <Text
                  style={[
                    styles.paymentBtnText,
                    paymentMethod === "cash" && styles.paymentBtnTextActive,
                  ]}
                >
                  Kapıda Nakit
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.paymentBtn,
                  paymentMethod === "card" && styles.paymentBtnActive,
                ]}
                onPress={() => setPaymentMethod("card")}
              >
                <Feather
                  name="credit-card"
                  size={18}
                  color={paymentMethod === "card" ? "#fff" : C.textSecondary}
                />
                <Text
                  style={[
                    styles.paymentBtnText,
                    paymentMethod === "card" && styles.paymentBtnTextActive,
                  ]}
                >
                  Kredi Kartı
                </Text>
              </Pressable>
            </View>
          </View>

          {/* Phone */}
          <View style={styles.phoneSummary}>
            <Feather name="phone" size={14} color={C.textMuted} />
            <Text style={styles.phoneSummaryText}>Telefon: {phoneNumber}</Text>
          </View>
        </ScrollView>
      )}

      {/* Order Footer */}
      {items.length > 0 && (
        <View
          style={[
            styles.footer,
            { paddingBottom: insets.bottom + 16 + (Platform.OS === "web" ? 34 : 0) },
          ]}
        >
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Toplam</Text>
            <Text style={styles.totalPrice}>{totalPrice.toFixed(2)}₺</Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.orderBtn,
              { opacity: pressed || placing ? 0.85 : 1 },
            ]}
            onPress={handleOrder}
            disabled={placing}
          >
            <Text style={styles.orderBtnText}>
              {placing ? "Sipariş Veriliyor..." : "Sipariş Ver"}
            </Text>
            {!placing && <Feather name="check-circle" size={20} color="#fff" />}
          </Pressable>
        </View>
      )}
    </View>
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
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: C.text },
  emptySubtitle: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  browseBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginTop: 8,
  },
  browseBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  restaurantTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: `${C.tint}12`,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  restaurantTagText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.tint },
  cartItem: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 1,
  },
  cartItemInfo: { flex: 1, marginRight: 12 },
  cartItemName: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.text, marginBottom: 4 },
  cartItemPrice: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint },
  cartItemActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.backgroundTertiary,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  qtyBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  qtyText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    minWidth: 20,
    textAlign: "center",
  },
  section: { gap: 8, marginTop: 8 },
  addressSection: {
    backgroundColor: `${C.tint}08`,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1.5,
    borderColor: `${C.tint}30`,
    marginTop: 4,
  },
  addressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  requiredBadge: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
    backgroundColor: `${C.tint}15`,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 20,
    marginLeft: "auto",
  },
  itemsLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginTop: 8,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  sectionLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  noteWrap: {
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
  },
  noteWrapFilled: {
    borderColor: C.tint,
    borderWidth: 1.5,
  },
  noteInput: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    height: 80,
  },
  paymentRow: { flexDirection: "row", gap: 10 },
  paymentBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.card,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: C.border,
  },
  paymentBtnActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  paymentBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  paymentBtnTextActive: { color: "#fff" },
  phoneSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  phoneSummaryText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.background,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: 15, fontFamily: "Inter_500Medium", color: C.textSecondary },
  totalPrice: { fontSize: 22, fontFamily: "Inter_700Bold", color: C.text },
  orderBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  orderBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
