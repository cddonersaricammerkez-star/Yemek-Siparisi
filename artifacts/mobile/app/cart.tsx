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
  Modal,
  TouchableWithoutFeedback,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useAddresses, AddressKey } from "@/context/AddressContext";

const C = Colors.light;

type PaymentMethod = "cash" | "card";
type AddressMode = "home" | "work" | "custom" | null;

export default function CartScreen() {
  const insets = useSafeAreaInsets();
  const { items, restaurantName, totalPrice, updateQuantity, clearCart, restaurantId } = useCart();
  const { phoneNumber } = useAuth();
  const { addresses, setAddress } = useAddresses();

  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [placing, setPlacing] = useState(false);

  const [selectedMode, setSelectedMode] = useState<AddressMode>(null);
  const [customAddress, setCustomAddress] = useState("");

  const [editingKey, setEditingKey] = useState<AddressKey | null>(null);
  const [editingValue, setEditingValue] = useState("");

  const activeAddress =
    selectedMode === "home"
      ? addresses.home
      : selectedMode === "work"
      ? addresses.work
      : selectedMode === "custom"
      ? customAddress
      : "";

  const openEdit = (key: AddressKey) => {
    setEditingKey(key);
    setEditingValue(addresses[key]);
  };

  const saveEdit = async () => {
    if (!editingKey) return;
    await setAddress(editingKey, editingValue);
    if (selectedMode === (editingKey === "home" ? "home" : "work")) {
    }
    setEditingKey(null);
    setEditingValue("");
  };

  const handleSelectAddress = (mode: AddressMode) => {
    if (mode === "home" && !addresses.home) {
      openEdit("home");
      return;
    }
    if (mode === "work" && !addresses.work) {
      openEdit("work");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedMode(mode);
    if (mode !== "custom") setCustomAddress("");
  };

  const handleOrder = async () => {
    if (items.length === 0) {
      Alert.alert("Sepet Boş", "Lütfen sepete ürün ekleyin.");
      return;
    }
    if (!phoneNumber) {
      Alert.alert("Hata", "Giriş yapmanız gerekiyor.");
      return;
    }
    if (!activeAddress || activeAddress.trim().length < 5) {
      Alert.alert("Adres Seçin", "Lütfen teslimat adresinizi seçin veya girin.");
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
          deliveryAddress: activeAddress.trim(),
          note: note.trim() || null,
          paymentMethod,
          totalPrice,
        }),
      });

      if (!response.ok) throw new Error("Sipariş oluşturulamadı");

      const order = await response.json();
      clearCart();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: "/order-confirm", params: { orderId: order.id } });
    } catch {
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

          {/* === ADDRESS SELECTION === */}
          <View style={styles.addressBlock}>
            <View style={styles.addressBlockHeader}>
              <Feather name="map-pin" size={15} color={C.tint} />
              <Text style={styles.addressBlockTitle}>Teslimat Adresi</Text>
              <View style={styles.requiredBadge}>
                <Text style={styles.requiredBadgeText}>Zorunlu</Text>
              </View>
            </View>

            {/* Ev & İş cards */}
            <View style={styles.addressCards}>
              {/* EV */}
              <Pressable
                style={[
                  styles.addressCard,
                  selectedMode === "home" && styles.addressCardActive,
                ]}
                onPress={() => handleSelectAddress("home")}
              >
                <View style={styles.addressCardTop}>
                  <View style={[styles.addressIconWrap, selectedMode === "home" && styles.addressIconWrapActive]}>
                    <Feather name="home" size={16} color={selectedMode === "home" ? "#fff" : C.tint} />
                  </View>
                  <Text style={[styles.addressCardLabel, selectedMode === "home" && styles.addressCardLabelActive]}>
                    Ev
                  </Text>
                  {addresses.home ? (
                    <Pressable
                      style={styles.editAddrBtn}
                      onPress={() => openEdit("home")}
                      hitSlop={8}
                    >
                      <Feather name="edit-2" size={12} color={selectedMode === "home" ? "#fff" : C.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                {addresses.home ? (
                  <Text style={[styles.addressCardValue, selectedMode === "home" && styles.addressCardValueActive]} numberOfLines={2}>
                    {addresses.home}
                  </Text>
                ) : (
                  <Text style={styles.addressCardEmpty}>Eklemek için dokun</Text>
                )}
              </Pressable>

              {/* İŞ */}
              <Pressable
                style={[
                  styles.addressCard,
                  selectedMode === "work" && styles.addressCardActive,
                ]}
                onPress={() => handleSelectAddress("work")}
              >
                <View style={styles.addressCardTop}>
                  <View style={[styles.addressIconWrap, selectedMode === "work" && styles.addressIconWrapActive]}>
                    <Feather name="briefcase" size={16} color={selectedMode === "work" ? "#fff" : C.tint} />
                  </View>
                  <Text style={[styles.addressCardLabel, selectedMode === "work" && styles.addressCardLabelActive]}>
                    İş
                  </Text>
                  {addresses.work ? (
                    <Pressable
                      style={styles.editAddrBtn}
                      onPress={() => openEdit("work")}
                      hitSlop={8}
                    >
                      <Feather name="edit-2" size={12} color={selectedMode === "work" ? "#fff" : C.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                {addresses.work ? (
                  <Text style={[styles.addressCardValue, selectedMode === "work" && styles.addressCardValueActive]} numberOfLines={2}>
                    {addresses.work}
                  </Text>
                ) : (
                  <Text style={styles.addressCardEmpty}>Eklemek için dokun</Text>
                )}
              </Pressable>
            </View>

            {/* Custom address toggle */}
            <Pressable
              style={[styles.customAddrToggle, selectedMode === "custom" && styles.customAddrToggleActive]}
              onPress={() => handleSelectAddress("custom")}
            >
              <Feather name="plus-circle" size={14} color={selectedMode === "custom" ? C.tint : C.textSecondary} />
              <Text style={[styles.customAddrToggleText, selectedMode === "custom" && styles.customAddrToggleTextActive]}>
                Farklı bir adres gir
              </Text>
            </Pressable>

            {selectedMode === "custom" && (
              <View style={[styles.noteWrap, styles.noteWrapFilled]}>
                <TextInput
                  style={[styles.noteInput, { height: 72 }]}
                  placeholder="Mahalle, sokak, bina no, kat, daire..."
                  placeholderTextColor={C.textMuted}
                  multiline
                  numberOfLines={3}
                  value={customAddress}
                  onChangeText={setCustomAddress}
                  textAlignVertical="top"
                  autoFocus
                />
              </View>
            )}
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
                style={[styles.paymentBtn, paymentMethod === "cash" && styles.paymentBtnActive]}
                onPress={() => setPaymentMethod("cash")}
              >
                <Feather name="dollar-sign" size={18} color={paymentMethod === "cash" ? "#fff" : C.textSecondary} />
                <Text style={[styles.paymentBtnText, paymentMethod === "cash" && styles.paymentBtnTextActive]}>
                  Kapıda Nakit
                </Text>
              </Pressable>
              <Pressable
                style={[styles.paymentBtn, paymentMethod === "card" && styles.paymentBtnActive]}
                onPress={() => setPaymentMethod("card")}
              >
                <Feather name="credit-card" size={18} color={paymentMethod === "card" ? "#fff" : C.textSecondary} />
                <Text style={[styles.paymentBtnText, paymentMethod === "card" && styles.paymentBtnTextActive]}>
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
            style={({ pressed }) => [styles.orderBtn, { opacity: pressed || placing ? 0.85 : 1 }]}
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

      {/* Address Edit Modal */}
      <Modal
        visible={editingKey !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingKey(null)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setEditingKey(null)}>
            <View style={StyleSheet.absoluteFillObject} />
          </TouchableWithoutFeedback>
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>
              {editingKey === "home" ? "🏠 Ev Adresi" : "💼 İş Adresi"}
            </Text>
            <Text style={styles.modalSubtitle}>
              Bu adres kaydedilecek ve bir sonraki siparişte tekrar kullanılabilecek.
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Mahalle, sokak, bina no, kat, daire..."
              placeholderTextColor={C.textMuted}
              multiline
              numberOfLines={4}
              value={editingValue}
              onChangeText={setEditingValue}
              textAlignVertical="top"
              autoFocus
            />
            <View style={styles.modalActions}>
              <Pressable style={styles.modalCancelBtn} onPress={() => setEditingKey(null)}>
                <Text style={styles.modalCancelText}>İptal</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, !editingValue.trim() && styles.modalSaveBtnDisabled]}
                onPress={async () => {
                  if (!editingValue.trim()) return;
                  const key = editingKey;
                  await saveEdit();
                  if (key === "home") setSelectedMode("home");
                  else setSelectedMode("work");
                }}
                disabled={!editingValue.trim()}
              >
                <Text style={styles.modalSaveText}>Kaydet</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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

  // --- Address block ---
  addressBlock: {
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    gap: 12,
    borderWidth: 1.5,
    borderColor: `${C.tint}30`,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  addressBlockHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addressBlockTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  requiredBadge: {
    backgroundColor: `${C.tint}15`,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: "auto",
  },
  requiredBadgeText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.tint },
  addressCards: { flexDirection: "row", gap: 10 },
  addressCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.backgroundSecondary,
    padding: 12,
    gap: 6,
  },
  addressCardActive: {
    borderColor: C.tint,
    backgroundColor: `${C.tint}08`,
  },
  addressCardTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  addressIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: `${C.tint}15`,
    alignItems: "center",
    justifyContent: "center",
  },
  addressIconWrapActive: { backgroundColor: C.tint },
  addressCardLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, flex: 1 },
  addressCardLabelActive: { color: C.tint },
  editAddrBtn: { padding: 2 },
  addressCardValue: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 17,
  },
  addressCardValueActive: { color: C.text },
  addressCardEmpty: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    fontStyle: "italic",
  },
  customAddrToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  customAddrToggleActive: {},
  customAddrToggleText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  customAddrToggleTextActive: { color: C.tint },

  // --- Cart items ---
  itemsLabel: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.textSecondary,
    marginTop: 4,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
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

  // --- Note & payment ---
  section: { gap: 8, marginTop: 4 },
  sectionLabel: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text },
  noteWrap: {
    backgroundColor: C.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
  },
  noteWrapFilled: { borderColor: C.tint, borderWidth: 1.5 },
  noteInput: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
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
  paymentBtnActive: { backgroundColor: C.tint, borderColor: C.tint },
  paymentBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  paymentBtnTextActive: { color: "#fff" },
  phoneSummary: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  phoneSummaryText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textMuted },

  // --- Footer ---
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
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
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

  // --- Address Edit Modal ---
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: C.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: C.border,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 8,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 19,
  },
  modalInput: {
    backgroundColor: C.backgroundSecondary,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.tint,
    padding: 14,
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    color: C.text,
    minHeight: 100,
  },
  modalActions: { flexDirection: "row", gap: 10 },
  modalCancelBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalCancelText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: C.textSecondary },
  modalSaveBtn: {
    flex: 2,
    borderRadius: 14,
    backgroundColor: C.tint,
    paddingVertical: 14,
    alignItems: "center",
  },
  modalSaveBtnDisabled: { opacity: 0.4 },
  modalSaveText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: "#fff" },
});
