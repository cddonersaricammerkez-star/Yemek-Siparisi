import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";
import { getRestaurantLogo } from "@/constants/restaurantAssets";
import { useGetRestaurant } from "@workspace/api-client-react";
import type { MenuItem } from "@workspace/api-client-react";

const C = Colors.light;

type FlatRow =
  | { type: "header"; title: string }
  | { type: "item"; item: MenuItem };

function groupIntoFlat(items: MenuItem[]): FlatRow[] {
  const map: Record<string, MenuItem[]> = {};
  items.forEach((item) => {
    if (!map[item.category]) map[item.category] = [];
    map[item.category].push(item);
  });
  const rows: FlatRow[] = [];
  Object.entries(map).forEach(([category, catItems]) => {
    rows.push({ type: "header", title: category });
    catItems.forEach((item) => rows.push({ type: "item", item }));
  });
  return rows;
}

export default function RestaurantScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { addItem, items: cartItems, restaurantId, totalItems, totalPrice, updateQuantity } = useCart();

  const { data: restaurant, isLoading } = useGetRestaurant(Number(id));

  const handleAdd = (item: MenuItem) => {
    if (restaurantId !== null && restaurantId !== restaurant?.id) {
      Alert.alert(
        "Sepeti Temizle",
        "Farklı bir restoranın ürünü sepette. Devam etmek için sepet temizlenir.",
        [
          { text: "İptal", style: "cancel" },
          {
            text: "Temizle ve Ekle",
            style: "destructive",
            onPress: () => {
              addItem(restaurant!.id, restaurant!.name, {
                menuItemId: item.id,
                name: item.name,
                price: item.price,
              });
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            },
          },
        ]
      );
      return;
    }
    addItem(restaurant!.id, restaurant!.name, {
      menuItemId: item.id,
      name: item.name,
      price: item.price,
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getQty = (menuItemId: number) =>
    cartItems.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  if (isLoading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
        <ActivityIndicator size="large" color={C.tint} />
        <Text style={styles.loadingText}>Yükleniyor...</Text>
      </View>
    );
  }

  if (!restaurant) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Feather name="alert-circle" size={40} color={C.textMuted} />
        <Text style={styles.errorText}>Restoran bulunamadı</Text>
        <Pressable onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backLinkText}>Geri Dön</Text>
        </Pressable>
      </View>
    );
  }

  const flatData = groupIntoFlat(restaurant.menuItems ?? []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 0) }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Feather name="arrow-left" size={22} color={C.text} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>{restaurant.name}</Text>
        <Pressable onPress={() => router.push("/cart")} style={styles.iconBtn}>
          <Feather name="shopping-cart" size={22} color={C.text} />
          {totalItems > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{totalItems}</Text>
            </View>
          )}
        </Pressable>
      </View>

      {/* Restaurant Info */}
      <View style={styles.restaurantInfo}>
        <View style={styles.restaurantIconWrap}>
          {getRestaurantLogo(restaurant.id) ? (
            <Image
              source={getRestaurantLogo(restaurant.id)!}
              style={styles.restaurantLogoImage}
              resizeMode="cover"
            />
          ) : (
            <Feather name="coffee" size={32} color={C.tint} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.restaurantName}>{restaurant.name}</Text>
          <Text style={styles.restaurantDesc} numberOfLines={2}>{restaurant.description}</Text>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Feather name="star" size={12} color={C.warning} />
              <Text style={styles.metaText}>{restaurant.rating.toFixed(1)}</Text>
            </View>
            <View style={styles.metaItem}>
              <Feather name="clock" size={12} color={C.textMuted} />
              <Text style={styles.metaText}>{restaurant.deliveryTime}</Text>
            </View>
            <View style={styles.metaItem}>
              <Feather name="shopping-bag" size={12} color={C.textMuted} />
              <Text style={styles.metaText}>Min. {restaurant.minOrder}₺</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Menu List */}
      <FlatList
        data={flatData}
        keyExtractor={(row, idx) =>
          row.type === "header" ? `h-${row.title}-${idx}` : `item-${row.item.id}`
        }
        contentContainerStyle={[
          styles.listContent,
          {
            paddingBottom:
              totalItems > 0
                ? 100 + (Platform.OS === "web" ? 34 : 0)
                : insets.bottom + 20 + (Platform.OS === "web" ? 34 : 0),
          },
        ]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item: row }) => {
          if (row.type === "header") {
            return <Text style={styles.categoryTitle}>{row.title}</Text>;
          }
          const mi = row.item;
          const qty = getQty(mi.id);
          const imageUri = mi.imageUrl
            ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/storage${mi.imageUrl}`
            : null;
          return (
            <View style={styles.menuCard}>
              {imageUri && (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.menuImage}
                  resizeMode="cover"
                />
              )}
              <View style={styles.menuInfo}>
                <Text style={styles.menuName}>{mi.name}</Text>
                <Text style={styles.menuDesc} numberOfLines={2}>{mi.description}</Text>
                <Text style={styles.menuPrice}>{mi.price.toFixed(2)}₺</Text>
              </View>
              <View style={styles.menuActions}>
                {qty > 0 ? (
                  <View style={styles.qtyRow}>
                    <Pressable
                      style={styles.qtyBtn}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        updateQuantity(mi.id, qty - 1);
                      }}
                    >
                      <Feather name="minus" size={14} color={C.tint} />
                    </Pressable>
                    <Text style={styles.qtyText}>{qty}</Text>
                    <Pressable
                      style={styles.qtyBtn}
                      onPress={() => handleAdd(mi)}
                    >
                      <Feather name="plus" size={14} color={C.tint} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.addBtn, { opacity: pressed ? 0.8 : 1 }]}
                    onPress={() => handleAdd(mi)}
                  >
                    <Feather name="plus" size={18} color="#fff" />
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Cart Bar */}
      {totalItems > 0 && (
        <View
          style={[
            styles.cartBar,
            { paddingBottom: insets.bottom + 12 + (Platform.OS === "web" ? 34 : 0) },
          ]}
        >
          <View style={styles.cartBarInfo}>
            <Text style={styles.cartBarItems}>{totalItems} ürün</Text>
            <Text style={styles.cartBarPrice}>{totalPrice.toFixed(2)}₺</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.cartBarBtn, { opacity: pressed ? 0.9 : 1 }]}
            onPress={() => router.push("/cart")}
          >
            <Text style={styles.cartBarBtnText}>Sepete Git</Text>
            <Feather name="arrow-right" size={18} color="#fff" />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.backgroundSecondary },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: C.background },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  errorText: { fontSize: 15, fontFamily: "Inter_400Regular", color: C.textSecondary },
  backLink: { marginTop: 8 },
  backLinkText: { color: C.tint, fontSize: 15, fontFamily: "Inter_500Medium" },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: C.background,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  topBarTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
    flex: 1,
    textAlign: "center",
    marginHorizontal: 8,
  },
  iconBtn: {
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
  badgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },
  restaurantInfo: {
    backgroundColor: C.background,
    padding: 16,
    flexDirection: "row",
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  restaurantIconWrap: {
    width: 70,
    height: 70,
    borderRadius: 16,
    backgroundColor: `${C.tint}12`,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  restaurantLogoImage: {
    width: 70,
    height: 70,
  },
  restaurantName: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 4 },
  restaurantDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 8 },
  metaRow: { flexDirection: "row", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  metaText: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  listContent: { paddingHorizontal: 16, paddingTop: 4 },
  categoryTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
    marginTop: 16,
    marginBottom: 8,
  },
  menuCard: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
    shadowColor: C.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 1,
  },
  menuImage: { width: 72, height: 72, borderRadius: 10, marginRight: 12 },
  menuInfo: { flex: 1, marginRight: 12 },
  menuName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 3 },
  menuDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 6 },
  menuPrice: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.tint },
  menuActions: { alignItems: "center" },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  cartBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.background,
    borderTopWidth: 1,
    borderTopColor: C.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  cartBarInfo: { gap: 2 },
  cartBarItems: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary },
  cartBarPrice: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  cartBarBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cartBarBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
