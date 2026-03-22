import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useMemo, useRef, useState, useEffect } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Colors from "@/constants/colors";
import { useCart } from "@/context/CartContext";
import { useGetRestaurant } from "@workspace/api-client-react";
import type { MenuItem } from "@workspace/api-client-react";

const C = Colors.light;
const CD_DONER_ID = 3;
const CD_DONER_LOGO = require("@/assets/images/cd-doner-logo.jpeg");
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;


const CATEGORY_ORDER = ["Et", "Tavuk", "Hamburger", "Çıtır Tavuklar", "Yan Ürünler", "İçecekler"];

type FlatRow =
  | { type: "header"; title: string }
  | { type: "item"; item: MenuItem };

function groupIntoFlat(items: MenuItem[], activeCategory: string): FlatRow[] {
  const filtered = activeCategory === "Tümü"
    ? items
    : items.filter((i) => i.category === activeCategory);

  const map: Record<string, MenuItem[]> = {};
  filtered.forEach((item) => {
    if (!map[item.category]) map[item.category] = [];
    map[item.category].push(item);
  });

  const sortedCategories = Object.keys(map).sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a);
    const bi = CATEGORY_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b, "tr");
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  const rows: FlatRow[] = [];
  sortedCategories.forEach((category) => {
    rows.push({ type: "header", title: category });
    map[category].forEach((item) => rows.push({ type: "item", item }));
  });
  return rows;
}

