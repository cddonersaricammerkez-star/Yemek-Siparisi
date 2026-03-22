import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";

const C = Colors.light;
const CD_DONER_ID = 3;

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected";

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; icon: string }> = {
  pending: { label: "Bekliyor", color: C.warning, icon: "clock" },
  preparing: { label: "Hazırlanıyor", color: "#F59E0B", icon: "settings" },
  "on-the-way": { label: "Yolda", color: "#3B82F6", icon: "truck" },
  delivered: { label: "Teslim Edildi", color: C.success, icon: "check-circle" },
  rejected: { label: "Reddedildi", color: C.error, icon: "x-circle" },
};

const NEXT_ACTIONS: Record<OrderStatus, { status: OrderStatus; label: string; color: string }[]> = {
  pending: [
    { status: "preparing", label: "Hazırlamaya Başla", color: "#F59E0B" },
    { status: "rejected", label: "Reddet", color: C.error },
  ],
  preparing: [
    { status: "on-the-way", label: "Yola Çıktı", color: "#3B82F6" },
  ],
  "on-the-way": [
    { status: "delivered", label: "Teslim Edildi", color: C.success },
  ],
  delivered: [],
  rejected: [],
};

type OrderItem = { menuItemId: number; quantity: number; name: string; price: number };
type AdminOrder = {
  id: number;
  phoneNumber: string;
  deliveryAddress: string;
  restaurantName: string;
  items: OrderItem[];
  note: string | null;
  paymentMethod: string;
  totalPrice: number;
  status: OrderStatus;
  createdAt: string;
};

type MenuItem = {
  id: number;
  restaurantId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  category: string;
  available: boolean;
};

type Tab = "orders" | "menu";

const API = () => `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`;

