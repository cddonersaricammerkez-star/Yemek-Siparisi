import { Router, type IRouter } from "express";
import { db, garsonNotificationsTable, garsonNotificationReadsTable } from "@workspace/db";
import { eq, and, notInArray } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

// POST /api/garson-notifications — admin "sipariş hazır" bildirimi gönderir
router.post("/garson-notifications", async (req, res) => {
  try {
    const parsed = z.object({
      restaurantId: z.number().int().positive(),
      tableNumber: z.number().int().positive().optional().nullable(),
      message: z.string().min(1).max(500),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [notif] = await db
      .insert(garsonNotificationsTable)
      .values({
        restaurantId: parsed.data.restaurantId,
        tableNumber: parsed.data.tableNumber ?? null,
        message: parsed.data.message,
      })
      .returning();
    res.status(201).json(notif);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/garson-notifications/unread?waiterName=X&restaurantId=Y — garson'un okumadığı bildirimler
router.get("/garson-notifications/unread", async (req, res) => {
  try {
    const waiterName = String(req.query.waiterName ?? "").trim();
    const restaurantId = Number(req.query.restaurantId);
    if (!waiterName || !restaurantId) {
      res.status(400).json({ error: "waiterName ve restaurantId gerekli" });
      return;
    }

    const alreadyRead = await db
      .select({ notificationId: garsonNotificationReadsTable.notificationId })
      .from(garsonNotificationReadsTable)
      .where(eq(garsonNotificationReadsTable.waiterName, waiterName));

    const readIds = alreadyRead.map(r => r.notificationId);

    const unread = await db
      .select()
      .from(garsonNotificationsTable)
      .where(
        and(
          eq(garsonNotificationsTable.restaurantId, restaurantId),
          readIds.length > 0
            ? notInArray(garsonNotificationsTable.id, readIds)
            : undefined
        )
      )
      .orderBy(garsonNotificationsTable.sentAt);

    res.json(unread);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /api/garson-notifications/:id/read — garson bildirimi okundu işaretle
router.post("/garson-notifications/:id/read", async (req, res) => {
  try {
    const notifId = Number(req.params.id);
    const parsed = z.object({ waiterName: z.string().min(1) }).safeParse(req.body);
    if (!parsed.success || !notifId) {
      res.status(400).json({ error: "Geçersiz istek" });
      return;
    }

    const existing = await db
      .select()
      .from(garsonNotificationReadsTable)
      .where(
        and(
          eq(garsonNotificationReadsTable.notificationId, notifId),
          eq(garsonNotificationReadsTable.waiterName, parsed.data.waiterName),
        )
      );

    if (existing.length === 0) {
      await db.insert(garsonNotificationReadsTable).values({
        notificationId: notifId,
        waiterName: parsed.data.waiterName,
      });
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
