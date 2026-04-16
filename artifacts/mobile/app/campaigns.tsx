import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";

const C = Colors.light;
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
const RESTAURANT_ID = 3;

function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `${API_BASE}/api/storage${path}`;
}

function fmtPrice(n: number) {
  return `${n.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₺`;
}

interface CampaignItem {
  id: number | null;
  name: string;
  price: number;
  discountPrice?: number | null;
  category: string;
  imageUrl?: string | null;
  campaignLabel?: string | null;
}

interface Campaign {
  id: number;
  title: string;
  isActive: boolean;
  items: CampaignItem[];
}

export default function CampaignsScreen() {
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems, restaurantId, totalItems, updateQuantity } = useCart();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCampaigns = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/campaigns/active`);
      if (!res.ok) throw new Error("fetch error");
      const data = await res.json();
      const campaigns: Campaign[] = (Array.isArray(data) ? data : []).map((c: any) => ({
        ...c,
        items: (c.items ?? []).filter((it: any) => it.name && it.price != null),
      }));
      setCampaigns(campaigns);
    } catch {
      setCampaigns([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);

  const onRefresh = () => { setRefreshing(true); loadCampaigns(); };

  const getQty = (menuItemId: number | null) => {
    if (menuItemId === null) return 0;
    return cartItems.find(i => i.menuItemId === menuItemId)?.quantity ?? 0;
  };

  const handleAdd = (item: CampaignItem, restaurantName: string) => {
    if (item.id === null) return;
    const effectivePrice = item.discountPrice ?? item.price;

    if (restaurantId !== null && restaurantId !== RESTAURANT_ID) {
      Alert.alert(
        "Sepeti Temizle",
        "Farklı bir sepet var. Devam etmek için sepet temizlenir.",
        [
          { text: "İptal", style: "cancel" },
          {
            text: "Temizle ve Ekle",
            style: "destructive",
            onPress: () => {
              addItem(RESTAURANT_ID, restaurantName, { menuItemId: item.id!, name: item.name, price: effectivePrice });
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            },
          },
        ]
      );
      return;
    }
    addItem(RESTAURANT_ID, restaurantName, { menuItemId: item.id!, name: item.name, price: effectivePrice });
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDec = (menuItemId: number | null) => {
    if (menuItemId === null) return;
    const current = getQty(menuItemId);
    if (current <= 0) return;
    updateQuantity(menuItemId, current - 1);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Feather name="arrow-left" size={22} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Kampanyalar</Text>
        <Pressable onPress={() => router.push("/cart")} style={styles.cartBtn} hitSlop={10}>
          <Feather name="shopping-cart" size={20} color="#fff" />
          {totalItems > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{totalItems}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.tint} />
          <Text style={styles.loadingText}>Kampanyalar yükleniyor...</Text>
        </View>
      ) : campaigns.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyWrap}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
        >
          <Text style={styles.emptyIcon}>🎁</Text>
          <Text style={styles.emptyTitle}>Aktif kampanya yok</Text>
          <Text style={styles.emptyDesc}>Şu anda aktif bir kampanya bulunmuyor. Yakında yeni fırsatlar için tekrar bakın!</Text>
        </ScrollView>
      ) : (
        <FlatList
          data={campaigns}
          keyExtractor={c => String(c.id)}
          contentContainerStyle={{ paddingBottom: insets.bottom + (totalItems > 0 ? 100 : 24) }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.tint} />}
          renderItem={({ item: campaign }) => (
            <View style={styles.campaignBlock}>
              {/* Campaign header */}
              <View style={styles.campaignHeader}>
                <View style={styles.campaignIconWrap}>
                  <Text style={styles.campaignIcon}>🎉</Text>
                </View>
                <View style={styles.campaignTitleCol}>
                  <Text style={styles.campaignTitle}>{campaign.title}</Text>
                  <Text style={styles.campaignSub}>{campaign.items.length} ürün</Text>
                </View>
              </View>

              {/* Items */}
              {campaign.items.map(item => {
                const qty = getQty(item.id);
                const img = imageUrl(item.imageUrl);
                const effectivePrice = item.discountPrice ?? item.price;
                const hasDiscount = item.discountPrice != null && item.discountPrice < item.price;
                return (
                  <View key={`${campaign.id}-${item.id ?? item.name}`} style={styles.itemCard}>
                    <View style={styles.itemThumb}>
                      {img ? (
                        <Image source={{ uri: img }} style={styles.itemImg} />
                      ) : (
                        <Text style={styles.itemEmoji}>🍽️</Text>
                      )}
                      {item.campaignLabel ? (
                        <View style={styles.labelBadge}>
                          <Text style={styles.labelText}>{item.campaignLabel}</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
                      <Text style={styles.itemCategory}>{item.category}</Text>
                      <View style={styles.priceRow}>
                        <Text style={styles.itemPrice}>{fmtPrice(effectivePrice)}</Text>
                        {hasDiscount && (
                          <Text style={styles.itemOriginal}>{fmtPrice(item.price)}</Text>
                        )}
                      </View>
                    </View>

                    <View style={styles.itemActions}>
                      {item.id === null ? (
                        <View style={styles.noCartNote}>
                          <Text style={styles.noCartText}>Menüde{'\n'}değil</Text>
                        </View>
                      ) : qty === 0 ? (
                        <Pressable
                          style={({ pressed }) => [styles.addBtn, { opacity: pressed ? 0.8 : 1 }]}
                          onPress={() => handleAdd(item, campaign.title)}
                        >
                          <Feather name="plus" size={20} color="#fff" />
                        </Pressable>
                      ) : (
                        <View style={styles.qtyRow}>
                          <Pressable style={styles.qtyBtn} onPress={() => handleDec(item.id)}>
                            <Feather name="minus" size={14} color={C.text} />
                          </Pressable>
                          <Text style={styles.qtyText}>{qty}</Text>
                          <Pressable
                            style={styles.qtyBtnPlus}
                            onPress={() => handleAdd(item, campaign.title)}
                          >
                            <Feather name="plus" size={14} color="#fff" />
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        />
      )}

      {/* Cart Bar */}
      {totalItems > 0 && (
        <Pressable
          style={[styles.cartBar, { paddingBottom: insets.bottom + 14 }]}
          onPress={() => router.push("/cart")}
        >
          <View style={styles.cartBarLeft}>
            <View style={styles.cartBarBadge}>
              <Text style={styles.cartBarBadgeText}>{totalItems}</Text>
            </View>
            <Text style={styles.cartBarLabel}>Sepeti Görüntüle</Text>
          </View>
          <View style={styles.cartBarBtn}>
            <Text style={styles.cartBarBtnText}>Sepete Git</Text>
            <Feather name="arrow-right" size={16} color="#fff" />
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.backgroundSecondary },

  header: {
    backgroundColor: C.tint,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff" },
  cartBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  cartBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#1A1A1A",
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadgeText: { color: "#fff", fontSize: 9, fontFamily: "Inter_700Bold" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  loadingText: { fontSize: 14, fontFamily: "Inter_500Medium", color: C.textSecondary },

  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 40, paddingTop: 60 },
  emptyIcon: { fontSize: 56, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 8 },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center", lineHeight: 20 },

  campaignBlock: { marginHorizontal: 12, marginTop: 16, backgroundColor: C.card, borderRadius: 20, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 },
  campaignHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: `${C.tint}12`,
    borderBottomWidth: 1,
    borderBottomColor: `${C.tint}22`,
  },
  campaignIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" },
  campaignIcon: { fontSize: 18 },
  campaignTitleCol: { flex: 1 },
  campaignTitle: { fontSize: 16, fontFamily: "Inter_700Bold", color: C.text },
  campaignSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 1 },

  itemCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  itemThumb: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: `${C.tint}12`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
  },
  itemImg: { width: 68, height: 68, borderRadius: 14 },
  itemEmoji: { fontSize: 24 },
  labelBadge: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.tint,
    paddingVertical: 2,
    alignItems: "center",
  },
  labelText: { fontSize: 9, fontFamily: "Inter_700Bold", color: "#fff" },

  itemInfo: { flex: 1 },
  itemName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 2 },
  itemCategory: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted, marginBottom: 4 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemPrice: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.tint },
  itemOriginal: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textMuted, textDecorationLine: "line-through" },

  itemActions: { alignItems: "center", flexShrink: 0 },
  noCartNote: { alignItems: "center" },
  noCartText: { fontSize: 10, fontFamily: "Inter_400Regular", color: C.textMuted, textAlign: "center" },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 3,
  },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: C.backgroundTertiary, borderRadius: 20, paddingHorizontal: 4, paddingVertical: 4 },
  qtyBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  qtyBtnPlus: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" },
  qtyText: { fontSize: 14, fontFamily: "Inter_700Bold", color: C.text, minWidth: 20, textAlign: "center" },

  cartBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#1A1A1A",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
  },
  cartBarLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  cartBarBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.tint, alignItems: "center", justifyContent: "center" },
  cartBarBadgeText: { color: "#fff", fontSize: 13, fontFamily: "Inter_700Bold" },
  cartBarLabel: { fontSize: 14, fontFamily: "Inter_500Medium", color: "#fff" },
  cartBarBtn: { backgroundColor: C.tint, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 6 },
  cartBarBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
});