export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("orders");

  // ─── Orders state ───────────────────────────────────
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersRefreshing, setOrdersRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");

  // ─── Menu state ─────────────────────────────────────
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuRefreshing, setMenuRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: "", category: "", available: true });
  const [savingMenu, setSavingMenu] = useState(false);

  // ─── Fetch orders ─────────────────────────────────────
  const fetchOrders = useCallback(async (isRefresh = false) => {
    if (isRefresh) setOrdersRefreshing(true);
    try {
      const res = await fetch(`${API()}/orders/admin`);
      const data = await res.json();
      setOrders(data);
    } catch {}
    finally {
      setOrdersLoading(false);
      setOrdersRefreshing(false);
    }
  }, []);

  const fetchMenu = useCallback(async (isRefresh = false) => {
    if (isRefresh) setMenuRefreshing(true);
    try {
      const res = await fetch(`${API()}/menu-items?restaurantId=${CD_DONER_ID}`);
      const data = await res.json();
      setMenuItems(data);
    } catch {}
    finally {
      setMenuLoading(false);
      setMenuRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
  useEffect(() => { if (tab === "menu") fetchMenu(); }, [tab, fetchMenu]);

  // ─── Order status update ─────────────────────────────
  const updateStatus = async (orderId: number, status: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await fetch(`${API()}/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await fetchOrders();
    } catch {
      Alert.alert("Hata", "Durum güncellenemedi.");
    } finally {
      setUpdatingId(null);
    }
  };

  // ─── Menu CRUD ───────────────────────────────────────
  const openAdd = () => {
    setEditItem(null);
    setForm({ name: "", description: "", price: "", category: "", available: true });
    setModalVisible(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditItem(item);
    setForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category: item.category,
      available: item.available,
    });
    setModalVisible(true);
  };

  const saveMenuItem = async () => {
    const price = parseFloat(form.price);
    if (!form.name.trim() || !form.category.trim() || isNaN(price) || price <= 0) {
      Alert.alert("Hata", "Lütfen tüm zorunlu alanları doldurun.");
      return;
    }
    setSavingMenu(true);
    try {
      const body = {
        restaurantId: CD_DONER_ID,
        name: form.name.trim(),
        description: form.description.trim(),
        price,
        category: form.category.trim(),
        available: form.available,
        imageUrl: null,
      };
      if (editItem) {
        await fetch(`${API()}/menu-items/${editItem.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await fetch(`${API()}/menu-items`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setModalVisible(false);
      await fetchMenu();
    } catch {
      Alert.alert("Hata", "Kaydedilemedi.");
    } finally {
      setSavingMenu(false);
    }
  };

  const deleteMenuItem = (item: MenuItem) => {
    Alert.alert(
      "Ürünü Sil",
      `"${item.name}" silinecek. Emin misiniz?`,
      [
        { text: "İptal", style: "cancel" },
        {
          text: "Sil",
          style: "destructive",
          onPress: async () => {
            await fetch(`${API()}/menu-items/${item.id}`, { method: "DELETE" });
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await fetchMenu();
          },
        },
      ]
    );
  };

  const toggleAvailable = async (item: MenuItem) => {
    await fetch(`${API()}/menu-items/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, available: !item.available }),
    });
    await fetchMenu();
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  const paymentLabel = (m: string) => (m === "cash" ? "Nakit" : "Kart");

  const filteredOrders =
    statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter);

  // Count active orders
  const activeCount = orders.filter(
    (o) => o.status === "pending" || o.status === "preparing" || o.status === "on-the-way"
  ).length;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0) },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Admin Paneli</Text>
          {activeCount > 0 && (
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>{activeCount} aktif</Text>
            </View>
          )}
        </View>
        <View style={{ width: 44 }} />
      </View>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tabBtn, tab === "orders" && styles.tabBtnActive]}
          onPress={() => setTab("orders")}
        >
          <Feather name="list" size={16} color={tab === "orders" ? C.tint : C.textMuted} />
          <Text style={[styles.tabText, tab === "orders" && styles.tabTextActive]}>
            Siparişler
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === "menu" && styles.tabBtnActive]}
          onPress={() => setTab("menu")}
        >
          <Feather name="menu" size={16} color={tab === "menu" ? C.tint : C.textMuted} />
          <Text style={[styles.tabText, tab === "menu" && styles.tabTextActive]}>
            Menü Yönetimi
          </Text>
        </Pressable>
      </View>

      {/* ══════ ORDERS TAB ══════ */}
      {tab === "orders" && (
        <>
          {/* Status filter */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterBar}
          >
            {(["all", "pending", "preparing", "on-the-way", "delivered", "rejected"] as const).map((f) => {
              const cfg = f !== "all" ? STATUS_CONFIG[f] : null;
              const isActive = statusFilter === f;
              return (
                <Pressable
                  key={f}
                  style={[
                    styles.filterChip,
                    isActive && {
                      backgroundColor: cfg ? cfg.color : C.tint,
                      borderColor: cfg ? cfg.color : C.tint,
                    },
                  ]}
                  onPress={() => setStatusFilter(f)}
                >
                  <Text
                    style={[styles.filterChipText, isActive && { color: "#fff" }]}
                  >
                    {f === "all" ? "Tümü" : STATUS_CONFIG[f].label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {ordersLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={C.tint} />
            </View>
          ) : (
            <FlatList
              data={filteredOrders}
              keyExtractor={(o) => String(o.id)}
              refreshControl={
                <RefreshControl
                  refreshing={ordersRefreshing}
                  onRefresh={() => fetchOrders(true)}
                  tintColor={C.tint}
                />
              }
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0) },
              ]}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Feather name="inbox" size={48} color={C.textMuted} />
                  <Text style={styles.emptyText}>Bu filtre için sipariş yok</Text>
                </View>
              }
              renderItem={({ item: order }) => {
                const cfg = STATUS_CONFIG[order.status];
                const actions = NEXT_ACTIONS[order.status];
                const isUpdating = updatingId === order.id;
                return (
                  <View style={styles.orderCard}>
                    {/* Card header */}
                    <View style={styles.cardHeader}>
                      <View>
                        <Text style={styles.cardId}>#{order.id}</Text>
                        <Text style={styles.cardDate}>{formatDate(order.createdAt)}</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: `${cfg.color}18` }]}>
                        <Feather name={cfg.icon as any} size={12} color={cfg.color} />
                        <Text style={[styles.statusText, { color: cfg.color }]}>{cfg.label}</Text>
                      </View>
                    </View>

                    {/* Customer info */}
                    <View style={styles.infoSection}>
                      <View style={styles.infoRow}>
                        <Feather name="phone" size={13} color={C.textMuted} />
                        <Text style={styles.infoText}>{order.phoneNumber}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Feather name="map-pin" size={13} color={C.textMuted} />
                        <Text style={styles.infoText} numberOfLines={2}>{order.deliveryAddress}</Text>
                      </View>
                      <View style={styles.infoRow}>
                        <Feather name="credit-card" size={13} color={C.textMuted} />
                        <Text style={styles.infoText}>{paymentLabel(order.paymentMethod)}</Text>
                      </View>
                    </View>

                    {/* Items */}
                    <View style={styles.itemsSection}>
                      {order.items.map((item, idx) => (
                        <View key={idx} style={styles.itemRow}>
                          <Text style={styles.itemName}>{item.quantity}x {item.name}</Text>
                          <Text style={styles.itemPrice}>{(item.price * item.quantity).toFixed(2)}₺</Text>
                        </View>
                      ))}
                    </View>

                    {order.note && (
                      <View style={styles.noteRow}>
                        <Feather name="message-square" size={13} color={C.textMuted} />
                        <Text style={styles.noteText}>{order.note}</Text>
                      </View>
                    )}

                    <View style={styles.totalRow}>
                      <Text style={styles.totalLabel}>Toplam</Text>
                      <Text style={styles.totalValue}>{order.totalPrice.toFixed(2)}₺</Text>
                    </View>

                    {/* Action buttons */}
                    {actions.length > 0 && (
                      <View style={styles.actionButtons}>
                        {isUpdating ? (
                          <ActivityIndicator color={C.tint} />
                        ) : (
                          actions.map((action) => (
                            <Pressable
                              key={action.status}
                              style={[
                                styles.actionBtn,
                                { backgroundColor: action.color },
                              ]}
                              onPress={() => updateStatus(order.id, action.status)}
                            >
                              <Text style={styles.actionBtnText}>{action.label}</Text>
                            </Pressable>
                          ))
                        )}
                      </View>
                    )}
                  </View>
                );
              }}
            />
          )}
        </>
      )}

      {/* ══════ MENU TAB ══════ */}
      {tab === "menu" && (
        <>
          <Pressable style={styles.addMenuBtn} onPress={openAdd}>
            <Feather name="plus" size={18} color="#fff" />
            <Text style={styles.addMenuBtnText}>Yeni Ürün Ekle</Text>
          </Pressable>

          {menuLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={C.tint} />
            </View>
          ) : (
            <FlatList
              data={menuItems}
              keyExtractor={(m) => String(m.id)}
              refreshControl={
                <RefreshControl
                  refreshing={menuRefreshing}
                  onRefresh={() => fetchMenu(true)}
                  tintColor={C.tint}
                />
              }
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0) },
              ]}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Feather name="package" size={48} color={C.textMuted} />
                  <Text style={styles.emptyText}>Henüz menü ürünü yok</Text>
                </View>
              }
              renderItem={({ item }) => (
                <View style={[styles.menuCard, !item.available && styles.menuCardUnavailable]}>
                  <View style={styles.menuCardLeft}>
                    <Text style={styles.menuItemCategory}>{item.category}</Text>
                    <Text style={styles.menuItemName}>{item.name}</Text>
                    <Text style={styles.menuItemDesc} numberOfLines={1}>{item.description}</Text>
                    <Text style={styles.menuItemPrice}>{item.price.toFixed(2)}₺</Text>
                  </View>
                  <View style={styles.menuCardActions}>
                    <Pressable
                      style={[
                        styles.menuActionBtn,
                        { backgroundColor: item.available ? `${C.success}18` : `${C.error}18` },
                      ]}
                      onPress={() => toggleAvailable(item)}
                    >
                      <Feather
                        name={item.available ? "eye" : "eye-off"}
                        size={14}
                        color={item.available ? C.success : C.error}
                      />
                    </Pressable>
                    <Pressable
                      style={[styles.menuActionBtn, { backgroundColor: `${C.tint}18` }]}
                      onPress={() => openEdit(item)}
                    >
                      <Feather name="edit-2" size={14} color={C.tint} />
                    </Pressable>
                    <Pressable
                      style={[styles.menuActionBtn, { backgroundColor: `${C.error}18` }]}
                      onPress={() => deleteMenuItem(item)}
                    >
                      <Feather name="trash-2" size={14} color={C.error} />
                    </Pressable>
                  </View>
                </View>
              )}
            />
          )}
        </>
      )}

      {/* ══════ MENU MODAL ══════ */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView
          style={styles.modal}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={[styles.modalHeader, { paddingTop: insets.top + 16 }]}>
            <Text style={styles.modalTitle}>
              {editItem ? "Ürünü Düzenle" : "Yeni Ürün Ekle"}
            </Text>
            <Pressable onPress={() => setModalVisible(false)} style={styles.iconBtn}>
              <Feather name="x" size={22} color={C.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.fieldLabel}>Ürün Adı *</Text>
            <TextInput
              style={styles.textField}
              value={form.name}
              onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
              placeholder="Örn: Tavuk Döner"
              placeholderTextColor={C.textMuted}
            />

            <Text style={styles.fieldLabel}>Açıklama</Text>
            <TextInput
              style={[styles.textField, { minHeight: 72 }]}
              value={form.description}
              onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
              placeholder="Ürün açıklaması"
              placeholderTextColor={C.textMuted}
              multiline
              textAlignVertical="top"
            />

            <Text style={styles.fieldLabel}>Fiyat (₺) *</Text>
            <TextInput
              style={styles.textField}
              value={form.price}
              onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
              placeholder="0.00"
              placeholderTextColor={C.textMuted}
              keyboardType="decimal-pad"
            />

            <Text style={styles.fieldLabel}>Kategori *</Text>
            <TextInput
              style={styles.textField}
              value={form.category}
              onChangeText={(v) => setForm((f) => ({ ...f, category: v }))}
              placeholder="Örn: Dürümler, İçecekler..."
              placeholderTextColor={C.textMuted}
            />

            <Pressable
              style={styles.availableRow}
              onPress={() => setForm((f) => ({ ...f, available: !f.available }))}
            >
              <View style={[styles.checkbox, form.available && styles.checkboxActive]}>
                {form.available && <Feather name="check" size={14} color="#fff" />}
              </View>
              <Text style={styles.availableLabel}>Ürün satışta (aktif)</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.saveBtn, { opacity: pressed || savingMenu ? 0.85 : 1 }]}
              onPress={saveMenuItem}
              disabled={savingMenu}
            >
              {savingMenu ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>{editItem ? "Güncelle" : "Ekle"}</Text>
              )}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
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
  headerCenter: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: C.text },
  activeBadge: {
    backgroundColor: C.tint,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  activeBadgeText: { color: "#fff", fontSize: 11, fontFamily: "Inter_700Bold" },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: C.background,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabBtnActive: { borderBottomColor: C.tint },
  tabText: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.textMuted },
  tabTextActive: { color: C.tint, fontFamily: "Inter_600SemiBold" },
  filterBar: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.background,
  },
  filterChipText: { fontSize: 12, fontFamily: "Inter_500Medium", color: C.textSecondary },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  listContent: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  emptyWrap: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textMuted },
  // Order card
  orderCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  cardId: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  cardDate: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginTop: 2 },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  infoSection: { gap: 5 },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  infoText: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1 },
  itemsSection: {
    backgroundColor: C.backgroundTertiary,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  itemRow: { flexDirection: "row", justifyContent: "space-between" },
  itemName: { fontSize: 13, fontFamily: "Inter_400Regular", color: C.textSecondary },
  itemPrice: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text },
  noteRow: {
    flexDirection: "row",
    gap: 6,
    backgroundColor: `${C.warning}12`,
    borderRadius: 8,
    padding: 8,
  },
  noteText: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, flex: 1 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalLabel: { fontSize: 13, fontFamily: "Inter_500Medium", color: C.textSecondary },
  totalValue: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.tint },
  actionButtons: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  actionBtnText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  // Menu tab
  addMenuBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: C.tint,
    margin: 12,
    borderRadius: 12,
    paddingVertical: 12,
  },
  addMenuBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  menuCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 1,
  },
  menuCardUnavailable: { opacity: 0.55 },
  menuCardLeft: { flex: 1, marginRight: 10 },
  menuItemCategory: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: C.textMuted, textTransform: "uppercase", marginBottom: 2 },
  menuItemName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 2 },
  menuItemDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 4 },
  menuItemPrice: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.tint },
  menuCardActions: { flexDirection: "row", gap: 6 },
  menuActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  // Modal
  modal: { flex: 1, backgroundColor: C.background },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  modalScroll: { flex: 1 },
  modalContent: { padding: 20, gap: 4, paddingBottom: 40 },
  fieldLabel: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 6, marginTop: 12 },
  textField: {
    backgroundColor: C.backgroundTertiary,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.text,
  },
  availableRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxActive: { backgroundColor: C.tint, borderColor: C.tint },
  availableLabel: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.text },
  saveBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
