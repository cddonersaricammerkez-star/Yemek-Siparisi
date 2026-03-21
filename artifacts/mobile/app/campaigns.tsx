import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";

const C = Colors.light;
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
const CD_DONER_ID = 3;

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
  items: CampaignItem[];
}

function getImageUrl(url: string | null | undefined) {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${BASE_URL}/api/storage${url}`;
}

function formatCurrency(n: number) {
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 0 }).format(n);
}

function itemKey(item: CampaignItem) {
  if (item.id != null) return item.id;
  const name = item.name ?? "";
  return -(Math.abs(name.split("").reduce((a, c: string) => a + c.charCodeAt(0), 0)) + 1);
}

function CampaignItemCard({ item, qty, onAdd, onDecrease }: { item: CampaignItem; qty: number; onAdd: () => void; onDecrease: () => void }) {
  const img = getImageUrl(item.imageUrl);
  const hasDiscount = item.discountPrice != null && item.discountPrice < item.price;
  const effectivePrice = hasDiscount ? item.discountPrice! : item.price;

  return (
    <View style={styles.card}>
      {img ? (
        <Image source={{ uri: img }} style={styles.cardImg} resizeMode="cover" />
      ) : (
        <View style={[styles.cardImg, styles.cardImgPlaceholder]}>
          <Feather name="image" size={32} color={C.textMuted} />
        </View>
      )}
      <View style={styles.cardBody}>
        {item.campaignLabel ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item.campaignLabel}</Text>
          </View>
        ) : null}
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardCategory}>{item.category}</Text>
        <View style={styles.cardFooter}>
          <View>
            <Text style={styles.cardPrice}>{formatCurrency(effectivePrice)}</Text>
            {hasDiscount && (
              <Text style={styles.cardOrigPrice}>{formatCurrency(item.price)}</Text>
            )}
          </View>
          {qty === 0 ? (
            <Pressable onPress={onAdd} style={styles.addBtn}>
              <Feather name="plus" size={20} color="#fff" />
            </Pressable>
          ) : (
            <View style={styles.qtyRow}>
              <Pressable onPress={onDecrease} style={styles.qtyBtn}>
                <Text style={styles.qtyBtnText}>−</Text>
              </Pressable>
              <Text style={styles.qtyNum}>{qty}</Text>
              <Pressable onPress={onAdd} style={styles.qtyBtn}>
                <Text style={styles.qtyBtnText}>+</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export default function CampaignsScreen() {
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems, updateQuantity } = useCart();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE_URL}/api/campaigns/active`)
      .then(r => r.json())
      .then(d => setCampaigns(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const getQty = (item: CampaignItem) => {
    try {
      return (cartItems ?? []).find(i => i.menuItemId === itemKey(item))?.quantity ?? 0;
    } catch {
      return 0;
    }
  };

  const handleAdd = (item: CampaignItem) => {
    if (!item || !item.price) return;
    const price = item.discountPrice != null && item.discountPrice < item.price
      ? item.discountPrice
      : item.price;
    addItem(CD_DONER_ID, "ÇD Döner", { menuItemId: itemKey(item), name: item.name ?? "", price });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleDecrease = (item: CampaignItem) => {
    const qty = getQty(item);
    if (qty > 0) {
      updateQuantity(itemKey(item), qty - 1);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const hasItems = campaigns.some(c => c.items.length > 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.headerTitle}>Kampanyalar</Text>
          {!loading && campaigns.length > 0 && (
            <Text style={styles.headerSub}>{campaigns.length} kampanya aktif</Text>
          )}
        </View>
        <Pressable onPress={() => router.push("/cart")} style={styles.backBtn}>
          <Feather name="shopping-cart" size={22} color={C.text} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.tint} />
        </View>
      ) : !hasItems ? (
        <View style={styles.center}>
          <View style={styles.emptyIcon}>
            <Feather name="tag" size={36} color={C.tint} />
          </View>
          <Text style={styles.emptyTitle}>Çok Yakında!</Text>
          <Text style={styles.emptyText}>Kampanyalarımız çok yakında{"\n"}bu alanda olacak.</Text>
          <Text style={styles.emptySubText}>Güncel fırsatları kaçırmamak için{"\n"}bizi takip etmeye devam edin.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {campaigns.map((campaign, cIdx) => (
            <View key={campaign.id} style={[styles.campaignSection, cIdx > 0 && styles.campaignSectionTop]}>
              {/* Campaign Header */}
              <View style={styles.campaignHeader}>
                <View style={styles.campaignDot} />
                <Text style={styles.campaignTitle}>{campaign.title}</Text>
                <View style={styles.campaignBadge}>
                  <Text style={styles.campaignBadgeText}>{campaign.items.length} ürün</Text>
                </View>
              </View>

              {/* Items */}
              <View style={styles.itemsContainer}>
                {campaign.items.map((item, idx) => (
                  <CampaignItemCard
                    key={item.id != null ? String(item.id) : `custom-${cIdx}-${idx}`}
                    item={item}
                    qty={getQty(item)}
                    onAdd={() => handleAdd(item)}
                    onDecrease={() => handleDecrease(item)}
                  />
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    backgroundColor: C.background,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 17, fontWeight: "800", color: C.text },
  headerSub: { fontSize: 12, color: C.tint, fontWeight: "600", marginTop: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 },
  emptyIcon: {
    width: 80, height: 80, borderRadius: 24,
    backgroundColor: C.tint + "15",
    alignItems: "center", justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 22, fontWeight: "900", color: C.text, textAlign: "center" },
  emptyText: { fontSize: 15, color: C.textSecondary, fontWeight: "600", textAlign: "center", lineHeight: 22 },
  emptySubText: { fontSize: 13, color: C.textMuted, fontWeight: "500", textAlign: "center", lineHeight: 20, marginTop: 4 },
  scrollContent: { paddingBottom: 32 },
  campaignSection: { paddingHorizontal: 16, paddingTop: 20 },
  campaignSectionTop: { paddingTop: 8 },
  campaignHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: C.tint + "25",
  },
  campaignDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: C.tint,
  },
  campaignTitle: { fontSize: 18, fontWeight: "900", color: C.text, flex: 1 },
  campaignBadge: {
    backgroundColor: C.tint + "18",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  campaignBadgeText: { fontSize: 11, fontWeight: "800", color: C.tint },
  itemsContainer: { gap: 14 },
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  cardImg: { width: "100%", height: 180 },
  cardImgPlaceholder: { backgroundColor: C.backgroundSecondary, alignItems: "center", justifyContent: "center" },
  cardBody: { padding: 14 },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: C.tint + "18",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  badgeText: { fontSize: 11, fontWeight: "800", color: C.tint },
  cardName: { fontSize: 16, fontWeight: "800", color: C.text, marginBottom: 2 },
  cardCategory: { fontSize: 12, color: C.textMuted, marginBottom: 10 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardPrice: { fontSize: 18, fontWeight: "900", color: C.tint },
  cardOrigPrice: { fontSize: 13, color: C.textMuted, textDecorationLine: "line-through", marginTop: 1 },
  addBtn: {
    width: 42, height: 42, borderRadius: 14,
    backgroundColor: C.tint, alignItems: "center", justifyContent: "center",
  },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  qtyBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center", justifyContent: "center",
  },
  qtyBtnText: { fontSize: 20, fontWeight: "700", color: C.text, lineHeight: 24 },
  qtyNum: { fontSize: 16, fontWeight: "800", color: C.text, minWidth: 22, textAlign: "center" },
});