export default function MenuScreen() {
  const insets = useSafeAreaInsets();
  const {
    addItem,
    items: cartItems,
    totalItems,
    totalPrice,
    updateQuantity,
  } = useCart();

  const { data: restaurant, isLoading } = useGetRestaurant(CD_DONER_ID, { query: { refetchInterval: 5000 } });
  const [activeCategory, setActiveCategory] = useState("Tümü");
  const listRef = useRef<FlatList>(null);
  const [restaurantOpen, setRestaurantOpen] = useState<boolean | null>(null);
  const [closedUntil, setClosedUntil] = useState<Date | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [nextOpenDate, setNextOpenDate] = useState<Date | null>(null);
  const [nextOpenLabel, setNextOpenLabel] = useState<string>("");
  const [todayHours, setTodayHours] = useState<{ openTime: string; closeTime: string; isOpen: boolean } | null>(null);
  const [allWorkingHours, setAllWorkingHours] = useState<{ dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[]>([]);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const colonAnim = useRef(new Animated.Value(1)).current;
  const [activeCampaignCount, setActiveCampaignCount] = useState(0);
  const [activeCampaignTitle, setActiveCampaignTitle] = useState<string | null>(null);
  const [marqueeText, setMarqueeText] = useState("📱 WhatsApp üzerinden bize sipariş verin!");
  const [isBusy, setIsBusy] = useState(false);
  const [busyDismissed, setBusyDismissed] = useState(false);
  const marqueeX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fetchStatus = () => {
      fetch(`${BASE_URL}/api/restaurant-status`)
        .then(r => r.json())
        .then(d => {
          setRestaurantOpen(d.isOpen ?? true);
          const cu = d.closedUntil ? new Date(d.closedUntil) : null;
          setClosedUntil(cu);
          if (cu) setRemainingSec(Math.max(0, Math.round((cu.getTime() - Date.now()) / 1000)));
          const busy = d.isBusy ?? false;
          setIsBusy(busy);
          if (!busy) setBusyDismissed(false);
        })
        .catch(() => setRestaurantOpen(true));
    };
    fetchStatus();
    const statusInterval = setInterval(fetchStatus, 5000);

    fetch(`${BASE_URL}/api/marquee-text`)
      .then(r => r.json())
      .then(d => { if (d.marqueeText) setMarqueeText(d.marqueeText); })
      .catch(() => {});

    fetch(`${BASE_URL}/api/campaigns/active`)
      .then(r => r.json())
      .then(d => {
        const arr = Array.isArray(d) ? d : (d ? [d] : []);
        setActiveCampaignCount(arr.length);
        setActiveCampaignTitle(arr.length > 0 ? arr[0].title : null);
      })
      .catch(() => {});

    // Çalışma saatlerini çek
    fetch(`${BASE_URL}/api/working-hours`)
      .then(r => r.json())
      .then((rows: { dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }[]) => {
        setAllWorkingHours(rows);
        const jsDay = new Date().getDay();
        const ourDay = (jsDay + 6) % 7;
        const today = rows.find(r => r.dayOfWeek === ourDay);
        if (today) setTodayHours({ openTime: today.openTime, closeTime: today.closeTime, isOpen: today.isOpen });

        // Sonraki açılış zamanını hesapla
        const DAY_NAMES = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
        for (let offset = 0; offset < 8; offset++) {
          const d = new Date();
          d.setDate(d.getDate() + offset);
          const jsDayOff = d.getDay();
          const ourDayOff = (jsDayOff + 6) % 7;
          const dayHours = rows.find(h => h.dayOfWeek === ourDayOff);
          if (!dayHours || !dayHours.isOpen) continue;
          const [hh, mm] = dayHours.openTime.split(":").map(Number);
          const openDate = new Date(d);
          openDate.setHours(hh, mm, 0, 0);
          if (openDate > new Date()) {
            setNextOpenDate(openDate);
            if (offset === 0) setNextOpenLabel(`Bugün ${dayHours.openTime}`);
            else if (offset === 1) setNextOpenLabel(`Yarın ${dayHours.openTime}`);
            else setNextOpenLabel(`${DAY_NAMES[ourDayOff]} ${dayHours.openTime}`);
            break;
          }
        }
      })
      .catch(() => {});

    return () => clearInterval(statusInterval);
  }, []);

  const allItems = restaurant?.menuItems ?? [];

  useEffect(() => {
    const runLoop = () => {
      marqueeX.setValue(420);
      Animated.timing(marqueeX, {
        toValue: -820,
        duration: 9000,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) runLoop();
      });
    };
    Animated.timing(marqueeX, {
      toValue: -820,
      duration: 9000,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) runLoop();
    });
    return () => marqueeX.stopAnimation();
  }, []);

  // Geri sayım timer — closedUntil varsa ona, yoksa sonraki açılış saatine
  useEffect(() => {
    if (restaurantOpen !== false) return;
    const target = closedUntil ?? nextOpenDate;
    if (!target) return;
    const tick = () => {
      const secs = Math.max(0, Math.round((target.getTime() - Date.now()) / 1000));
      setRemainingSec(secs);
      if (secs === 0 && closedUntil) setRestaurantOpen(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [closedUntil, nextOpenDate, restaurantOpen]);

  // Pulse animasyonu — her saniye sayı değiştiğinde hafifçe büyür
  useEffect(() => {
    if (restaurantOpen !== false) return;
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.06, duration: 500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    ).start();
    // İki nokta yanıp sönme
    Animated.loop(
      Animated.sequence([
        Animated.timing(colonAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(colonAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    ).start();
    return () => {
      pulseAnim.stopAnimation();
      colonAnim.stopAnimation();
    };
  }, [restaurantOpen]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(allItems.map((i) => i.category))).sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a);
      const bi = CATEGORY_ORDER.indexOf(b);
      if (ai === -1 && bi === -1) return a.localeCompare(b, "tr");
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });
    return ["Tümü", ...cats];
  }, [allItems]);

  const flatData = useMemo(
    () => groupIntoFlat(allItems, activeCategory),
    [allItems, activeCategory]
  );

  const handleCategoryPress = (cat: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveCategory(cat);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const handleAdd = (item: MenuItem) => {
    const effectivePrice = (item as any).discountPrice != null && (item as any).discountPrice < item.price
      ? (item as any).discountPrice
      : item.price;
    addItem(CD_DONER_ID, "ÇD Döner", {
      menuItemId: item.id,
      name: item.name,
      price: effectivePrice,
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const getQty = (menuItemId: number) =>
    cartItems.find((i) => i.menuItemId === menuItemId)?.quantity ?? 0;

  if (isLoading || restaurantOpen === null) {
    return (
      <View style={[styles.center, { paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0) }]}>
        <ActivityIndicator size="large" color={C.tint} />
        <Text style={styles.loadingText}>Menü yükleniyor...</Text>
      </View>
    );
  }

  if (restaurantOpen === false) {
    const showCountdown = remainingSec > 0;
    const hrs = Math.floor(remainingSec / 3600);
    const mins = Math.floor((remainingSec % 3600) / 60);
    const secs = remainingSec % 60;
    const isTemp = !!closedUntil;

    return (
      <View style={[styles.center, { paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0), backgroundColor: "#fff", paddingHorizontal: 24 }]}>
        <Image source={CD_DONER_LOGO} style={{ width: 80, height: 80, borderRadius: 20, marginBottom: 16 }} resizeMode="cover" />
        <Text style={{ fontSize: 24, fontWeight: "900", color: "#1a1a1a", textAlign: "center", marginBottom: 6 }}>
          Şu An Kapalıyız
        </Text>
        <Text style={{ fontSize: 13, color: "#999", textAlign: "center", maxWidth: 260, lineHeight: 20, marginBottom: 24 }}>
          {isTemp ? "Restoran geçici olarak kapatılmıştır." : "Çalışma saatlerimiz dışında sipariş alınamaz."}
        </Text>

        {/* Animasyonlu Geri Sayım */}
        {showCountdown && (
          <View style={{ width: "100%", maxWidth: 300, backgroundColor: "#FFF3E0", borderRadius: 24, paddingVertical: 24, paddingHorizontal: 16, alignItems: "center", marginBottom: 16 }}>
            <Text style={{ fontSize: 10, color: "#E65100", fontWeight: "700", letterSpacing: 2, textTransform: "uppercase", marginBottom: 16 }}>
              {isTemp ? "Geçici Kapatma — Açılışa Kalan" : `Açılışa Kalan · ${nextOpenLabel}`}
            </Text>
            <Animated.View style={{ flexDirection: "row", alignItems: "flex-start", transform: [{ scale: pulseAnim }] }}>
              {/* SAAT — sadece 1 saatten fazlaysa göster */}
              {hrs > 0 && (
                <>
                  <View style={{ alignItems: "center", minWidth: 64 }}>
                    <View style={{ backgroundColor: "#FF5722", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, minWidth: 64, alignItems: "center" }}>
                      <Text style={{ fontSize: 38, fontWeight: "900", color: "#fff", fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
                        {String(hrs).padStart(2, "0")}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 9, color: "#E65100", fontWeight: "700", marginTop: 4, letterSpacing: 1 }}>SAAT</Text>
                  </View>
                  <Animated.Text style={{ fontSize: 38, fontWeight: "900", color: "#FF5722", opacity: colonAnim, marginHorizontal: 4, marginTop: 6 }}>:</Animated.Text>
                </>
              )}
              {/* DAKİKA */}
              <View style={{ alignItems: "center", minWidth: 64 }}>
                <View style={{ backgroundColor: "#FF5722", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, minWidth: 64, alignItems: "center" }}>
                  <Text style={{ fontSize: 38, fontWeight: "900", color: "#fff", fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
                    {String(mins).padStart(2, "0")}
                  </Text>
                </View>
                <Text style={{ fontSize: 9, color: "#E65100", fontWeight: "700", marginTop: 4, letterSpacing: 1 }}>DAKİKA</Text>
              </View>
              <Animated.Text style={{ fontSize: 38, fontWeight: "900", color: "#FF5722", opacity: colonAnim, marginHorizontal: 4, marginTop: 6 }}>:</Animated.Text>
              {/* SANİYE */}
              <View style={{ alignItems: "center", minWidth: 64 }}>
                <View style={{ backgroundColor: "#FF5722", borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, minWidth: 64, alignItems: "center" }}>
                  <Text style={{ fontSize: 38, fontWeight: "900", color: "#fff", fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
                    {String(secs).padStart(2, "0")}
                  </Text>
                </View>
                <Text style={{ fontSize: 9, color: "#E65100", fontWeight: "700", marginTop: 4, letterSpacing: 1 }}>SANİYE</Text>
              </View>
            </Animated.View>
            {isTemp && (
              <Text style={{ fontSize: 11, color: "#aaa", marginTop: 14, textAlign: "center" }}>
                Süre dolunca otomatik açılır
              </Text>
            )}
          </View>
        )}

        {/* Bugünün saatleri */}
        {todayHours && todayHours.isOpen && (
          <View style={{ width: "100%", maxWidth: 300, backgroundColor: "#F5F5F5", borderRadius: 18, paddingVertical: 14, paddingHorizontal: 20, alignItems: "center", marginBottom: 10 }}>
            <Text style={{ fontSize: 10, color: "#bbb", fontWeight: "700", letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 10 }}>Bugünün Saatleri</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 10, color: "#aaa", fontWeight: "600", marginBottom: 2 }}>Açılış</Text>
                <Text style={{ fontSize: 22, fontWeight: "900", color: "#FF5722" }}>{todayHours.openTime}</Text>
              </View>
              <Text style={{ fontSize: 18, color: "#ddd" }}>—</Text>
              <View style={{ alignItems: "center" }}>
                <Text style={{ fontSize: 10, color: "#aaa", fontWeight: "600", marginBottom: 2 }}>Kapanış</Text>
                <Text style={{ fontSize: 22, fontWeight: "900", color: "#1a1a1a" }}>{todayHours.closeTime}</Text>
              </View>
            </View>
          </View>
        )}

        {todayHours && !todayHours.isOpen && (
          <View style={{ paddingHorizontal: 20, paddingVertical: 10, backgroundColor: "#FFF3E0", borderRadius: 14, maxWidth: 280 }}>
            <Text style={{ fontSize: 13, color: "#E65100", textAlign: "center", fontWeight: "600" }}>
              Bugün hizmet verilmemektedir
            </Text>
          </View>
        )}

        {!showCountdown && !nextOpenLabel && (
          <View style={{ paddingHorizontal: 20, paddingVertical: 12, backgroundColor: "#FFF3E0", borderRadius: 14, maxWidth: 280 }}>
            <Text style={{ fontSize: 13, color: "#E65100", textAlign: "center", fontWeight: "600" }}>
              Lütfen daha sonra tekrar deneyiniz
            </Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + (Platform.OS === "web" && typeof window !== "undefined" && window.parent !== window ? 67 : 0) }]}>
      {/* ── Yoğun Uyarı Modalı ── */}
      <Modal
        visible={isBusy && !busyDismissed}
        transparent
        animationType="fade"
        statusBarTranslucent
      >
        <View style={styles.busyOverlay}>
          <View style={styles.busyCard}>
            <View style={styles.busyIconWrap}>
              <Feather name="clock" size={32} color="#E65100" />
            </View>
            <Text style={styles.busyTitle}>Restoran Şu An Yoğun</Text>
            <Text style={styles.busyMessage}>
              Siparişinizin teslimatı normalden daha uzun sürebilir. Yine de sipariş vermek ister misiniz?
            </Text>
            <Pressable
              style={styles.busyConfirmBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setBusyDismissed(true);
              }}
            >
              <Text style={styles.busyConfirmText}>Anladım, Devam Et</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── Header ── */}
      <View style={styles.header}>
        <Image source={CD_DONER_LOGO} style={styles.logo} resizeMode="cover" />
        <View style={styles.headerInfo}>
          <Text style={styles.brandName}>ÇD Döner GO</Text>
          <Text style={styles.brandSlogan}>Gülümseten Lezzet...</Text>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Feather name="star" size={11} color={C.warning} />
              <Text style={styles.metaText}>4.9</Text>
            </View>
            <View style={styles.metaItem}>
              <Feather name="clock" size={11} color={C.textMuted} />
              <Text style={styles.metaText}>30-45 dk</Text>
            </View>
            <View style={styles.metaItem}>
              <Feather name="shopping-bag" size={11} color={C.textMuted} />
              <Text style={styles.metaText}>Min. 120₺</Text>
            </View>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => router.push("/cart")} style={styles.iconBtn}>
            <Feather name="shopping-cart" size={22} color={C.text} />
            {totalItems > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{totalItems}</Text>
              </View>
            )}
          </Pressable>
          <Pressable onPress={() => router.push("/orders-history")} style={styles.iconBtn}>
            <Feather name="list" size={20} color={C.textSecondary} />
          </Pressable>
        </View>
      </View>

      {/* ── İletişim & Adres Çubuğu ── */}
      <View style={styles.contactBar}>
        <View style={styles.contactRow}>
          <Feather name="phone" size={11} color={C.primary} />
          <Text style={styles.contactPhone}>0538 458 90 00</Text>
          <Text style={styles.contactSep}>·</Text>
          <Text style={styles.contactPhone}>0322 351 90 00</Text>
        </View>
        <View style={styles.contactRow}>
          <Feather name="map-pin" size={11} color={C.textMuted} />
          <Text style={styles.contactAddress}>Gültepe Mah. Elifsu Uludağ Cad. No:138</Text>
        </View>
      </View>

      {/* ── Kampanyalar Butonu ── */}
      <Pressable
        onPress={() => router.push("/campaigns")}
        style={styles.campaignsNavBtn}
      >
        <Feather name="tag" size={16} color="#fff" />
        <Text style={styles.campaignsNavBtnText}>Kampanyalar</Text>
        <Feather name="chevron-right" size={16} color="#fff" />
      </Pressable>

      {/* ── WhatsApp Kayan Yazı Bandı ── */}
      <View style={styles.whatsappBanner}>
        <Animated.View style={[styles.whatsappBannerInner, { transform: [{ translateX: marqueeX }] }]}>
          <Text style={styles.whatsappBannerText} numberOfLines={1}>
            {`${marqueeText}          ${marqueeText}`}
          </Text>
        </Animated.View>
      </View>

      {/* ── Category Tabs ── */}
      <View style={styles.categoryBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryBarContent}
        >
          {categories.map((cat) => {
            const isActive = activeCategory === cat;
            return (
              <Pressable
                key={cat}
                style={[styles.categoryTab, isActive && styles.categoryTabActive]}
                onPress={() => handleCategoryPress(cat)}
              >
                <Text style={[styles.categoryTabText, isActive && styles.categoryTabTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Menu List ── */}
      <FlatList
        ref={listRef}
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
            return (
              <View style={styles.groupHeader}>
                <Text style={styles.groupHeaderText}>{row.title}</Text>
                <View style={styles.groupHeaderLine} />
              </View>
            );
          }
          const mi = row.item;
          const qty = getQty(mi.id);
          const hasDiscount = mi.discountPrice != null && mi.discountPrice < mi.price;
          const displayPrice = hasDiscount ? mi.discountPrice! : mi.price;
          return (
            <View style={styles.menuCard}>
              <View style={styles.menuInfo}>
                {mi.campaignLabel ? (
                  <View style={styles.campaignBadge}>
                    <Text style={styles.campaignBadgeText}>{mi.campaignLabel}</Text>
                  </View>
                ) : null}
                <Text style={styles.menuName}>{mi.name}</Text>
                <Text style={styles.menuDesc} numberOfLines={2}>{mi.description}</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.menuPrice}>{displayPrice.toFixed(2)}₺</Text>
                  {hasDiscount && (
                    <Text style={styles.originalPrice}>{mi.price.toFixed(2)}₺</Text>
                  )}
                </View>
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
                      <Feather
                        name={qty === 1 ? "trash-2" : "minus"}
                        size={14}
                        color={qty === 1 ? C.error : C.tint}
                      />
                    </Pressable>
                    <Text style={styles.qtyText}>{qty}</Text>
                    <Pressable style={styles.qtyBtn} onPress={() => handleAdd(mi)}>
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
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Feather name="alert-circle" size={40} color={C.textMuted} />
            <Text style={styles.emptyText}>Bu kategoride ürün yok</Text>
          </View>
        }
      />

      {/* ── Cart Bar ── */}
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: C.background,
  },
  loadingText: { fontSize: 14, fontFamily: "Inter_400Regular", color: C.textSecondary },
  busyOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  busyCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 28,
    alignItems: "center",
    width: "100%",
    maxWidth: 340,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  busyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFF3E0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  busyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1a1a1a",
    textAlign: "center",
    marginBottom: 10,
    fontFamily: "Inter_700Bold",
  },
  busyMessage: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 24,
    fontFamily: "Inter_400Regular",
  },
  busyConfirmBtn: {
    backgroundColor: "#FF5722",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: "100%",
    alignItems: "center",
  },
  busyConfirmText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },

  // Header
  header: {
    backgroundColor: C.background,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
    gap: 12,
  },
  logo: { width: 64, height: 64, borderRadius: 32 },
  headerInfo: { flex: 1 },
  brandName: { fontSize: 18, fontFamily: "Inter_700Bold", color: C.text, marginBottom: 2 },
  brandSlogan: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    fontStyle: "italic",
    marginBottom: 6,
  },
  metaRow: { flexDirection: "row", gap: 10 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  metaText: { fontSize: 11, fontFamily: "Inter_400Regular", color: C.textMuted },
  headerActions: { flexDirection: "column", gap: 6, alignItems: "center" },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.backgroundTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.tint,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontFamily: "Inter_700Bold" },

  // WhatsApp Marquee Banner
  whatsappBanner: {
    backgroundColor: "#25D366",
    paddingVertical: 10,
    overflow: "hidden",
    height: 44,
  },
  whatsappBannerInner: {
    flexDirection: "row",
    alignItems: "center",
    position: "absolute",
    top: 0,
    bottom: 0,
  },
  whatsappBannerText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: 0.4,
    width: 1200,
  },

  contactBar: {
    backgroundColor: "#FAFAFA",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 4,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  contactPhone: {
    fontSize: 12,
    fontWeight: "700",
    color: C.primary,
    letterSpacing: 0.3,
  },
  contactSep: {
    fontSize: 12,
    color: "#CCC",
    fontWeight: "700",
  },
  contactAddress: {
    fontSize: 11,
    color: C.textMuted,
    fontWeight: "500",
  },

  campaignsNavBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.tint,
    marginHorizontal: 16,
    marginVertical: 8,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 14,
    gap: 8,
  },
  campaignsNavBtnText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },

  // Category tabs
  categoryBar: {
    backgroundColor: C.background,
    borderBottomWidth: 1,
    borderBottomColor: C.borderLight,
  },
  categoryBarContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    flexDirection: "row",
  },
  categoryTab: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.background,
  },
  categoryTabActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  categoryTabText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: C.textSecondary,
  },
  categoryTabTextActive: {
    color: "#fff",
    fontFamily: "Inter_600SemiBold",
  },

  // Menu list
  listContent: { paddingHorizontal: 16, paddingTop: 8 },
  groupHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
    gap: 10,
  },
  groupHeaderText: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  groupHeaderLine: {
    flex: 1,
    height: 1,
    backgroundColor: C.borderLight,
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
  menuInfo: { flex: 1, marginRight: 12 },
  campaignBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FF5722",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginBottom: 4,
  },
  campaignBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    color: "#fff",
    letterSpacing: 0.3,
  },
  menuName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: C.text, marginBottom: 3 },
  menuDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: C.textSecondary, marginBottom: 6 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  menuPrice: { fontSize: 15, fontFamily: "Inter_700Bold", color: C.tint },
  originalPrice: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textDecorationLine: "line-through",
  },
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
  emptyWrap: { alignItems: "center", justifyContent: "center", paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 15, fontFamily: "Inter_400Regular", color: C.textMuted },

  // Cart bar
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
