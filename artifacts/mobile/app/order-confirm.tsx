import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import React, { createElement, useEffect, useRef, useState } from "react";
import {
  Animated,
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

let NativeWebView: any = null;
if (Platform.OS !== "web") {
  try { NativeWebView = require("react-native-webview").WebView; } catch {}
}

const C = Colors.light;
const API_BASE = `https://${process.env.EXPO_PUBLIC_DOMAIN}`;

type OrderStatus = "pending" | "preparing" | "on-the-way" | "delivered" | "rejected" | "unknown";

const STEPS: { key: OrderStatus; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { key: "pending",     label: "Bekleniyor",    icon: "clock" },
  { key: "preparing",   label: "Hazırlanıyor",  icon: "coffee" },
  { key: "on-the-way",  label: "Yolda",         icon: "navigation" },
  { key: "delivered",   label: "Teslim Edildi", icon: "check-circle" },
];
const STEP_INDEX: Record<OrderStatus, number> = {
  pending: 0, preparing: 1, "on-the-way": 2, delivered: 3, rejected: -1, unknown: 0,
};

function getCourierMapHtml(orderId: string, apiBase: string): string {
  return `<!DOCTYPE html>
<html lang="tr"><head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f9fafb}
#map{width:100%;height:100vh}
#status{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#fff;border-radius:20px;padding:10px 20px;box-shadow:0 4px 20px rgba(0,0,0,.15);font-size:13px;color:#374151;z-index:1000;display:flex;align-items:center;gap:8px;min-width:220px;justify-content:center}
.dot{width:8px;height:8px;border-radius:50%;background:#22c55e;animation:pulse 1.5s infinite}
.dot.red{background:#ef4444;animation:none}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
#loader{position:fixed;inset:0;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;z-index:2000}
.spinner{width:40px;height:40px;border:3px solid #f3f4f6;border-top-color:#FF5722;border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
#loader p{color:#6b7280;font-size:14px}
#waiting{position:fixed;inset:0;background:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;z-index:2000;padding:32px;text-align:center}
#waiting .icon{font-size:64px}
#waiting h2{font-size:18px;color:#1a1a1a}
#waiting p{font-size:14px;color:#6b7280;line-height:1.6}
</style></head>
<body>
<div id="loader"><div class="spinner"></div><p>Harita yükleniyor...</p></div>
<div id="waiting"><div class="icon">🛵</div><h2>Kurye Yola Çıkmadı</h2><p>Siparişiniz hazırlanıyor. Kurye yola çıktığında harita burada görünecek.</p></div>
<div id="map"></div>
<div id="status" style="display:none"><div class="dot" id="dot"></div><span id="status-text">Konum güncelleniyor...</span></div>
<script>
const orderId="${orderId}";
const apiBase="${apiBase}";
let map=null,marker=null,initialized=false;
function initMap(lat,lng){
  if(initialized)return;initialized=true;
  document.getElementById('loader').style.display='none';
  document.getElementById('waiting').style.display='none';
  document.getElementById('status').style.display='flex';
  map=L.map('map',{zoomControl:true}).setView([lat,lng],16);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap',maxZoom:19}).addTo(map);
  const icon=L.divIcon({html:'<div style="width:44px;height:44px;border-radius:50%;background:#FF5722;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:22px;">🛵</div>',className:'',iconSize:[44,44],iconAnchor:[22,22]});
  marker=L.marker([lat,lng],{icon}).addTo(map);
}
function timeSince(d){const diff=Math.floor((Date.now()-new Date(d).getTime())/1000);if(diff<60)return diff+'sn önce';if(diff<3600)return Math.floor(diff/60)+'dk önce';return Math.floor(diff/3600)+'sa önce';}
async function fetchLocation(){
  try{
    const res=await fetch(apiBase+'/api/orders/'+orderId+'/courier-location');
    const data=await res.json();
    if(!data.available){if(!initialized){document.getElementById('loader').style.display='none';document.getElementById('waiting').style.display='flex';}return;}
    initMap(data.lat,data.lng);
    if(marker){marker.setLatLng([data.lat,data.lng]);map.setView([data.lat,data.lng],map.getZoom(),{animate:true});}
    const dot=document.getElementById('dot'),st=document.getElementById('status-text');
    const age=Math.floor((Date.now()-new Date(data.updatedAt).getTime())/1000);
    const name=[data.firstName,data.lastName].filter(Boolean).join(' ')||'Kurye';
    if(age>60){dot.className='dot red';st.textContent='Konum güncellenmedi ('+timeSince(data.updatedAt)+')';}
    else{dot.className='dot';st.textContent=name+' · '+timeSince(data.updatedAt);}
  }catch(e){console.error(e);}
}
fetchLocation();setInterval(fetchLocation,10000);
</script></body></html>`;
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

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Sipariş Bekleniyor",
  preparing: "Hazırlanıyor",
  "on-the-way": "Yolda",
  delivered: "Teslim Edildi",
  rejected: "İptal Edildi",
  unknown: "Durum Bilinmiyor",
};

export default function OrderConfirmScreen() {
  const insets = useSafeAreaInsets();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [showMap, setShowMap] = useState(false);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>("pending");
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [deliveredCourierId, setDeliveredCourierId] = useState<number | null>(null);

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const alertShownRef = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 80,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Sipariş durumu polling
  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const checkStatus = async () => {
      if (cancelled) return;
      try {
        const res = await fetch(`${API_BASE}/api/orders/${orderId}/courier-location`);
        if (!res.ok) return;
        const data = await res.json();
        const status: OrderStatus = data.status ?? "unknown";

        if (!cancelled) setOrderStatus(status);

        if (status === "rejected" && !alertShownRef.current) {
          alertShownRef.current = true;
          const reason = data.rejectionReason ?? "Restoran tarafından iptal edildi.";
          if (!cancelled) setRejectionReason(reason);
          playAlertSound();
          // Sarsma animasyonu
          Animated.sequence([
            Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 8, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
            Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
          ]).start();
          if (interval) { clearInterval(interval); interval = null; }
        }

        if (status === "delivered") {
          if (interval) { clearInterval(interval); interval = null; }
          if (!cancelled && data.courierId) setDeliveredCourierId(data.courierId);
        }
      } catch {}
    };

    checkStatus();
    interval = setInterval(checkStatus, 10000);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [orderId]);

  const isRejected = orderStatus === "rejected";
  const isDelivered = orderStatus === "delivered";

  const trackingUrl = Platform.OS === "web" && typeof window !== "undefined"
    ? `${window.location.origin}/courier-track.html?orderId=${orderId}&apiBase=${encodeURIComponent(API_BASE)}`
    : null;

  return (
    <View
      style={[
        styles.container,
        isRejected && styles.containerRejected,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View style={styles.content}>
        <Animated.View
          style={[
            styles.iconWrap,
            isRejected && styles.iconWrapRejected,
            isDelivered && styles.iconWrapDelivered,
            { transform: [{ scale: scaleAnim }, { translateX: shakeAnim }] },
          ]}
        >
          {isRejected ? (
            <Feather name="x-circle" size={72} color="#E53935" />
          ) : isDelivered ? (
            <Feather name="package" size={72} color={C.success} />
          ) : (
            <Feather name="check-circle" size={72} color={C.success} />
          )}
        </Animated.View>

        <Animated.View style={{ opacity: opacityAnim, alignItems: "center", gap: 12 }}>
          <Text style={[styles.title, isRejected && styles.titleRejected]}>
            {isRejected ? "Siparişiniz İptal Edildi" : isDelivered ? "Siparişiniz Teslim Edildi!" : "Siparişiniz Alındı!"}
          </Text>

          {isRejected && rejectionReason ? (
            <View style={styles.rejectionCard}>
              <View style={styles.rejectionHeader}>
                <Feather name="alert-circle" size={18} color="#E53935" />
                <Text style={styles.rejectionTitle}>İptal Sebebi</Text>
              </View>
              <Text style={styles.rejectionReason}>{rejectionReason}</Text>
              <Text style={styles.rejectionNote}>
                Yeni bir sipariş vermek veya bizimle iletişime geçmek için ana sayfaya dönebilirsiniz.
              </Text>
            </View>
          ) : (
            <Text style={styles.subtitle}>
              {isDelivered
                ? "Siparişiniz teslim edildi. Afiyet olsun!"
                : "Siparişiniz hazırlanmaya başlandı. Kısa süre içinde kapınızda olacak."}
            </Text>
          )}

          {orderId && (
            <View style={[styles.orderIdBadge, isRejected && styles.orderIdBadgeRejected]}>
              <Text style={styles.orderIdLabel}>Sipariş No</Text>
              <Text style={[styles.orderIdValue, isRejected && styles.orderIdValueRejected]}>#{orderId}</Text>
            </View>
          )}

          {!isRejected && (() => {
            const currentIdx = STEP_INDEX[orderStatus] ?? 0;
            return (
              <View style={styles.stepTracker}>
                {STEPS.map((step, idx) => {
                  const isDone = idx < currentIdx;
                  const isActive = idx === currentIdx;
                  return (
                    <View key={step.key} style={styles.stepCol}>
                      <View style={styles.stepRow}>
                        {idx > 0 && (
                          <View style={[styles.stepLine, (isDone || isActive) && styles.stepLineDone]} />
                        )}
                        <View style={[
                          styles.stepCircle,
                          isDone && styles.stepCircleDone,
                          isActive && styles.stepCircleActive,
                        ]}>
                          <Feather
                            name={isDone ? "check" : step.icon}
                            size={14}
                            color={isDone || isActive ? "#fff" : C.textMuted}
                          />
                        </View>
                        {idx < STEPS.length - 1 && (
                          <View style={[styles.stepLine, isDone && styles.stepLineDone]} />
                        )}
                      </View>
                      <Text style={[
                        styles.stepLabel,
                        isDone && styles.stepLabelDone,
                        isActive && styles.stepLabelActive,
                      ]}>{step.label}</Text>
                    </View>
                  );
                })}
              </View>
            );
          })()}

          {orderId && !isRejected && (
            <Pressable
              style={({ pressed }) => [styles.trackBtn, { opacity: pressed ? 0.85 : 1 }]}
              onPress={() => setShowMap(true)}
            >
              <Text style={styles.trackBtnIcon}>🛵</Text>
              <Text style={styles.trackBtnText}>Siparişim Nerede?</Text>
            </Pressable>
          )}
        </Animated.View>
      </View>

      <View style={styles.actions}>
        {isDelivered && (
          <Pressable
            style={({ pressed }) => [styles.rateBtn, { opacity: pressed ? 0.88 : 1 }]}
            onPress={() => router.push({
              pathname: "/rate-restaurant",
              params: {
                orderId: orderId ?? "",
                courierId: deliveredCourierId ? String(deliveredCourierId) : "",
              },
            })}
          >
            <Text style={styles.rateBtnText}>⭐ Değerlendirme Yap</Text>
          </Pressable>
        )}
        <Pressable
          style={({ pressed }) => [
            styles.homeBtn,
            isRejected && styles.homeBtnRejected,
            { opacity: pressed ? 0.9 : 1 },
          ]}
          onPress={() => router.replace("/")}
        >
          <Feather name="home" size={20} color="#fff" />
          <Text style={styles.homeBtnText}>
            {isRejected ? "Yeni Sipariş Ver" : "Ana Sayfaya Dön"}
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={showMap}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowMap(false)}
      >
        <View style={[styles.modalContainer, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Kurye Takibi</Text>
            <Pressable onPress={() => setShowMap(false)} style={styles.closeBtn}>
              <Feather name="x" size={22} color={C.text} />
            </Pressable>
          </View>

          <View style={styles.mapWrapper}>
            {Platform.OS === "web" && trackingUrl
              ? createElement("iframe", {
                  src: trackingUrl,
                  style: { width: "100%", height: "100%", border: "none" },
                  allow: "geolocation",
                })
              : NativeWebView
                ? (
                  <NativeWebView
                    source={{ html: getCourierMapHtml(String(orderId), API_BASE) }}
                    style={{ flex: 1 }}
                    javaScriptEnabled
                    domStorageEnabled
                    originWhitelist={["*"]}
                    mixedContentMode="always"
                  />
                )
                : (
                  <View style={styles.noMapContainer}>
                    <Text style={styles.noMapIcon}>🗺️</Text>
                    <Text style={styles.noMapText}>Harita yüklenemedi.</Text>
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
  container: {
    flex: 1,
    backgroundColor: C.background,
    justifyContent: "space-between",
  },
  containerRejected: {
    backgroundColor: "#FFF5F5",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 32,
  },
  iconWrap: {
    width: 128,
    height: 128,
    borderRadius: 64,
    backgroundColor: `${C.success}15`,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrapRejected: {
    backgroundColor: "#FFEBEE",
  },
  iconWrapDelivered: {
    backgroundColor: `${C.success}20`,
  },
  title: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: C.text,
    textAlign: "center",
  },
  titleRejected: {
    color: "#E53935",
  },
  subtitle: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
    lineHeight: 22,
  },
  rejectionCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#FFCDD2",
    padding: 20,
    width: "100%",
    gap: 10,
    shadowColor: "#E53935",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  rejectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  rejectionTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#E53935",
  },
  rejectionReason: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#B71C1C",
    lineHeight: 24,
  },
  rejectionNote: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    lineHeight: 20,
    marginTop: 4,
  },
  orderIdBadge: {
    backgroundColor: C.backgroundTertiary,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 4,
    marginTop: 8,
  },
  orderIdBadgeRejected: {
    backgroundColor: "#FFEBEE",
  },
  orderIdLabel: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  orderIdValue: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  orderIdValueRejected: {
    color: "#E53935",
  },
  infoRow: {
    flexDirection: "row",
    backgroundColor: C.backgroundSecondary,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    marginTop: 8,
  },
  infoItem: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  infoDivider: {
    width: 1,
    backgroundColor: C.border,
    marginHorizontal: 12,
  },
  infoText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
  },
  infoValue: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    color: C.text,
  },
  stepTracker: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "center",
    width: "100%",
    marginTop: 12,
    marginBottom: 4,
  },
  stepCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: C.border,
  },
  stepLineDone: {
    backgroundColor: C.success,
  },
  stepCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: C.backgroundSecondary,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleActive: {
    backgroundColor: C.tint,
    borderColor: C.tint,
  },
  stepCircleDone: {
    backgroundColor: C.success,
    borderColor: C.success,
  },
  stepLabel: {
    fontSize: 9,
    fontFamily: "Inter_400Regular",
    color: C.textMuted,
    textAlign: "center",
  },
  stepLabelActive: {
    fontFamily: "Inter_700Bold",
    color: C.tint,
  },
  stepLabelDone: {
    color: C.success,
  },
  trackBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFF3EE",
    borderWidth: 1.5,
    borderColor: C.tint,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 28,
    marginTop: 4,
    width: "100%",
  },
  trackBtnIcon: {
    fontSize: 20,
  },
  trackBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: C.tint,
  },
  actions: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  rateBtn: {
    backgroundColor: "#FFF8E1",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#FFA000",
  },
  rateBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#E65100",
  },
  homeBtn: {
    backgroundColor: C.tint,
    borderRadius: 14,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: C.tint,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  homeBtnRejected: {
    backgroundColor: "#E53935",
    shadowColor: "#E53935",
  },
  homeBtnText: {
    color: "#fff",
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: C.background,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: C.text,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.backgroundSecondary,
    alignItems: "center",
    justifyContent: "center",
  },
  mapWrapper: {
    flex: 1,
  },
  noMapContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 32,
  },
  noMapIcon: {
    fontSize: 48,
  },
  noMapText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    color: C.textSecondary,
    textAlign: "center",
  },
});
