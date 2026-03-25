import { Router, type IRouter } from "express";
import { db, courierTransfersTable, ordersTable, couriersTable, courierNotificationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

function makeCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

router.post("/courier-transfers/create", async (req, res) => {
  try {
    const parsed = z.object({
      orderId: z.number().int().positive(),
      courierId: z.number().int().positive(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }

    const { orderId, courierId } = parsed.data;

    const [courier] = await db.select().from(couriersTable).where(eq(couriersTable.id, courierId)).limit(1);
    if (!courier) { res.status(404).json({ error: "Kurye bulunamadı" }); return; }

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
    if (!order) { res.status(404).json({ error: "Sipariş bulunamadı" }); return; }
    if (order.courierId !== courierId) { res.status(403).json({ error: "Bu sipariş size ait değil" }); return; }

    const existing = await db.select().from(courierTransfersTable)
      .where(and(eq(courierTransfersTable.orderId, orderId), eq(courierTransfersTable.status, "pending")))
      .limit(1);
    if (existing.length > 0) {
      res.json({ code: existing[0].code });
      return;
    }

    let code = makeCode();
    let tries = 0;
    while (tries < 10) {
      const conflict = await db.select({ id: courierTransfersTable.id }).from(courierTransfersTable)
        .where(and(eq(courierTransfersTable.code, code), eq(courierTransfersTable.status, "pending")))
        .limit(1);
      if (conflict.length === 0) break;
      code = makeCode();
      tries++;
    }

    const courierName = `${courier.firstName} ${courier.lastName}`;
    await db.insert(courierTransfersTable).values({
      code,
      orderId,
      fromCourierId: courierId,
      fromCourierName: courierName,
      status: "pending",
    });

    res.json({ code });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.post("/courier-transfers/accept", async (req, res) => {
  try {
    const parsed = z.object({
      code: z.string().length(6),
      courierId: z.number().int().positive(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }

    const { code, courierId } = parsed.data;

    const [transfer] = await db.select().from(courierTransfersTable)
      .where(and(eq(courierTransfersTable.code, code), eq(courierTransfersTable.status, "pending")))
      .limit(1);
    if (!transfer) { res.status(404).json({ error: "Geçersiz ya da süresi dolmuş kod" }); return; }
    if (transfer.fromCourierId === courierId) { res.status(400).json({ error: "Kendi siparişinizi kendinize aktaramazsınız" }); return; }

    const [toCourier] = await db.select().from(couriersTable).where(eq(couriersTable.id, courierId)).limit(1);
    if (!toCourier) { res.status(404).json({ error: "Kurye bulunamadı" }); return; }

    const toCourierName = `${toCourier.firstName} ${toCourier.lastName}`;

    await db.update(ordersTable).set({ courierId, courierName: toCourierName }).where(eq(ordersTable.id, transfer.orderId));

    await db.update(courierTransfersTable).set({
      status: "completed",
      toCourierId: courierId,
      toCourierName,
      completedAt: new Date(),
    }).where(eq(courierTransfersTable.id, transfer.id));

    const [order] = await db.select({ id: ordersTable.id, restaurantId: ordersTable.restaurantId })
      .from(ordersTable).where(eq(ordersTable.id, transfer.orderId)).limit(1);

    const restaurantId = order?.restaurantId ?? 3;

    await db.insert(courierNotificationsTable).values({
      restaurantId,
      courierId: null,
      message: `🔄 Paket Transferi — Sipariş #${transfer.orderId}: ${transfer.fromCourierName} → ${toCourierName} (Kod: ${code})`,
    });

    res.json({ success: true, orderId: transfer.orderId, fromCourierName: transfer.fromCourierName, toCourierName });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.delete("/courier-transfers/cancel", async (req, res) => {
  try {
    const parsed = z.object({
      orderId: z.number().int().positive(),
      courierId: z.number().int().positive(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }

    await db.update(courierTransfersTable).set({ status: "cancelled" })
      .where(and(
        eq(courierTransfersTable.orderId, parsed.data.orderId),
        eq(courierTransfersTable.fromCourierId, parsed.data.courierId),
        eq(courierTransfersTable.status, "pending")
      ));

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

export default router;
