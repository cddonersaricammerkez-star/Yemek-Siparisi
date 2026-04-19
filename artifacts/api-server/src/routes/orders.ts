import { Router, type IRouter } from "express";
import { db, ordersTable, restaurantsTable, couriersTable, courierLocationsTable, commissionRatesTable } from "@workspace/db";
import { eq, desc, and, gte, lt, lte, asc, sql, isNull, or } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const orderItemSchema = z.object({
  menuItemId: z.number().int().nullable().optional(),
  quantity: z.number().int().min(1),
  name: z.string(),
  price: z.number().positive(),
  note: z.string().optional(),
  options: z.array(z.string()).optional(),
});

const createOrderSchema = z.object({
  phoneNumber: z.string().optional().default(""),
  restaurantId: z.number().int(),
  items: z.array(orderItemSchema).min(1),
  deliveryAddress: z.string().optional().default(""),
  note: z.string().nullable().optional(),
  paymentMethod: z.enum(["cash", "card", "online"]),
  totalPrice: z.number().positive(),
  scheduledDeliveryTime: z.string().nullable().optional(),
  orderType: z.enum(["delivery", "salon", "counter"]).optional().default("delivery"),
  tableNumber: z.number().int().min(1).max(50).optional(),
});

const orderWithItemsSelect = {
  id: ordersTable.id,
  dailyNumber: ordersTable.dailyNumber,
  monthlyNumber: ordersTable.monthlyNumber,
  phoneNumber: ordersTable.phoneNumber,
  restaurantId: ordersTable.restaurantId,
  restaurantName: restaurantsTable.name,
  courierId: ordersTable.courierId,
  items: ordersTable.items,
  deliveryAddress: ordersTable.deliveryAddress,
  note: ordersTable.note,
  paymentMethod: ordersTable.paymentMethod,
  totalPrice: ordersTable.totalPrice,
  status: ordersTable.status,
  rejectionReason: ordersTable.rejectionReason,
  adminUpdated: ordersTable.adminUpdated,
  courierRejectionReason: ordersTable.courierRejectionReason,
  courierRejectedAt: ordersTable.courierRejectedAt,
  pendingCourierRejection: ordersTable.pendingCourierRejection,
  estimatedDeliveryMinutes: ordersTable.estimatedDeliveryMinutes,
  discountPercent: ordersTable.discountPercent,
  acceptedAt: ordersTable.acceptedAt,
  departedAt: ordersTable.departedAt,
  deliveredAt: ordersTable.deliveredAt,
  rejectedAt: ordersTable.rejectedAt,
  createdAt: ordersTable.createdAt,
  orderType: ordersTable.orderType,
  tableNumber: ordersTable.tableNumber,
  salonZone: ordersTable.salonZone,
  waiterName: ordersTable.waiterName,
  courierName: ordersTable.courierName,
  scheduledDeliveryTime: ordersTable.scheduledDeliveryTime,
};

// UTC+3 İstanbul — sabit offset, DST yok
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

