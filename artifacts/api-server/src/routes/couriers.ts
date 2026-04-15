import { Router, type IRouter } from "express";
import { db, couriersTable, ordersTable, cashCollectionsTable, cashCollectionCodesTable, courierRatingsTable, courierNotificationsTable, courierNotificationReadsTable, courierTransfersTable, courierLocationsTable, courierManualTasksTable } from "@workspace/db";
import { eq, desc, gte, lt, and } from "drizzle-orm";
import { z } from "zod";

const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

function todayIstanbul(): string {
  const now = new Date(Date.now() + ISTANBUL_OFFSET_MS);
  return now.toISOString().slice(0, 10);
}

function dayRange(dateStr: string): { start: Date; end: Date } {
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  start.setTime(start.getTime() - ISTANBUL_OFFSET_MS);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

const router: IRouter = Router();

const courierSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  phone: z.string().min(10),
  isActive: z.boolean().optional().default(true),
});

router.get("/couriers", async (_req, res) => {
  try {
    const couriers = await db
      .select()
      .from(couriersTable)
      .orderBy(desc(couriersTable.createdAt));
    res.json(couriers);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/couriers", async (req, res) => {
  try {
    const parsed = courierSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz kurye verisi" });
      return;
    }
    const [courier] = await db.insert(couriersTable).values(parsed.data).returning();
    res.status(201).json(courier);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/couriers/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = courierSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [courier] = await db
      .update(couriersTable)
      .set(parsed.data)
      .where(eq(couriersTable.id, id))
      .returning();
    if (!courier) {
      res.status(404).json({ error: "Kurye bulunamadı" });
      return;
    }
    res.json(courier);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/couriers/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.update(ordersTable).set({ courierId: null }).where(eq(ordersTable.courierId, id));
    await db.delete(cashCollectionCodesTable).where(eq(cashCollectionCodesTable.courierId, id));
    await db.delete(cashCollectionsTable).where(eq(cashCollectionsTable.courierId, id));
    await db.delete(courierManualTasksTable).where(eq(courierManualTasksTable.courierId, id));
    await db.delete(courierLocationsTable).where(eq(courierLocationsTable.courierId, id));
    await db.delete(courierTransfersTable).where(eq(courierTransfersTable.fromCourierId, id));
    await db.delete(courierTransfersTable).where(eq(courierTransfersTable.toCourierId, id));
    await db.delete(courierRatingsTable).where(eq(courierRatingsTable.courierId, id));
    await db.delete(courierNotificationReadsTable).where(eq(courierNotificationReadsTable.courierId, id));
    const notifIds = await db.select({ id: courierNotificationsTable.id }).from(courierNotificationsTable).where(eq(courierNotificationsTable.courierId, id));
    for (const n of notifIds) {
      await db.delete(courierNotificationReadsTable).where(eq(courierNotificationReadsTable.notificationId, n.id));
    }
    await db.delete(courierNotificationsTable).where(eq(courierNotificationsTable.courierId, id));
    await db.delete(couriersTable).where(eq(couriersTable.id, id));
    res.status(204).end();
  } catch (e) {
    console.error("Kurye silme hatası:", e);
    res.status(500).json({ error: "Kurye silinemedi" });
  }
});

