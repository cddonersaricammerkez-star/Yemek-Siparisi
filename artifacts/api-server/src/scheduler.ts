import { db, restaurantsTable, workingHoursTable, ordersTable } from "@workspace/db";
import { eq, and, lt } from "drizzle-orm";
import { logger } from "./lib/logger";

const RESTAURANT_ID = 3;

const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

type DayHours = {
  dayOfWeek: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
};

function toIstanbul(utc: Date): Date {
  return new Date(utc.getTime() + ISTANBUL_OFFSET_MS);
}

function getCurrentMinutes(utc: Date): number {
  const ist = toIstanbul(utc);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

function getTodayDayIndex(utc: Date): number {
  const ist = toIstanbul(utc);
  const jsDay = ist.getUTCDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function isWithinWorkingHours(todayHours: DayHours | undefined, utcNow: Date): boolean {
  if (!todayHours || !todayHours.isOpen) return false;
  const nowMin = getCurrentMinutes(utcNow);
  return nowMin >= timeToMinutes(todayHours.openTime) && nowMin < timeToMinutes(todayHours.closeTime);
}

function getNextOpenDatetime(hours: DayHours[], utcFrom: Date): Date {
  const istFrom = toIstanbul(utcFrom);

  // Önce bugün hâlâ açılma saati kaldı mı kontrol et
  const todayJsDay = istFrom.getUTCDay();
  const todayIdx = todayJsDay === 0 ? 6 : todayJsDay - 1;
  const todayHours = hours.find(h => h.dayOfWeek === todayIdx);
  if (todayHours?.isOpen) {
    const [openH, openM] = todayHours.openTime.split(":").map(Number);
    const istTodayMidnight = new Date(istFrom);
    istTodayMidnight.setUTCHours(0, 0, 0, 0);
    const istTodayOpen = new Date(istTodayMidnight.getTime() + (openH * 60 + openM) * 60 * 1000);
    if (istTodayOpen > istFrom) {
      return new Date(istTodayOpen.getTime() - ISTANBUL_OFFSET_MS);
    }
  }

  // Bugün açılma saati geçmiş ya da bugün kapalı — sonraki güne bak
  for (let i = 1; i <= 7; i++) {
    const istCandidate = new Date(istFrom);
    istCandidate.setUTCDate(istFrom.getUTCDate() + i);
    istCandidate.setUTCHours(0, 0, 0, 0);

    const jsDay = istCandidate.getUTCDay();
    const idx = jsDay === 0 ? 6 : jsDay - 1;
    const dayHours = hours.find(h => h.dayOfWeek === idx);

    if (dayHours?.isOpen) {
      const [openH, openM] = dayHours.openTime.split(":").map(Number);
      const istOpen = new Date(istCandidate.getTime() + (openH * 60 + openM) * 60 * 1000);
      return new Date(istOpen.getTime() - ISTANBUL_OFFSET_MS);
    }
  }

  return new Date(utcFrom.getTime() + 24 * 60 * 60 * 1000);
}

async function tick() {
  try {
    const [restaurant] = await db
      .select({
        isOpen: restaurantsTable.isOpen,
        closedUntil: restaurantsTable.closedUntil,
        schedulerOverride: restaurantsTable.schedulerOverride,
      })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID));

    if (!restaurant) return;

    const hours = await db
      .select()
      .from(workingHoursTable)
      .orderBy(workingHoursTable.dayOfWeek);

    if (hours.length === 0) return;

    const utcNow = new Date();
    const todayIdx = getTodayDayIndex(utcNow);
    const todayHours = hours.find(h => h.dayOfWeek === todayIdx);
    const withinHours = isWithinWorkingHours(todayHours, utcNow);

    const istNow = toIstanbul(utcNow);
    const timeStr = `${String(istNow.getUTCHours()).padStart(2, "0")}:${String(istNow.getUTCMinutes()).padStart(2, "0")}`;

    if (restaurant.isOpen) {
      if (!withinHours && !restaurant.schedulerOverride) {
        const nextOpen = getNextOpenDatetime(hours, utcNow);
        await db
          .update(restaurantsTable)
          .set({ isOpen: false, closedUntil: nextOpen, schedulerOverride: false })
          .where(eq(restaurantsTable.id, RESTAURANT_ID));
        logger.info(
          { istanbulTime: timeStr, nextOpen: nextOpen.toISOString() },
          "[Scheduler] Çalışma saati sona erdi — restoran otomatik kapatıldı"
        );
      }
    } else {
      const closedUntil = restaurant.closedUntil;
      if (closedUntil && new Date(closedUntil) <= utcNow && withinHours) {
        await db
          .update(restaurantsTable)
          .set({ isOpen: true, closedUntil: null })
          .where(eq(restaurantsTable.id, RESTAURANT_ID));
        logger.info(
          { istanbulTime: timeStr },
          "[Scheduler] Çalışma saati başladı — restoran otomatik açıldı"
        );
      }
    }
  } catch (err) {
    logger.error({ err }, "[Scheduler] Hata");
  }
}

async function autoApproveTick() {
  try {
    const [restaurant] = await db
      .select({ autoApprove: restaurantsTable.autoApprove })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID));

    if (!restaurant?.autoApprove) return;

    const threshold = new Date(Date.now() - 3000);

    const pending = await db
      .select({ id: ordersTable.id })
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.restaurantId, RESTAURANT_ID),
          eq(ordersTable.status, "pending"),
          lt(ordersTable.createdAt, threshold)
        )
      );

    if (pending.length === 0) return;

    for (const order of pending) {
      await db
        .update(ordersTable)
        .set({
          status: "preparing",
          estimatedDeliveryMinutes: 30,
          adminUpdated: true,
          autoApproved: true,
          acceptedAt: new Date(),
        })
        .where(eq(ordersTable.id, order.id));
      logger.info({ orderId: order.id }, "[Scheduler] Otomatik onay: sipariş onaylandı");
    }
  } catch (err) {
    logger.error({ err }, "[Scheduler] Otomatik onay hatası");
  }
}

export function startScheduler() {
  tick();
  setInterval(tick, 60 * 1000);
  autoApproveTick();
  setInterval(autoApproveTick, 5000);
  logger.info("[Scheduler] Çalışma saati takibi başlatıldı (UTC+3 İstanbul, her dakika kontrol)");
}