// Şu anki İstanbul tarihini "YYYY-MM-DD" formatında döndürür
function todayIstanbul(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + ISTANBUL_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// "YYYY-MM-DD" (İstanbul yerel tarihi) için UTC start/end döndürür
function dayRange(dateStr: string): { start: Date; end: Date } {
  const [y, m, d] = dateStr.split("-").map(Number);
  // İstanbul'da o günün başlangıcı = UTC midnight - 3 saat
  const startMs = Date.UTC(y, m - 1, d, 0, 0, 0) - ISTANBUL_OFFSET_MS;
  return { start: new Date(startMs), end: new Date(startMs + 24 * 60 * 60 * 1000) };
}

// İstanbul'da şu anki ay için UTC başlangıç/bitiş döndürür
function monthRange(): { start: Date; end: Date } {
  const now = new Date();
  const ist = new Date(now.getTime() + ISTANBUL_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth(); // 0-indexed
  // Ayın ilk günü Istanbul gece yarısı = UTC - 3 saat
  const startMs = Date.UTC(y, m, 1, 0, 0, 0) - ISTANBUL_OFFSET_MS;
  const endMs = Date.UTC(y, m + 1, 1, 0, 0, 0) - ISTANBUL_OFFSET_MS;
  return { start: new Date(startMs), end: new Date(endMs) };
}

// Bu ay için benzersiz 4 haneli karışık sipariş numarası üretir (her ay sıfırlanır)
async function nextMonthlyNumber(): Promise<number> {
  const { start, end } = monthRange();
  const existing = await db
    .select({ num: ordersTable.monthlyNumber })
    .from(ordersTable)
    .where(and(gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end)));
  const usedNums = new Set(existing.map(r => r.num));
  for (let i = 0; i < 100; i++) {
    const candidate = Math.floor(1000 + Math.random() * 9000); // 1000–9999
    if (!usedNums.has(candidate)) return candidate;
  }
  throw new Error("Bu ay için benzersiz sipariş numarası üretilemedi");
}

router.post("/orders", async (req, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz sipariş verisi" });
      return;
    }

    const data = parsed.data;
    const { start, end } = dayRange(todayIstanbul());

    const [countResult] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(ordersTable)
      .where(and(gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end)));

    const dailyNumber = Number(countResult?.count ?? 0) + 1;
    const monthlyNumber = await nextMonthlyNumber();

    const [order] = await db
      .insert(ordersTable)
      .values({
        dailyNumber,
        monthlyNumber,
        phoneNumber: data.phoneNumber,
        restaurantId: data.restaurantId,
        items: data.items,
        deliveryAddress: data.deliveryAddress ?? "",
        note: data.note ?? null,
        paymentMethod: data.paymentMethod,
        totalPrice: data.totalPrice,
        status: "pending",
        orderType: data.orderType ?? "delivery",
        tableNumber: data.tableNumber ?? null,
        scheduledDeliveryTime: data.scheduledDeliveryTime ?? null,
      })
      .returning();

    res.status(201).json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── SUPER-REPORT (sadece administrator panel erişebilir) ────────────────────
// GET /api/orders/super-report?period=today|week|month|year|all&restaurantId=X
router.get("/orders/super-report", async (req, res) => {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const period = (req.query.period as string) || "today";
    const restaurantIdParam = req.query.restaurantId ? parseInt(req.query.restaurantId as string) : null;
    const dateFromParam = req.query.dateFrom as string | undefined; // "YYYY-MM-DD"
    const dateToParam   = req.query.dateTo   as string | undefined; // "YYYY-MM-DD" (dahil)

    // Dönem aralığı
    let dateStart: Date | null = null;
    let dateEnd: Date | null = null;
    const now = new Date();
    const ist = new Date(now.getTime() + ISTANBUL_OFFSET_MS);

    if (dateFromParam && dateToParam) {
      // Özel tarih aralığı: bitiş günü dahil (o günün sonuna kadar)
      dateStart = dayRange(dateFromParam).start;
      dateEnd   = dayRange(dateToParam).end;
    } else if (period === "today") {
      const today = todayIstanbul();
      const r = dayRange(today);
      dateStart = r.start; dateEnd = r.end;
    } else if (period === "week") {
      dateStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      dateEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    } else if (period === "month") {
      const r = monthRange(); dateStart = r.start; dateEnd = r.end;
    } else if (period === "year") {
      const y = ist.getUTCFullYear();
      dateStart = new Date(Date.UTC(y, 0, 1, 0, 0, 0) - ISTANBUL_OFFSET_MS);
      dateEnd = new Date(Date.UTC(y + 1, 0, 1, 0, 0, 0) - ISTANBUL_OFFSET_MS);
    }
    // "all" → dateStart/dateEnd null, tümü

    const conditions: ReturnType<typeof and>[] = [];
    if (restaurantIdParam) conditions.push(eq(ordersTable.restaurantId, restaurantIdParam));
    if (dateStart && dateEnd) conditions.push(gte(ordersTable.createdAt, dateStart), lt(ordersTable.createdAt, dateEnd));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const orders = await db
      .select({
        id: ordersTable.id,
        dailyNumber: ordersTable.dailyNumber,
        monthlyNumber: ordersTable.monthlyNumber,
        phoneNumber: ordersTable.phoneNumber,
        restaurantId: ordersTable.restaurantId,
        restaurantName: restaurantsTable.name,
        courierId: ordersTable.courierId,
        courierName: ordersTable.courierName,
        items: ordersTable.items,
        deliveryAddress: ordersTable.deliveryAddress,
        note: ordersTable.note,
        paymentMethod: ordersTable.paymentMethod,
        totalPrice: ordersTable.totalPrice,
        status: ordersTable.status,
        rejectionReason: ordersTable.rejectionReason,
        orderType: ordersTable.orderType,
        tableNumber: ordersTable.tableNumber,
        waiterName: ordersTable.waiterName,
        acceptedAt: ordersTable.acceptedAt,
        departedAt: ordersTable.departedAt,
        deliveredAt: ordersTable.deliveredAt,
        rejectedAt: ordersTable.rejectedAt,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .where(whereClause)
      .orderBy(desc(ordersTable.createdAt));

    function calcStats(list: typeof orders) {
      const total = list.length;
      const delivered = list.filter(o => o.status === "delivered").length;
      const rejected = list.filter(o => o.status === "rejected").length;
      const active = list.filter(o => o.status !== "delivered" && o.status !== "rejected").length;
      const revenue = list.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.totalPrice), 0);
      const totalRevenue = list.reduce((s, o) => s + Number(o.totalPrice), 0);
      return { total, delivered, rejected, active, revenue: Math.round(revenue * 100) / 100, totalRevenue: Math.round(totalRevenue * 100) / 100 };
    }

    const masa      = orders.filter(o => o.orderType === "salon");
    const salonPaket = orders.filter(o => o.orderType === "counter");
    const musteriApp = orders.filter(o => o.orderType === "delivery");
    const kurye     = orders.filter(o => o.orderType === "delivery" && !!o.courierId);

    // Tüm restoranlar listesi
    const restaurants = await db.select({ id: restaurantsTable.id, name: restaurantsTable.name, authorizedName: restaurantsTable.authorizedName, tcNumber: restaurantsTable.tcNumber, taxNumber: restaurantsTable.taxNumber }).from(restaurantsTable).orderBy(restaurantsTable.name);

    res.json({
      period,
      restaurantId: restaurantIdParam,
      restaurants,
      masa:       { stats: calcStats(masa),       orders: masa },
      salonPaket: { stats: calcStats(salonPaket), orders: salonPaket },
      musteriApp: { stats: calcStats(musteriApp), orders: musteriApp },
      kurye:      { stats: calcStats(kurye),      orders: kurye },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/orders/counter?date=YYYY-MM-DD|all (default: today) — paket sayacı geçmiş kayıtları
router.get("/orders/counter", async (req, res) => {
  try {
    const dateParam = req.query.date as string | undefined;
    const restaurantId = parseInt((req.query.restaurantId as string) || "3");

    let whereClause;
    if (dateParam === "all") {
      whereClause = eq(ordersTable.orderType, "counter");
    } else {
      const dateStr = dateParam || todayIstanbul();
      const { start, end } = dayRange(dateStr);
      whereClause = and(
        eq(ordersTable.orderType, "counter"),
        eq(ordersTable.restaurantId, restaurantId),
        gte(ordersTable.createdAt, start),
        lt(ordersTable.createdAt, end)
      );
    }

    const orders = await db
      .select({
        id: ordersTable.id,
        phoneNumber: ordersTable.phoneNumber,
        items: ordersTable.items,
        deliveryAddress: ordersTable.deliveryAddress,
        note: ordersTable.note,
        paymentMethod: ordersTable.paymentMethod,
        totalPrice: ordersTable.totalPrice,
        createdAt: ordersTable.createdAt,
        restaurantId: ordersTable.restaurantId,
      })
      .from(ordersTable)
      .where(whereClause)
      .orderBy(desc(ordersTable.createdAt));

    res.json(orders);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/orders/admin?date=YYYY-MM-DD (default: today)
router.get("/orders/admin", async (req, res) => {
  try {
    const dateParam = req.query.date as string | undefined;
    const restaurantIdParam = req.query.restaurantId ? parseInt(req.query.restaurantId as string) : null;

    let dateClause;
    if (dateParam === "all") {
      dateClause = undefined;
    } else {
      const dateStr = dateParam || todayIstanbul();
      const { start, end } = dayRange(dateStr);
      dateClause = and(gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end));
    }

    const restaurantClause = restaurantIdParam
      ? eq(ordersTable.restaurantId, restaurantIdParam)
      : undefined;

    const whereClause = dateClause && restaurantClause
      ? and(dateClause, restaurantClause)
      : dateClause ?? restaurantClause;

    const orders = await db
      .select({
        ...orderWithItemsSelect,
        courierFirstName: couriersTable.firstName,
        courierLastName: couriersTable.lastName,
        courierPhone: couriersTable.phone,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .leftJoin(couriersTable, eq(ordersTable.courierId, couriersTable.id))
      .where(whereClause)
      .orderBy(desc(ordersTable.createdAt));

    res.json(orders);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/orders/admin/days — list of past days with order counts
router.get("/orders/admin/days", async (_req, res) => {
  try {
    const rows = await db.execute(sql`
      SELECT
        DATE(created_at AT TIME ZONE 'Europe/Istanbul') AS date,
        COUNT(*) AS total,
        SUM(total_price) AS revenue
      FROM orders
      WHERE restaurant_id = 3
      GROUP BY DATE(created_at AT TIME ZONE 'Europe/Istanbul')
      ORDER BY date DESC
    `);
    res.json(rows.rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/orders/history", async (req, res) => {
  try {
    const phone = req.query.phone as string;
    if (!phone) {
      res.status(400).json({ error: "Telefon numarası gerekli" });
      return;
    }
    const orders = await db
      .select({
        ...orderWithItemsSelect,
        courierFirstName: couriersTable.firstName,
        courierLastName: couriersTable.lastName,
        courierPhone: couriersTable.phone,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .leftJoin(couriersTable, eq(ordersTable.courierId, couriersTable.id))
      .where(eq(ordersTable.phoneNumber, phone))
      .orderBy(desc(ordersTable.createdAt));
    res.json(orders);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/orders/customer-stats?restaurantId=3&days=30
router.get("/orders/customer-stats", async (req, res) => {
  try {
    const restaurantId = parseInt((req.query.restaurantId as string) || "3");
    const days = parseInt((req.query.days as string) || "30");
    const since = new Date();
    since.setDate(since.getDate() - days);
    const sinceStr = since.toISOString();

    const rows = await db.execute(sql`
      SELECT
        phone_number AS "phoneNumber",
        CAST(COUNT(*) AS INT) AS "orderCount",
        TO_CHAR(MAX(created_at), 'YYYY-MM-DD') AS "lastOrderDate"
      FROM orders
      WHERE restaurant_id = ${restaurantId}
        AND created_at >= ${sinceStr}::timestamptz
        AND phone_number IS NOT NULL
        AND phone_number != ''
        AND order_type != 'salon'
      GROUP BY phone_number
      ORDER BY COUNT(*) DESC
    `);

    res.json(rows.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/orders/accounting?restaurantId=X&dateFrom=YYYY-MM-DD&dateTo=YYYY-MM-DD
// Her gün için: sistem bedeli (50 TL, sipariş olan günler) + komisyon (5 TL × teslim edilen uygulama siparişi)
router.get("/orders/accounting", async (req, res) => {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const restaurantId = req.query.restaurantId ? parseInt(req.query.restaurantId as string) : null;
    const dateFromStr = (req.query.dateFrom as string) || todayIstanbul();
    const dateToStr   = (req.query.dateTo   as string) || todayIstanbul();

    const { start } = dayRange(dateFromStr);
    const { end }   = dayRange(dateToStr);

    // Tüm komisyon tarihçesini yükle (eskiden yeniye) — global + restoran bazlı
    const rateHistory = await db
      .select()
      .from(commissionRatesTable)
      .orderBy(asc(commissionRatesTable.effectiveFrom), asc(commissionRatesTable.createdAt));

    // Bir gün + restoran için geçerli tarifeyi bul
    // Önce restoran özeli aranır, bulunamazsa global (restaurantId=null) kullanılır
    function rateForDay(date: string, rId: number): { dailyFee: number; commissionPerOrder: number } {
      const FALLBACK = { dailyFee: 50, commissionPerOrder: 5 };
      // Restoran bazlı (yüksek öncelik)
      let specific: typeof rateHistory[0] | null = null;
      for (const r of rateHistory) {
        if (r.restaurantId === rId && r.effectiveFrom <= date) specific = r;
      }
      if (specific) return { dailyFee: specific.dailyFee, commissionPerOrder: specific.commissionPerOrder };
      // Global (restaurantId null)
      let global: typeof rateHistory[0] | null = null;
      for (const r of rateHistory) {
        if (r.restaurantId === null && r.effectiveFrom <= date) global = r;
      }
      if (global) return { dailyFee: global.dailyFee, commissionPerOrder: global.commissionPerOrder };
      return FALLBACK;
    }

    const conditions: any[] = [gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end)];
    if (restaurantId) conditions.push(eq(ordersTable.restaurantId, restaurantId));

    const orders = await db
      .select({
        id: ordersTable.id,
        restaurantId: ordersTable.restaurantId,
        restaurantName: restaurantsTable.name,
        orderType: ordersTable.orderType,
        status: ordersTable.status,
        totalPrice: ordersTable.totalPrice,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .where(and(...conditions))
      .orderBy(ordersTable.createdAt);

    function accDateRange(from: string, to: string): string[] {
      const days: string[] = [];
      const cur = new Date(dayRange(from).start.getTime() + ISTANBUL_OFFSET_MS);
      const last = new Date(dayRange(to).start.getTime() + ISTANBUL_OFFSET_MS);
      while (cur <= last) {
        const y = cur.getUTCFullYear();
        const m = String(cur.getUTCMonth() + 1).padStart(2, "0");
        const d = String(cur.getUTCDate()).padStart(2, "0");
        days.push(`${y}-${m}-${d}`);
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      return days;
    }

    function orderDay(createdAt: Date): string {
      const ist = new Date(createdAt.getTime() + ISTANBUL_OFFSET_MS);
      return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, "0")}-${String(ist.getUTCDate()).padStart(2, "0")}`;
    }

    const restaurantMap: Record<number, { name: string; dayMap: Record<string, { allOrders: number; deliveredApp: number }> }> = {};
    for (const o of orders) {
      if (!restaurantMap[o.restaurantId]) {
        restaurantMap[o.restaurantId] = { name: o.restaurantName, dayMap: {} };
      }
      const day = orderDay(o.createdAt);
      const rm = restaurantMap[o.restaurantId];
      if (!rm.dayMap[day]) rm.dayMap[day] = { allOrders: 0, deliveredApp: 0 };
      rm.dayMap[day].allOrders++;
      if (o.orderType === "delivery" && o.status === "delivered") {
        rm.dayMap[day].deliveredApp++;
      }
    }

    const days = accDateRange(dateFromStr, dateToStr);

    const allRestaurants = await db
      .select({ id: restaurantsTable.id, name: restaurantsTable.name })
      .from(restaurantsTable)
      .orderBy(restaurantsTable.name);

    const restaurantIds2 = restaurantId
      ? [restaurantId]
      : allRestaurants.map(r => r.id);

    const result: any[] = [];
    for (const rId of restaurantIds2) {
      const rm = restaurantMap[rId];
      const name = rm?.name ?? allRestaurants.find(r => r.id === rId)?.name ?? String(rId);
      const rows = days.map(date => {
        const { dailyFee, commissionPerOrder } = rateForDay(date, rId);
        const dm = rm?.dayMap[date];
        const active = !!(dm && dm.allOrders > 0);
        const deliveredApp = dm?.deliveredApp ?? 0;
        const systemFee = active ? dailyFee : 0;
        const commission = deliveredApp * commissionPerOrder;
        return { date, active, allOrders: dm?.allOrders ?? 0, deliveredApp, systemFee, commission, dayTotal: systemFee + commission, dailyFee, commissionPerOrder };
      });
      const totalSystemFee  = rows.reduce((s, r) => s + r.systemFee, 0);
      const totalCommission = rows.reduce((s, r) => s + r.commission, 0);
      result.push({ restaurantId: rId, restaurantName: name, rows, totalSystemFee, totalCommission, grandTotal: totalSystemFee + totalCommission, activeDays: rows.filter(r => r.active).length });
    }

    // Aktif tarife (bugün için geçerli, ilk restoran ya da global)
    const todayStr2 = todayIstanbul();
    const firstRId = restaurantId ?? (restaurantIds2[0] ?? 0);
    const activeRate = rateForDay(todayStr2, firstRId);

    res.json({ dateFrom: dateFromStr, dateTo: dateToStr, dailyFee: activeRate.dailyFee, commissionPerOrder: activeRate.commissionPerOrder, restaurants: result });
  } catch (e: any) {
    console.error("[accounting]", e?.message, e?.stack);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Günlük kurye km özeti (admin panel) — /orders/:id'den ÖNCE olmalı
router.get("/orders/courier-km-daily", async (req, res) => {
  try {
    const dateStr = (req.query.date as string) || todayIstanbul();
    const { start, end } = dayRange(dateStr);

    const rows = await db
      .select({
        courierId: ordersTable.courierId,
        courierName: ordersTable.courierName,
        deliveryKm: ordersTable.deliveryKm,
        id: ordersTable.id,
      })
      .from(ordersTable)
      .where(
        and(
          gte(ordersTable.createdAt, start),
          lt(ordersTable.createdAt, end),
          eq(ordersTable.status, "delivered"),
        )
      );

    const byCourier: Record<number, { courierId: number; courierName: string; totalKm: number; orderCount: number; orders: { id: number; km: number | null }[] }> = {};
    for (const o of rows) {
      if (!o.courierId) continue;
      if (!byCourier[o.courierId]) {
        byCourier[o.courierId] = { courierId: o.courierId, courierName: o.courierName ?? "Bilinmiyor", totalKm: 0, orderCount: 0, orders: [] };
      }
      byCourier[o.courierId].orderCount++;
      byCourier[o.courierId].totalKm += o.deliveryKm ?? 0;
      byCourier[o.courierId].orders.push({ id: o.id, km: o.deliveryKm ?? null });
    }

    res.json(Object.values(byCourier).sort((a, b) => b.totalKm - a.totalKm));
  } catch (e) {
    console.error("courier-km-daily error:", e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/orders/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [order] = await db
      .select({
        ...orderWithItemsSelect,
        courierFirstName: couriersTable.firstName,
        courierLastName: couriersTable.lastName,
        courierPhone: couriersTable.phone,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .leftJoin(couriersTable, eq(ordersTable.courierId, couriersTable.id))
      .where(eq(ordersTable.id, id));
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/orders/:id/courier-location", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [order] = await db
      .select({
        courierId: ordersTable.courierId,
        status: ordersTable.status,
        rejectionReason: ordersTable.rejectionReason,
      })
      .from(ordersTable)
      .where(eq(ordersTable.id, id));
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    // Teslim edilen veya reddedilen siparişler için erken dön (konum gerekmez)
    if (order.status === "delivered" || order.status === "rejected") {
      res.json({
        available: false,
        status: order.status,
        courierId: order.courierId ?? null,
        rejectionReason: order.rejectionReason ?? null,
      });
      return;
    }
    if (!order.courierId) {
      res.json({ available: false, status: order.status, reason: "Henüz kurye atanmadı" });
      return;
    }
    const [loc] = await db
      .select({
        lat: courierLocationsTable.lat,
        lng: courierLocationsTable.lng,
        accuracy: courierLocationsTable.accuracy,
        updatedAt: courierLocationsTable.updatedAt,
        firstName: couriersTable.firstName,
        lastName: couriersTable.lastName,
      })
      .from(courierLocationsTable)
      .leftJoin(couriersTable, eq(courierLocationsTable.courierId, couriersTable.id))
      .where(eq(courierLocationsTable.courierId, order.courierId));
    if (!loc) {
      res.json({ available: false, status: order.status, reason: "Kurye konumu henüz paylaşılmadı" });
      return;
    }
    res.json({ available: true, status: order.status, ...loc });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/payment-method", async (req, res) => {
  // Yalnızca admin paneli çağırabilir
  if (req.headers["x-admin-role"] !== "true") {
    res.status(403).json({ error: "Bu işlem yalnızca yöneticiler tarafından yapılabilir" });
    return;
  }
  try {
    const id = Number(req.params.id);
    const parsed = z.object({ paymentMethod: z.enum(["cash", "card", "online"]) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz ödeme yöntemi" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ paymentMethod: parsed.data.paymentMethod })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/edit", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      deliveryAddress: z.string().min(1).optional(),
      totalPrice: z.number().positive().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const updates: Record<string, unknown> = { adminUpdated: true };
    if (parsed.data.deliveryAddress !== undefined) updates.deliveryAddress = parsed.data.deliveryAddress;
    if (parsed.data.totalPrice !== undefined) updates.totalPrice = parsed.data.totalPrice;

    const [order] = await db
      .update(ordersTable)
      .set(updates)
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Haversine mesafe hesabı (km)
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

router.patch("/orders/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      status: z.enum(["pending", "preparing", "on-the-way", "delivered", "rejected"]),
      rejectionReason: z.string().optional(),
      paymentMethod: z.enum(["cash", "card", "online"]).optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz durum" });
      return;
    }

    // Fetch current order to check orderType and courierId
    const [existing] = await db
      .select({ orderType: ordersTable.orderType, courierId: ordersTable.courierId, pickupLat: ordersTable.pickupLat, pickupLng: ordersTable.pickupLng })
      .from(ordersTable).where(eq(ordersTable.id, id));

    // Salon/QR orders: when admin approves ("preparing"), open the table directly ("salon_open")
    let finalStatus: string = parsed.data.status;
    if (parsed.data.status === "preparing" && existing?.orderType === "salon") {
      finalStatus = "salon_open";
    }

    const now = new Date();
    const timestampFields: Record<string, Date | null> = {};
    if (parsed.data.status === "preparing") timestampFields.acceptedAt = now;
    if (parsed.data.status === "on-the-way") timestampFields.departedAt = now;
    if (parsed.data.status === "delivered") timestampFields.deliveredAt = now;
    if (parsed.data.status === "rejected") timestampFields.rejectedAt = now;

    // GPS-tabanlı km hesabı
    const gpsFields: Record<string, number | null> = {};
    const courierId = existing?.courierId;
    if (courierId) {
      const [loc] = await db
        .select({ lat: courierLocationsTable.lat, lng: courierLocationsTable.lng })
        .from(courierLocationsTable)
        .where(eq(courierLocationsTable.courierId, courierId));

      if (loc) {
        if (parsed.data.status === "on-the-way") {
          // Kalkış noktasını kaydet
          gpsFields.pickupLat = loc.lat;
          gpsFields.pickupLng = loc.lng;
        } else if (parsed.data.status === "delivered") {
          // Kalkış noktasından mevcut konuma Haversine mesafesi
          const pLat = existing?.pickupLat;
          const pLng = existing?.pickupLng;
          if (pLat != null && pLng != null) {
            const km = haversineKm(pLat, pLng, loc.lat, loc.lng);
            gpsFields.deliveryKm = Math.round(km * 10) / 10; // 1 ondalık
          }
        }
      }
    }

    const [order] = await db
      .update(ordersTable)
      .set({
        status: finalStatus,
        rejectionReason: parsed.data.rejectionReason ?? null,
        ...timestampFields,
        ...gpsFields,
        ...(parsed.data.status === "delivered" && parsed.data.paymentMethod
          ? { paymentMethod: parsed.data.paymentMethod }
          : {}),
      })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/estimated-delivery", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      estimatedDeliveryMinutes: z.number().int().min(5).max(180).nullable(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ estimatedDeliveryMinutes: parsed.data.estimatedDeliveryMinutes })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin sipariş indirim yüzdesi ayarlar
router.patch("/orders/:id/set-discount", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      discountPercent: z.number().int().min(0).max(90).nullable(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ discountPercent: parsed.data.discountPercent })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye teslim km girer
router.patch("/orders/:id/delivery-km", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      deliveryKm: z.number().min(0).max(999).nullable(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ deliveryKm: parsed.data.deliveryKm })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye, sipariş numarasını yazarak paketi üstlenir
router.post("/orders/pickup-by-number", async (req, res) => {
  try {
    const parsed = z.object({
      monthlyNumber: z.number().int().positive(),
      courierId: z.number().int().positive(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }

    const { monthlyNumber, courierId } = parsed.data;
    const { start, end } = monthRange();

    // Bu ayın siparişleri içinde monthlyNumber'a göre ara
    const [order] = await db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.monthlyNumber, monthlyNumber),
          gte(ordersTable.createdAt, start),
          lt(ordersTable.createdAt, end)
        )
      );

    if (!order) {
      res.status(404).json({ error: `#${monthlyNumber} numaralı sipariş bu ay bulunamadı` });
      return;
    }

    if (order.status === "delivered" || order.status === "rejected") {
      res.status(409).json({ error: "Bu sipariş zaten tamamlanmış veya iptal edilmiş" });
      return;
    }

    if (order.courierId !== null && order.courierId !== courierId) {
      res.status(409).json({ error: "Bu sipariş başka bir kurye tarafından alınmış" });
      return;
    }

    const [courier] = await db.select().from(couriersTable).where(eq(couriersTable.id, courierId));
    const courierName = courier ? `${courier.firstName} ${courier.lastName}` : null;

    const [updated] = await db
      .update(ordersTable)
      .set({ courierId, courierName })
      .where(eq(ordersTable.id, order.id))
      .returning();

    res.json({ order: updated });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/assign-courier", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      courierId: z.number().int().nullable(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    let courierName: string | null = null;
    if (parsed.data.courierId !== null) {
      const [courier] = await db.select().from(couriersTable).where(eq(couriersTable.id, parsed.data.courierId));
      if (courier) courierName = `${courier.firstName} ${courier.lastName}`;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ courierId: parsed.data.courierId, ...(courierName !== null ? { courierName } : {}) })
      .where(eq(ordersTable.id, id))
      .returning();
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/courier-reject", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      courierId: z.number().int(),
      courierRejectionReason: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
    if (!current || current.courierId !== parsed.data.courierId) {
      res.status(403).json({ error: "Bu siparişe erişim yetkiniz yok" });
      return;
    }
    // Kurye ID'sini kaldırmıyoruz — sadece onay bekliyor olarak işaretliyoruz
    const [order] = await db
      .update(ordersTable)
      .set({
        courierRejectionReason: parsed.data.courierRejectionReason ?? null,
        courierRejectedAt: new Date(),
        pendingCourierRejection: true,
      })
      .where(eq(ordersTable.id, id))
      .returning();
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin kurye red isteğini onaylar → sipariş iptal edilir
router.patch("/orders/:id/approve-courier-rejection", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
    if (!current) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({
        status: "rejected",
        courierId: null,
        pendingCourierRejection: false,
        rejectionReason: current.courierRejectionReason ?? "Kurye talebi",
        rejectedAt: new Date(),
      })
      .where(eq(ordersTable.id, id))
      .returning();
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin kurye red isteğini reddeder → sipariş kuryede kalmaya devam eder
router.patch("/orders/:id/deny-courier-rejection", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
    if (!current) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({
        pendingCourierRejection: false,
        courierRejectionReason: null,
        courierRejectedAt: null,
      })
      .where(eq(ordersTable.id, id))
      .returning();
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye: Teslim edilmiş siparişin fiyatını bir kez değiştir
router.patch("/orders/:id/total-price", async (req, res) => {
  // Yalnızca admin paneli çağırabilir
  if (req.headers["x-admin-role"] !== "true") {
    res.status(403).json({ error: "Bu işlem yalnızca yöneticiler tarafından yapılabilir" });
    return;
  }
  try {
    const id = Number(req.params.id);
    const parsed = z.object({ totalPrice: z.number().positive() }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz fiyat" });
      return;
    }
    const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
    if (!current) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    if (current.status !== "delivered") {
      res.status(400).json({ error: "Sadece teslim edilmiş siparişlerin fiyatı değiştirilebilir" });
      return;
    }
    if (current.priceEdited) {
      res.status(400).json({ error: "Bu siparişin fiyatı zaten bir kez değiştirildi" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({ totalPrice: parsed.data.totalPrice, priceEdited: true })
      .where(eq(ordersTable.id, id))
      .returning();
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/orders/:id/add-items", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

    const bodySchema = z.object({
      items: z.array(orderItemSchema).min(1),
    });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz ürün verisi" });
      return;
    }

    const [current] = await db.select().from(ordersTable).where(eq(ordersTable.id, id));
    if (!current) {
      res.status(404).json({ error: "Sipariş bulunamadı" }); return;
    }
    if (current.status === "delivered" || current.status === "rejected") {
      res.status(400).json({ error: "Teslim edilmiş veya iptal edilmiş siparişe ürün eklenemez" }); return;
    }

    const existingItems: any[] = Array.isArray(current.items) ? current.items : [];
    const newItems = [...existingItems];

    for (const incoming of parsed.data.items) {
      const idx = newItems.findIndex((it: any) => it.menuItemId === incoming.menuItemId);
      if (idx >= 0) {
        newItems[idx] = { ...newItems[idx], quantity: newItems[idx].quantity + incoming.quantity };
      } else {
        newItems.push(incoming);
      }
    }

    const newTotal = newItems.reduce((sum: number, it: any) => sum + it.price * it.quantity, 0);

    const [updated] = await db
      .update(ordersTable)
      .set({ items: newItems, totalPrice: newTotal, adminUpdated: true })
      .where(eq(ordersTable.id, id))
      .returning();

    const [full] = await db
      .select(orderWithItemsSelect)
      .from(ordersTable)
      .leftJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .where(eq(ordersTable.id, id));

    res.json(full ?? updated);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/orders/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
    const [deleted] = await db.delete(ordersTable).where(eq(ordersTable.id, id)).returning({ id: ordersTable.id });
    if (!deleted) { res.status(404).json({ error: "Sipariş bulunamadı" }); return; }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ===================== SALON / MASA ENDPOINTLERİ =====================

const salonOrderItemSchema = z.object({
  menuItemId: z.number().int(),
  quantity: z.number().int().min(1),
  name: z.string(),
  price: z.number().positive(),
  note: z.string().optional(),
  options: z.array(z.string()).optional(),
});

// GET /api/salon/tables — tüm açık masaları getir (opsiyonel ?zone= filtresi)
router.get("/salon/tables", async (req, res) => {
  try {
    const restaurantId = parseInt((req.query.restaurantId as string) || "3");
    const zone = (req.query.zone as string) || null;
    const tables = await db
      .select(orderWithItemsSelect)
      .from(ordersTable)
      .leftJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .where(
        and(
          eq(ordersTable.restaurantId, restaurantId),
          eq(ordersTable.orderType, "salon"),
          eq(ordersTable.status, "salon_open"),
          zone ? eq(ordersTable.salonZone, zone) : undefined
        )
      )
      .orderBy(ordersTable.tableNumber);
    res.json(tables);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /api/salon/tables/:tableNumber/order — masaya sipariş ekle (oluştur ya da güncelle)
router.post("/salon/tables/:tableNumber/order", async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.tableNumber);
    if (isNaN(tableNumber) || tableNumber < 1 || tableNumber > 50) {
      res.status(400).json({ error: "Geçersiz masa numarası" }); return;
    }

    const parsed = z.object({
      restaurantId: z.number().int().default(3),
      items: z.array(salonOrderItemSchema).min(1),
      note: z.string().optional(),
      waiterName: z.string().optional(),
      salonZone: z.string().optional().default("salon"),
      mode: z.enum(["replace", "append"]).optional().default("append"),
    }).safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz sipariş verisi" }); return;
    }

    const { restaurantId, items, note, waiterName, salonZone, mode } = parsed.data;

    // Bu masa + zone için açık sipariş var mı?
    const [existing] = await db
      .select()
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.restaurantId, restaurantId),
          eq(ordersTable.orderType, "salon"),
          eq(ordersTable.status, "salon_open"),
          eq(ordersTable.tableNumber, tableNumber),
          eq(ordersTable.salonZone, salonZone)
        )
      );

    if (existing) {
      let newItems: any[];
      if (mode === "replace") {
        // Admin sync: gelen liste, tam ve güncel hali
        newItems = items;
      } else {
        // Garson ekleme: mevcut ürünlere yeni ürünleri ekle/miktarını artır
        const existingItems: any[] = Array.isArray(existing.items) ? existing.items : [];
        newItems = [...existingItems];
        for (const incoming of items) {
          const idx = newItems.findIndex((it: any) => it.menuItemId === incoming.menuItemId);
          if (idx >= 0) {
            newItems[idx] = { ...newItems[idx], quantity: newItems[idx].quantity + incoming.quantity };
          } else {
            newItems.push(incoming);
          }
        }
      }
      const newTotal = newItems.reduce((sum: number, it: any) => sum + it.price * it.quantity, 0);
      const [updated] = await db
        .update(ordersTable)
        .set({ items: newItems, totalPrice: newTotal, note: note ?? existing.note, waiterName: waiterName ?? existing.waiterName })
        .where(eq(ordersTable.id, existing.id))
        .returning();
      res.json(updated);
    } else {
      // Yeni masa siparişi oluştur
      const dailyNumber = await (async () => {
        const { start, end } = dayRange(todayIstanbul());
        const [c] = await db.select({ count: sql<number>`COUNT(*)` }).from(ordersTable)
          .where(and(gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end)));
        return Number(c?.count ?? 0) + 1;
      })();
      const monthlyNumber = await nextMonthlyNumber();
      const total = items.reduce((s, i) => s + i.price * i.quantity, 0);
      const [created] = await db
        .insert(ordersTable)
        .values({
          dailyNumber,
          monthlyNumber,
          phoneNumber: "",
          restaurantId,
          items,
          deliveryAddress: "",
          note: note ?? null,
          paymentMethod: "cash",
          totalPrice: total,
          status: "salon_open",
          orderType: "salon",
          tableNumber,
          salonZone,
          waiterName: waiterName ?? null,
        })
        .returning();
      res.status(201).json(created);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PUT /api/salon/tables/:tableNumber/item — masadan ürün miktarını güncelle (0 = sil)
router.put("/salon/tables/:tableNumber/item", async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.tableNumber);
    const parsed = z.object({
      restaurantId: z.number().int().default(3),
      menuItemId: z.number().int(),
      quantity: z.number().int().min(0),
    }).safeParse(req.body);
    if (!parsed.success || isNaN(tableNumber)) {
      res.status(400).json({ error: "Geçersiz veri" }); return;
    }
    const { restaurantId, menuItemId, quantity } = parsed.data;
    const [existing] = await db.select().from(ordersTable).where(
      and(eq(ordersTable.restaurantId, restaurantId), eq(ordersTable.orderType, "salon"), eq(ordersTable.status, "salon_open"), eq(ordersTable.tableNumber, tableNumber))
    );
    if (!existing) { res.status(404).json({ error: "Açık masa siparişi bulunamadı" }); return; }
    let items: any[] = Array.isArray(existing.items) ? [...existing.items] : [];
    if (quantity === 0) {
      items = items.filter((it: any) => it.menuItemId !== menuItemId);
    } else {
      const idx = items.findIndex((it: any) => it.menuItemId === menuItemId);
      if (idx >= 0) items[idx] = { ...items[idx], quantity };
    }
    const newTotal = items.reduce((s: number, it: any) => s + it.price * it.quantity, 0);
    if (items.length === 0) {
      await db.delete(ordersTable).where(eq(ordersTable.id, existing.id));
      res.json({ deleted: true });
    } else {
      const [updated] = await db.update(ordersTable).set({ items, totalPrice: newTotal }).where(eq(ordersTable.id, existing.id)).returning();
      res.json(updated);
    }
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /api/salon/tables/:tableNumber/checkout — hesap al (masayı kapat)
router.post("/salon/tables/:tableNumber/checkout", async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.tableNumber);
    const parsed = z.object({
      restaurantId: z.number().int().default(3),
      paymentMethod: z.enum(["cash", "card", "online"]),
      salonZone: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success || isNaN(tableNumber)) {
      res.status(400).json({ error: "Geçersiz veri" }); return;
    }
    const { restaurantId, paymentMethod, salonZone } = parsed.data;
    const [existing] = await db.select().from(ordersTable).where(
      and(
        eq(ordersTable.restaurantId, restaurantId),
        eq(ordersTable.orderType, "salon"),
        eq(ordersTable.status, "salon_open"),
        eq(ordersTable.tableNumber, tableNumber),
        salonZone ? eq(ordersTable.salonZone, salonZone) : undefined
      )
    );
    if (!existing) { res.status(404).json({ error: "Açık masa siparişi bulunamadı" }); return; }
    const [closed] = await db.update(ordersTable)
      .set({ status: "delivered", paymentMethod, deliveredAt: new Date() })
      .where(eq(ordersTable.id, existing.id))
      .returning();
    res.json(closed);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /api/salon/tables/:tableNumber — masayı iptal et (siparişi sil)
router.delete("/salon/tables/:tableNumber", async (req, res) => {
  try {
    const tableNumber = parseInt(req.params.tableNumber);
    const restaurantId = parseInt((req.query.restaurantId as string) || "3");
    const zone = (req.query.zone as string) || null;
    if (isNaN(tableNumber)) { res.status(400).json({ error: "Geçersiz masa" }); return; }
    const [existing] = await db.select().from(ordersTable).where(
      and(
        eq(ordersTable.restaurantId, restaurantId),
        eq(ordersTable.orderType, "salon"),
        eq(ordersTable.status, "salon_open"),
        eq(ordersTable.tableNumber, tableNumber),
        zone ? eq(ordersTable.salonZone, zone) : undefined
      )
    );
    if (!existing) { res.status(404).json({ error: "Açık masa bulunamadı" }); return; }
    await db.delete(ordersTable).where(eq(ordersTable.id, existing.id));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/salon/history — kapatılmış masa siparişleri geçmişi
router.get("/salon/history", async (req, res) => {
  try {
    const restaurantId = parseInt((req.query.restaurantId as string) || "3");
    const dateStr = (req.query.date as string) || todayIstanbul();
    const { start, end } = dayRange(dateStr);
    const orders = await db
      .select({
        id: ordersTable.id,
        tableNumber: ordersTable.tableNumber,
        waiterName: ordersTable.waiterName,
        items: ordersTable.items,
        totalPrice: ordersTable.totalPrice,
        paymentMethod: ordersTable.paymentMethod,
        deliveredAt: ordersTable.deliveredAt,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(
        and(
          eq(ordersTable.restaurantId, restaurantId),
          eq(ordersTable.orderType, "salon"),
          eq(ordersTable.status, "delivered"),
          gte(ordersTable.deliveredAt, start),
          lt(ordersTable.deliveredAt, end)
        )
      )
      .orderBy(desc(ordersTable.deliveredAt));
    res.json(orders);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PATCH /api/salon/history/:orderId/items — ürun sil, toplamı güncelle
router.patch("/salon/history/:orderId/items", async (req, res) => {
  try {
    const orderId = parseInt(req.params.orderId);
    if (isNaN(orderId)) { res.status(400).json({ error: "Geçersiz sipariş ID" }); return; }
    const { removeItemIndex } = req.body as { removeItemIndex: number };
    if (typeof removeItemIndex !== "number") { res.status(400).json({ error: "removeItemIndex gerekli" }); return; }

    const [existing] = await db.select().from(ordersTable).where(
      and(eq(ordersTable.id, orderId), eq(ordersTable.orderType, "salon"), eq(ordersTable.status, "delivered"))
    );
    if (!existing) { res.status(404).json({ error: "Kayıt bulunamadı" }); return; }

    const items: { menuItemId: number; name: string; price: number; quantity: number; note?: string }[] =
      Array.isArray(existing.items) ? (existing.items as any[]) : [];
    if (removeItemIndex < 0 || removeItemIndex >= items.length) {
      res.status(400).json({ error: "Geçersiz ürün indeksi" }); return;
    }

    const updatedItems = items.filter((_, idx) => idx !== removeItemIndex);
    const newTotal = updatedItems.reduce((sum, item) => sum + parseFloat(String(item.price)) * item.quantity, 0);

    await db.update(ordersTable)
      .set({ items: updatedItems, totalPrice: String(newTotal) })
      .where(eq(ordersTable.id, orderId));

    res.json({ success: true, totalPrice: newTotal, items: updatedItems });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /api/orders/:orderId — super admin: herhangi aktif siparişi sil
router.delete("/:orderId", async (req, res) => {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Yetkisiz" }); return;
  }
  try {
    const orderId = parseInt(req.params.orderId);
    if (isNaN(orderId)) { res.status(400).json({ error: "Geçersiz sipariş ID" }); return; }
    const [existing] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    if (!existing) { res.status(404).json({ error: "Sipariş bulunamadı" }); return; }
    await db.delete(ordersTable).where(eq(ordersTable.id, orderId));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /api/salon/history/:orderId — kapatılmış masa siparişini kalıcı sil
router.delete("/salon/history/:orderId", async (req, res) => {
  try {
    const orderId = parseInt(req.params.orderId);
    if (isNaN(orderId)) { res.status(400).json({ error: "Geçersiz sipariş ID" }); return; }
    const [existing] = await db.select().from(ordersTable).where(
      and(eq(ordersTable.id, orderId), eq(ordersTable.orderType, "salon"), eq(ordersTable.status, "delivered"))
    );
    if (!existing) { res.status(404).json({ error: "Kayıt bulunamadı" }); return; }
    await db.delete(ordersTable).where(eq(ordersTable.id, orderId));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
