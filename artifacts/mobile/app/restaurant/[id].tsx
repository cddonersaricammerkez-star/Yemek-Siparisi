import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { createElement, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors from "@/constants/colors";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useBrandConfig } from "@/context/BrandConfigContext";
import { useGetRestaurant } from "@workspace/api-client-react";
import type { MenuItem } from "@workspace/api-client-react";
import MarqueeText from "@/components/MarqueeText";

const cdLogoImg = require("../../assets/images/cd-logo.jpeg");
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

function itemImageUrl(objectPath: string | null | undefined): string | null {
  if (!objectPath) return null;
  if (objectPath.startsWith("http")) return objectPath;
  return `${API_BASE}/api/storage${objectPath}`;
}

function playAlertSound() {
  if (Platform.OS !== "web") return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const times = [0, 0.35, 0.7];
    times.forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, ctx.currentTime + t);
      osc.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + t + 0.25);
      gain.gain.setValueAtTime(0.6, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + 0.28);
    });
  } catch {}
}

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
  const { phoneNumber } = useAuth();
  const { addItem, items: cartItems, restaurantId, totalItems, totalPrice, updateQuantity } = useCart();
  const brandConfig = useBrandConfig();

  const { data: restaurant, isLoading } = useGetRestaurant(Number(id));

  const [marqueeText, setMarqueeText] = useState("");
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [showTrackModal, setShowTrackModal] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const rejectionShownRef = useRef(false);
  const [isRestaurantOpen, setIsRestaurantOpen] = useState(true);
  const [nextOpenTime, setNextOpenTime] = useState<string | null>(null);

  type ReviewItem = {
    id: number;
    rating: number;
    comment: string | null;
    displayName: string;
    createdAt: string;
  };
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  const fetchReviews = () => {
    setReviewsLoading(true);
    fetch(`${API_BASE}/api/ratings/comments`)
      .then(r => r.json())
      .then((data: ReviewItem[]) => setReviews(Array.isArray(data) ? data : []))
      .catch(() => setReviews([]))
      .finally(() => setReviewsLoading(false));
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/marquee-text`)
      .then(r => r.json())
      .then(d => setMarqueeText(d.marqueeText ?? ""))
      .catch(() => {});
  }, []);

  // Aktif sipariş takibi
  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;
    rejectionShownRef.current = false;

    const stopPolling = async () => {
      await AsyncStorage.removeItem("@active_order_id");
      if (!cancelled) setActiveOrderId(null);
      if (interval) { clearInterval(interval); interval = null; }
    };

    const checkStatus = async (orderId: string) => {
      if (cancelled) return;
      try {
        const res = await fetch(`${API_BASE}/api/orders/${orderId}/courier-location`);
        if (!res.ok) {
          await stopPolling();
          return;
        }
        const data = await res.json();
        if (data.status === "delivered") {
          await stopPolling();
          return;
        }
        if (data.status === "rejected" && !rejectionShownRef.current) {
          rejectionShownRef.current = true;
          playAlertSound();
          const reason = data.rejectionReason ?? "Restoran tarafından iptal edildi.";
          Alert.alert(
            "❌ Siparişiniz İptal Edildi",
            reason,
            [{ text: "Tamam", style: "default" }]
          );
          await stopPolling();
        }
      } catch {}
    };

    AsyncStorage.getItem("@active_order_id").then((storedId) => {
      if (!storedId || cancelled) return;
      setActiveOrderId(storedId);
      checkStatus(storedId);
      interval = setInterval(() => checkStatus(storedId), 10000);
    });

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/api/restaurant-status`)
      .then(r => r.json())
      .then(async (data: { isBusy: boolean; busyUntil: string | null; isOpen: boolean; nextOpenTime: string | null }) => {
        setIsRestaurantOpen(data.isOpen !== false);
        setNextOpenTime(data.nextOpenTime ?? null);
        if (data.isBusy && data.busyUntil) {
          const key = `busyAlertShown_${data.busyUntil}`;
          const seen = await AsyncStorage.getItem(key);
          if (!seen) {
            await AsyncStorage.setItem(key, "1");
            Alert.alert(
              "⚡ Anlık Yoğunluk",
              "Şu anda yoğun sipariş dönemindeyiz. Siparişiniz biraz daha uzun sürebilir. Anlayışınız için teşekkür ederiz. 🙏",
              [{ text: "Tamam", style: "default" }]
            );
          }
        }
      })
      .catch(() => {});
  }, []);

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
                price: item.discountedPrice ?? item.price,
              });
              if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            },
          },
        ]
      );
      return;
    }
    addItem(restaurant!.id, restaurant!.name, {
      menuItemId: item.id,
      name: item.name,
      price: item.discountedPrice ?? item.price,
    });
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getQty = (menuItemId: number) =>
    cartItems.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  if (isLoading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={C.tint} />
        <Text style={styles.loadingText}>Menü yükleniyor...</Text>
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
    <View style={styles.container}>
      {/* Sabit hero banner — her zaman görünür */}
      <View style={[styles.hero, { paddingTop: insets.top + 10 }]}>
        {/* Back + Geçmiş + Cart */}
        <View style={styles.heroNav}>
          <Pressable onPress={() => router.back()} style={styles.navBtn}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <View style={styles.heroNavRight}>
            {phoneNumber ? (
              <Pressable
                onPress={() => router.push("/order-history")}
                style={styles.navBtn}
              >
                <Feather name="list" size={20} color="#fff" />
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.push("/cart")} style={styles.navBtn}>
              <Feather name="shopping-cart" size={20} color="#fff" />
              {totalItems > 0 && (
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeText}>{totalItems}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* Logo + İsim + Meta — yatay kompakt */}
        <View style={styles.heroContent}>
          <View style={styles.heroLogo}>
            {(() => {
              const imgUrl = brandConfig.bannerUrl || itemImageUrl((restaurant as any).imageUrl);
              return imgUrl
                ? <Image source={{ uri: imgUrl }} style={styles.heroLogoImg} resizeMode="cover" />
                : <Image source={cdLogoImg} style={styles.heroLogoImg} resizeMode="cover" />;
            })()}
          </View>
          <View style={styles.heroTextCol}>
            <Text style={styles.heroTitle}>{restaurant.name || "ÇD - GO"}</Text>
            <View style={styles.heroMeta}>
              <View style={styles.heroPill}>
                <Feather name="star" size={10} color="#fff" />
                <Text style={styles.heroPillText}>{restaurant.rating.toFixed(1)}</Text>
              </View>
              <View style={styles.heroPill}>
                <Feather name="clock" size={10} color="#fff" />
                <Text style={styles.heroPillText}>{restaurant.deliveryTime}</Text>
              </View>
              <View style={styles.heroPill}>
                <Feather name="shopping-bag" size={10} color="#fff" />
                <Text style={styles.heroPillText}>Min. {restaurant.minOrder}₺</Text>
              </View>
            </View>
            {((restaurant as any).phone1 || (restaurant as any).phone2) ? (
              <View style={styles.heroPhoneRow}>
                <Feather name="phone" size={10} color="rgba(255,255,255,0.9)" />
                <Text style={styles.heroPhoneText}>
                  {[(restaurant as any).phone1, (restaurant as any).phone2].filter(Boolean).join(" · ")}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* Kayan yazı — admin panelinden yönetilir */}
      {marqueeText ? (
        <MarqueeText
          text={marqueeText}
          backgroundColor="#E64A19"
          textColor="#1A1A1A"
          fontSize={14}
          speed={50}
        />
      ) : null}

      {/* Restoran Kapalı Uyarısı */}
      {!isRestaurantOpen && (
        <View style={styles.closedBanner}>
          <View style={styles.closedBannerIcon}>
            <Feather name="moon" size={22} color="#fff" />
          </View>
          <View style={styles.closedBannerText}>
            <Text style={styles.closedBannerTitle}>Restoran Şu An Kapalı</Text>
            {nextOpenTime ? (
              <Text style={styles.closedBannerSub}>
                Saat <Text style={styles.closedBannerTime}>{nextOpenTime}</Text>'da hizmete açılacak
              </Text>
            ) : (
              <Text style={styles.closedBannerSub}>Yakında tekrar hizmetinizdeyiz</Text>
            )}
          </View>
        </View>
      )}

      {/* Kampanyalar Banner */}
      <Pressable
        style={({ pressed }) => [styles.campaignBanner, { opacity: pressed ? 0.88 : 1 }]}
        onPress={() => router.push("/campaigns")}
      >
        <View style={styles.campaignBannerLeft}>
          <Text style={styles.campaignBannerIcon}>🎉</Text>
          <View>
            <Text style={styles.campaignBannerTitle}>Kampanyalar</Text>
            <Text style={styles.campaignBannerSub}>Özel fırsatları kaçırma!</Text>
          </View>
        </View>
        <Feather name="chevron-right" size={20} color={C.tint} />
      </Pressable>

      {/* Kaydırılabilir menü listesi */}
      <FlatList
        data={flatData}
        keyExtractor={(row, idx) =>
          row.type === "header" ? `h-${row.title}-${idx}` : `item-${row.item.id}`
        }
        contentContainerStyle={{
          paddingBottom: totalItems > 0
            ? insets.bottom + 96 + (activeOrderId ? 60 : 0)
            : insets.bottom + 24 + (activeOrderId ? 60 : 0),
          paddingTop: 4,
        }}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          <View style={styles.reviewsSection}>
            {/* Bölüm başlığı */}
            <View style={styles.reviewsHeader}>
              <View>
                <Text style={styles.reviewsTitle}>Müşteri Yorumları</Text>
                {!reviewsLoading && (
                  <Text style={styles.reviewsSubtitle}>
                    {reviews.length > 0 ? `${reviews.length} yorum` : "Henüz yorum yok"}
                  </Text>
                )}
              </View>
              <Pressable
                style={({ pressed }) => [styles.writeReviewBtn, { opacity: pressed ? 0.8 : 1 }]}
                onPress={() => router.push("/rate-restaurant")}
              >
                <Feather name="edit-2" size={13} color={C.tint} />
                <Text style={styles.writeReviewBtnText}>Yorum Yaz</Text>
              </Pressable>
            </View>

            {reviewsLoading ? (
              <ActivityIndicator size="small" color={C.tint} style={{ marginVertical: 16 }} />
            ) : reviews.length === 0 ? (
              <View style={styles.reviewsEmpty}>
                <Text style={styles.reviewsEmptyIcon}>💬</Text>
                <Text style={styles.reviewsEmptyText}>
                  İlk yorumu sen yap! Deneyimini diğer müşterilerle paylaş.
                </Text>
              </View>
            ) : (
              reviews.map((review) => (
                <View key={review.id} style={styles.reviewCard}>
                  <View style={styles.reviewCardTop}>
                    <View style={styles.reviewAvatar}>
                      <Text style={styles.reviewAvatarText}>
                        {review.displayName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.reviewMeta}>
                      <Text style={styles.reviewName}>{review.displayName}</Text>
                      <Text style={styles.reviewDate}>
                        {new Date(review.createdAt).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </Text>
                    </View>
                    <View style={styles.reviewStars}>
                      {[1,2,3,4,5].map(s => (
                        <Text key={s} style={[styles.reviewStar, s <= review.rating && styles.reviewStarActive]}>★</Text>
                      ))}
                    </View>
                  </View>
                  {review.comment ? (
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                  ) : null}
                </View>
              ))
            )}
          </View>
        }
        renderItem={({ item: row }) => {
          if (row.type === "header") {
            return (
              <View style={styles.categoryRow}>
                <View style={styles.categoryDot} />
                <Text style={styles.categoryTitle}>{row.title}</Text>
              </View>
            );
          }
          const mi = row.item;
          const qty = getQty(mi.id);
          const price = (mi as any).discountedPrice ?? mi.price;
          const originalPrice = (mi as any).discountedPrice ? mi.price : null;
          const imgSrc = itemImageUrl((mi as any).imageUrl);
          const isUnavailable = (mi as any).available === false;
          return (
            <View style={[styles.menuCard, isUnavailable && { opacity: 0.55 }]}>
              <Pressable
                onPress={() => imgSrc && setLightboxImage(imgSrc)}
                style={styles.menuThumb}
              >
                {imgSrc ? (
                  <Image
                    source={{ uri: imgSrc }}
                    style={styles.menuThumbImg}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.menuThumbEmoji}>🍽️</Text>
                )}
              </Pressable>

              <View style={styles.menuInfo}>
                <Text style={[styles.menuName, isUnavailable && { color: C.textSecondary }]}>{mi.name}</Text>
                {mi.description ? (
                  <Text style={styles.menuDesc} numberOfLines={2}>{mi.description}</Text>
                ) : null}
                {isUnavailable ? (
                  <View style={styles.soldOutBadge}>
                    <Text style={styles.soldOutText}>Ürün Tükendi</Text>
                  </View>
                ) : (
                  <View style={styles.menuPriceRow}>
                    <Text style={styles.menuPrice}>{price.toFixed(2)}₺</Text>
                    {originalPrice && (
                      <Text style={styles.menuOriginalPrice}>{originalPrice.toFixed(2)}₺</Text>
                    )}
                  </View>
                )}
              </View>

              <View style={styles.menuActions}>
                {isUnavailable ? (
                  <View style={[styles.addBtn, { backgroundColor: "#e5e7eb" }]}>
                    <Feather name="plus" size={20} color="#9ca3af" />
                  </View>
                ) : qty > 0 ? (
                  <View style={styles.qtyRow}>
                    <Pressable
                      style={styles.qtyBtn}
                      onPress={() => {
                        if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        updateQuantity(mi.id, qty - 1);
                      }}
                    >
                      <Feather name={qty === 1 ? "trash-2" : "minus"} size={13} color={qty === 1 ? C.error : C.tint} />
                    </Pressable>
                    <Text style={styles.qtyText}>{qty}</Text>
                    <Pressable
                      style={styles.qtyBtnPlus}
                      onPress={() => handleAdd(mi)}
                    >
                      <Feather name="plus" size={13} color="#fff" />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={({ pressed }) => [styles.addBtn, { opacity: pressed ? 0.8 : 1 }]}
                    onPress={() => handleAdd(mi)}
                  >
                    <Feather name="plus" size={20} color="#fff" />
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
      />

      {/* Siparişim Nerede? Yüzen Buton */}
      {activeOrderId && (
        <Pressable
          style={({ pressed }) => [
            styles.trackBar,
            { bottom: totalItems > 0 ? insets.bottom + 76 : insets.bottom + 16 },
            { opacity: pressed ? 0.88 : 1 },
          ]}
          onPress={() => setShowTrackModal(true)}
        >
          <Text style={styles.trackBarIcon}>🛵</Text>
          <Text style={styles.trackBarText}>Siparişim Nerede?</Text>
          <Feather name="chevron-right" size={16} color={C.tint} />
        </Pressable>
      )}

      {/* Sepet Çubuğu */}
      {totalItems > 0 && (
        <View style={[styles.cartBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.cartBarLeft}>
            <View style={styles.cartBarBadge}>
              <Text style={styles.cartBarBadgeText}>{totalItems}</Text>
            </View>
            <Text style={styles.cartBarLabel}>Sepeti Görüntüle</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.cartBarBtn, { opacity: pressed ? 0.92 : 1 }]}
            onPress={() => router.push("/cart")}
          >
            <Text style={styles.cartBarBtnText}>{totalPrice.toFixed(2)}₺</Text>
            <Feather name="arrow-right" size={16} color="#fff" />
          </Pressable>
        </View>
      )}

      {/* Kurye Takip Modalı */}
      <Modal
        visible={showTrackModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowTrackModal(false)}
      >
        <View style={[styles.modalContainer, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Kurye Takibi</Text>
            <Pressable onPress={() => setShowTrackModal(false)} style={styles.closeBtn}>
              <Feather name="x" size={22} color={C.text} />
            </Pressable>
          </View>
          <View style={styles.mapWrapper}>
            {Platform.OS === "web" && typeof window !== "undefined" && activeOrderId
              ? createElement("iframe", {
                  src: `${window.location.origin}/courier-track.html?orderId=${activeOrderId}&apiBase=${encodeURIComponent(API_BASE)}`,
                  style: { width: "100%", height: "100%", border: "none" },
                  allow: "geolocation",
                })
              : (
                <View style={styles.noMapContainer}>
                  <Text style={styles.noMapIcon}>🗺️</Text>
                  <Text style={styles.noMapText}>Harita yalnızca web tarayıcısında görüntülenebilir.</Text>
                </View>
              )
            }
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },

  // Closed Banner
  closedBanner: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 2,
    backgroundColor: "#1E1E2E",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  closedBannerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#3D2060",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  closedBannerText: { flex: 1 },
  closedBannerTitle: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  closedBannerSub: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.65)",
  },
  closedBannerTime: {
    fontFamily: "Inter_700Bold",
    color: "#C084FC",
  },

  // Campaign Banner
  campaignBanner: {
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: "#FFF3EE",
    borderWidth: 1.5,
    borderColor: `${C.tint}40`,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  campaignBannerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  campaignBannerIcon: { fontSize: 26 },
  campaignBannerTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.text },
  campaignBannerSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginTop: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: C.background },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  errorText: { fontSize: 15, fontFamily: "Inter_400Regular", color: C.textSecondary },
  backLink: { marginTop: 8 },
  backLinkText: { color: C.tint, fontSize: 15, fontFamily: "Inter_500Medium" },

  // Hero — sabit, kompakt, yatay düzen
  hero: {
    backgroundColor: C.tint,
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  heroNav: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  heroNavRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  navBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBadgeText: { color: C.tint, fontSize: 10, fontFamily: "Inter_700Bold" },
  heroContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroLogo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.35)",
    flexShrink: 0,
  },
  heroLogoImg: { width: 56, height: 56 },
  heroTextCol: { flex: 1 },
  heroPhoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  heroPhoneText: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    color: "rgba(255,255,255,0.9)",
  },
  heroTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    marginBottom: 6,
  },
  heroMeta: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  heroPillText: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#fff" },

  // Category
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 8,
  },
  categoryDot: {
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: C.tint,
  },
  categoryTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },

  // Menu Card
  menuCard: {
    backgroundColor: C.card,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  menuThumb: {
    width: 70,
    height: 70,
    borderRadius: 14,
    backgroundColor: `${C.tint}12`,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
  },
  menuThumbImg: {
    width: 70,
    height: 70,
    borderRadius: 14,
  },
  menuThumbEmoji: { fontSize: 26 },
  menuInfo: { flex: 1 },
  menuName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 3 },
  menuDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 5, lineHeight: 16 },
  menuPriceRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  menuPrice: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.tint },
  soldOutBadge: { alignSelf: "flex-start", backgroundColor: "#fee2e2", borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, marginTop: 2 },
  soldOutText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: "#ef4444" },
  menuOriginalPrice: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textDecorationLine: "line-through",
  },
  menuActions: { alignItems: "center", flexShrink: 0 },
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
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.backgroundTertiary,
    borderRadius: 20,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  qtyBtn: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  qtyBtnPlus: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyText: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    color: C.text,
    minWidth: 20,
    textAlign: "center",
  },

  // Cart Bar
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
  cartBarBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  cartBarBadgeText: { color: "#fff", fontSize: 13, fontFamily: "Inter_700Bold" },
  cartBarLabel: { fontSize: 14, fontFamily: "Inter_500Medium", color: "#fff" },
  cartBarBtn: {
    backgroundColor: C.tint,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cartBarBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },

  // Siparişim Nerede? yüzen buton
  trackBar: {
    position: "absolute",
    left: 16,
    right: 16,
    backgroundColor: "#FFF3EE",
    borderWidth: 1.5,
    borderColor: C.tint,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  trackBarIcon: { fontSize: 20 },
  trackBarText: { flex: 1, fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.tint },

  // Kurye takip modalı
  modalContainer: { flex: 1, backgroundColor: C.background },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  mapWrapper: { flex: 1 },
  noMapContainer: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32 },
  noMapIcon: { fontSize: 48 },
  noMapText: { fontSize: 15, fontFamily: "Inter_400Regular", color: C.textSecondary, textAlign: "center" },

  // Müşteri Yorumları
  reviewsSection: {
    marginTop: 12,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 16,
    backgroundColor: C.backgroundSecondary,
    borderRadius: 18,
  },
  reviewsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  reviewsTitle: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  reviewsSubtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginTop: 2,
  },
  writeReviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: `${C.tint}18`,
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: `${C.tint}40`,
  },
  writeReviewBtnText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  reviewsEmpty: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 8,
  },
  reviewsEmptyIcon: { fontSize: 32 },
  reviewsEmptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 220,
  },
  reviewCard: {
    backgroundColor: C.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  reviewCardTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: `${C.tint}20`,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewAvatarText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  reviewMeta: { flex: 1 },
  reviewName: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  reviewDate: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    marginTop: 1,
  },
  reviewStars: {
    flexDirection: "row",
    gap: 1,
  },
  reviewStar: {
    fontSize: 14,
    color: C.border,
  },
  reviewStarActive: {
    color: "#FFA000",
  },
  reviewComment: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 19,
  },
});