router.get("/couriers/login", async (req, res) => {
  try {
    const phone = req.query.phone as string;
    if (!phone) {
      res.status(400).json({ error: "Telefon numarası gerekli" });
      return;
    }
    const [courier] = await db
      .select()
      .from(couriersTable)
      .where(eq(couriersTable.phone, phone));
    if (!courier) {
      res.status(404).json({ error: "Kurye bulunamadı" });
      return;
    }
    if (!courier.isActive) {
      res.status(403).json({ error: "Hesabınız aktif değil" });
      return;
    }
    res.json(courier);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/couriers/:id/orders", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const isHistory = req.query.history === "true";
    const { start, end } = dayRange(todayIstanbul());

    const whereClause = isHistory
      ? and(eq(ordersTable.courierId, courierId), lt(ordersTable.createdAt, start))
      : and(eq(ordersTable.courierId, courierId), gte(ordersTable.createdAt, start), lt(ordersTable.createdAt, end));

    const orders = await db
      .select()
      .from(ordersTable)
      .where(whereClause)
      .orderBy(desc(ordersTable.createdAt));
    res.json(orders);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye nakit özeti: tahsil edilmiş, bekleyen bakiye
router.get("/couriers/:id/cash-summary", async (req, res) => {
  try {
    const courierId = Number(req.params.id);

    // Bugünün İstanbul zaman dilimine göre aralığı
    const { start: todayStart, end: todayEnd } = dayRange(todayIstanbul());

    const allOrders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.courierId, courierId));

    const deliveredOrders = allOrders.filter(o => o.status === "delivered");

    // Bugün teslim edilen siparişler (İstanbul saatine göre)
    const todayDelivered = deliveredOrders.filter(o => {
      const t = new Date(o.createdAt);
      return t >= todayStart && t < todayEnd;
    });
    const cashEarned = todayDelivered
      .filter(o => o.paymentMethod === "cash")
      .reduce((s, o) => s + (o.totalPrice ?? 0), 0);
    const cardEarned = todayDelivered
      .filter(o => o.paymentMethod === "card")
      .reduce((s, o) => s + (o.totalPrice ?? 0), 0);

    const allCollections = await db
      .select()
      .from(cashCollectionsTable)
      .where(eq(cashCollectionsTable.courierId, courierId))
      .orderBy(desc(cashCollectionsTable.collectedAt));

    // Bugünkü tahsilatlar — bilgi amaçlı
    const todayCollections = allCollections.filter(c => {
      const t = new Date(c.collectedAt);
      return t >= todayStart && t < todayEnd;
    });
    const cashCollected = todayCollections
      .filter(c => c.paymentType === "cash")
      .reduce((s, c) => s + (c.amount ?? 0), 0);
    const cardCollected = todayCollections
      .filter(c => c.paymentType === "card")
      .reduce((s, c) => s + (c.amount ?? 0), 0);

    // Bekleyen bakiye = son tahsilattan bu yana yapılan teslimatlar
    // Böylece eski tahsilat fazlası yeni teslimatları sıfırlamaz
    const lastCashCollection = allCollections.find(c => c.paymentType === "cash");
    const lastCardCollection = allCollections.find(c => c.paymentType === "card");

    const lastCashAt = lastCashCollection ? new Date(lastCashCollection.collectedAt) : new Date(0);
    const lastCardAt = lastCardCollection ? new Date(lastCardCollection.collectedAt) : new Date(0);

    const pendingCash = deliveredOrders
      .filter(o => o.paymentMethod === "cash" && new Date(o.createdAt) > lastCashAt)
      .reduce((s, o) => s + (o.totalPrice ?? 0), 0);

    const pendingCard = deliveredOrders
      .filter(o => o.paymentMethod === "card" && new Date(o.createdAt) > lastCardAt)
      .reduce((s, o) => s + (o.totalPrice ?? 0), 0);

    const totalCashCollected = allCollections
      .filter(c => c.paymentType === "cash")
      .reduce((s, c) => s + (c.amount ?? 0), 0);
    const totalCardCollected = allCollections
      .filter(c => c.paymentType === "card")
      .reduce((s, c) => s + (c.amount ?? 0), 0);

    res.json({
      cashEarned,
      cashCollected,
      cardEarned,
      cardCollected,
      pendingCash,
      pendingCard,
      totalCashCollected,
      totalCardCollected,
      collections: allCollections.slice(0, 10),
    });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin kurye tahsilatı kaydeder (nakit veya kart)
router.post("/couriers/:id/collect-cash", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const parsed = z.object({
      amount: z.number().positive(),
      paymentType: z.enum(["cash", "card"]).default("cash"),
      note: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz tutar" });
      return;
    }
    const [collection] = await db
      .insert(cashCollectionsTable)
      .values({
        courierId,
        paymentType: parsed.data.paymentType,
        amount: parsed.data.amount,
        note: parsed.data.note ?? null,
      })
      .returning();
    res.json(collection);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye tahsilat geçmişi (admin)
router.get("/couriers/:id/collections", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const collections = await db
      .select()
      .from(cashCollectionsTable)
      .where(eq(cashCollectionsTable.courierId, courierId))
      .orderBy(desc(cashCollectionsTable.collectedAt));
    res.json(collections);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin: kuryeye özgü 6 haneli tahsilat kodu oluştur
router.post("/couriers/:id/generate-collection-code", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const parsed = z.object({
      amount: z.number().positive(),
      paymentType: z.enum(["cash", "card"]).default("cash"),
      note: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz tutar" });
      return;
    }

    // 4 haneli benzersiz ödeme kodu üret
    const code = String(Math.floor(1000 + Math.random() * 9000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 dakika

    const [row] = await db
      .insert(cashCollectionCodesTable)
      .values({
        courierId,
        code,
        amount: parsed.data.amount,
        paymentType: parsed.data.paymentType,
        note: parsed.data.note ?? null,
        expiresAt,
      })
      .returning();

    res.json({ id: row.id, code: row.code, amount: row.amount, paymentType: row.paymentType, expiresAt: row.expiresAt });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Kurye: kod girerek tahsilatı onayla
router.post("/couriers/redeem-collection-code", async (req, res) => {
  try {
    const parsed = z.object({
      code: z.string().length(4),
      courierId: z.number().int().positive(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz istek" });
      return;
    }

    const { code, courierId } = parsed.data;

    const [codeRow] = await db
      .select()
      .from(cashCollectionCodesTable)
      .where(eq(cashCollectionCodesTable.code, code));

    if (!codeRow) {
      res.status(404).json({ error: "Kod bulunamadı" });
      return;
    }
    if (codeRow.courierId !== courierId) {
      res.status(403).json({ error: "Bu kod size ait değil" });
      return;
    }
    if (codeRow.usedAt) {
      res.status(409).json({ error: "Bu kod daha önce kullanıldı" });
      return;
    }
    if (new Date() > new Date(codeRow.expiresAt)) {
      res.status(410).json({ error: "Kodun süresi doldu" });
      return;
    }

    // Kodu kullanıldı olarak işaretle
    await db
      .update(cashCollectionCodesTable)
      .set({ usedAt: new Date() })
      .where(eq(cashCollectionCodesTable.id, codeRow.id));

    // Tahsilat kaydı oluştur
    const [collection] = await db
      .insert(cashCollectionsTable)
      .values({
        courierId,
        paymentType: codeRow.paymentType,
        amount: codeRow.amount,
        note: codeRow.note ?? `Kod ile ödeme: ${code}`,
      })
      .returning();

    res.json({ success: true, collection, amount: codeRow.amount, paymentType: codeRow.paymentType });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/couriers/locations — tüm aktif kuryeler + varsa GPS konumu
router.get("/couriers/locations", async (_req, res) => {
  try {
    const locs = await db
      .select({
        courierId: couriersTable.id,
        lat: courierLocationsTable.lat,
        lng: courierLocationsTable.lng,
        accuracy: courierLocationsTable.accuracy,
        updatedAt: courierLocationsTable.updatedAt,
        firstName: couriersTable.firstName,
        lastName: couriersTable.lastName,
        isActive: couriersTable.isActive,
      })
      .from(couriersTable)
      .leftJoin(courierLocationsTable, eq(couriersTable.id, courierLocationsTable.courierId))
      .where(eq(couriersTable.isActive, true));
    res.json(locs);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PUT /api/couriers/:id/location — kurye konum güncelle
router.put("/couriers/:id/location", async (req, res) => {
  try {
    const courierId = parseInt(req.params.id);
    const { lat, lng, accuracy } = req.body as { lat: number; lng: number; accuracy?: number };
    if (!lat || !lng) return res.status(400).json({ error: "lat ve lng gerekli" });

    await db
      .insert(courierLocationsTable)
      .values({ courierId, lat, lng, accuracy: accuracy ?? null, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: courierLocationsTable.courierId,
        set: { lat, lng, accuracy: accuracy ?? null, updatedAt: new Date() },
      });

    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── Manuel Görevler ─────────────────────────────────────────────────────────

// POST /api/couriers/manual-tasks — Admin kurye için manuel görev oluşturur
router.post("/couriers/manual-tasks", async (req, res) => {
  try {
    const parsed = z.object({
      courierId: z.number().int().positive(),
      amount: z.number().positive(),
      note: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const [task] = await db.insert(courierManualTasksTable)
      .values({ courierId: parsed.data.courierId, amount: parsed.data.amount, note: parsed.data.note ?? null })
      .returning();
    res.json(task);
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

// GET /api/couriers/manual-tasks — Admin tüm görevleri görür
router.get("/couriers/manual-tasks", async (_req, res) => {
  try {
    const tasks = await db.select().from(courierManualTasksTable).orderBy(desc(courierManualTasksTable.createdAt));
    res.json(tasks);
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

// GET /api/couriers/:id/manual-tasks — Kurye kendi görevlerini görür
router.get("/couriers/:id/manual-tasks", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const tasks = await db.select().from(courierManualTasksTable)
      .where(eq(courierManualTasksTable.courierId, courierId))
      .orderBy(desc(courierManualTasksTable.createdAt));
    res.json(tasks);
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

// PUT /api/couriers/manual-tasks/:id/accept — Kurye görevi kabul eder
router.put("/couriers/manual-tasks/:id/accept", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [task] = await db.update(courierManualTasksTable)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(and(eq(courierManualTasksTable.id, id), eq(courierManualTasksTable.status, "pending")))
      .returning();
    if (!task) { res.status(404).json({ error: "Görev bulunamadı" }); return; }
    res.json(task);
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

// PUT /api/couriers/manual-tasks/:id/deliver — Kurye görevi teslim etti, alacak olarak kaydedilir
router.put("/couriers/manual-tasks/:id/deliver", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [task] = await db.update(courierManualTasksTable)
      .set({ status: "delivered", deliveredAt: new Date() })
      .where(and(eq(courierManualTasksTable.id, id), eq(courierManualTasksTable.status, "accepted")))
      .returning();
    if (!task) { res.status(404).json({ error: "Görev bulunamadı" }); return; }
    // Kuryenin alacağına ekle (negatif tahsilat = şirket kurye'ye borçlu)
    await db.insert(cashCollectionsTable).values({
      courierId: task.courierId,
      amount: -(task.amount),
      paymentType: "manual_task",
      note: task.note ? `Manuel Görev: ${task.note}` : "Manuel Görev Alacağı",
    });
    res.json(task);
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

router.delete("/couriers/manual-tasks/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [task] = await db.delete(courierManualTasksTable)
      .where(eq(courierManualTasksTable.id, id))
      .returning();
    if (!task) { res.status(404).json({ error: "Görev bulunamadı" }); return; }
    res.json({ ok: true });
  } catch { res.status(500).json({ error: "Sunucu hatası" }); }
});

export default router;
