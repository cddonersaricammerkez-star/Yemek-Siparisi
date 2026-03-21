import { Router, type IRouter } from "express";
import { db, couriersTable, ordersTable, cashCollectionsTable } from "@workspace/db";
import { eq, desc, sum } from "drizzle-orm";
import { z } from "zod";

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
    await db.delete(couriersTable).where(eq(couriersTable.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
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
    const orders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.courierId, courierId))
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
    const deliveredCashOrders = await db
      .select()
      .from(ordersTable)
      .where(eq(ordersTable.courierId, courierId));
    const cashEarned = deliveredCashOrders
      .filter(o => o.status === "delivered" && o.paymentMethod === "cash")
      .reduce((s, o) => s + (o.totalPrice ?? 0), 0);
    const collections = await db
      .select()
      .from(cashCollectionsTable)
      .where(eq(cashCollectionsTable.courierId, courierId))
      .orderBy(desc(cashCollectionsTable.collectedAt));
    const cashCollected = collections.reduce((s, c) => s + (c.amount ?? 0), 0);
    res.json({
      cashEarned,
      cashCollected,
      pendingCash: Math.max(0, cashEarned - cashCollected),
      collections,
    });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// Admin kurye nakiti tahsil eder
router.post("/couriers/:id/collect-cash", async (req, res) => {
  try {
    const courierId = Number(req.params.id);
    const parsed = z.object({
      amount: z.number().positive(),
      note: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz tutar" });
      return;
    }
    const [collection] = await db
      .insert(cashCollectionsTable)
      .values({ courierId, amount: parsed.data.amount, note: parsed.data.note ?? null })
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

export default router;
