import { Router, type IRouter } from "express";
import { db, courierNotificationsTable, courierNotificationReadsTable, couriersTable } from "@workspace/db";
import { eq, and, isNull, or, notInArray, inArray } from "drizzle-orm";
import { z } from "zod";

const RESTAURANT_ID = 3;
const router: IRouter = Router();

router.post("/courier-notifications", async (req, res) => {
  try {
    const parsed = z.object({
      courierId: z.number().int().positive().nullable().optional(),
      message: z.string().min(1).max(500),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [notif] = await db
      .insert(courierNotificationsTable)
      .values({
        restaurantId: RESTAURANT_ID,
        courierId: parsed.data.courierId ?? null,
        message: parsed.data.message,
      })
      .returning();
    res.status(201).json(notif);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/courier-notifications", async (_req, res) => {
  try {
    const notifs = await db
      .select()
      .from(courierNotificationsTable)
      .where(eq(courierNotificationsTable.restaurantId, RESTAURANT_ID))
      .orderBy(courierNotificationsTable.sentAt);

    const reads = await db
      .select()
      .from(courierNotificationReadsTable);

    const couriers = await db.select({ id: couriersTable.id, firstName: couriersTable.firstName, lastName: couriersTable.lastName }).from(couriersTable);

    const result = notifs.map(n => {
      const nReads = reads.filter(r => r.notificationId === n.id);
      return {
        ...n,
        reads: nReads.map(r => ({
          courierId: r.courierId,
          readAt: r.readAt,
          courierName: couriers.find(c => c.id === r.courierId)
            ? `${couriers.find(c => c.id === r.courierId)!.firstName} ${couriers.find(c => c.id === r.courierId)!.lastName}`
            : `Kurye #${r.courierId}`,
        })),
        courierName: n.courierId
          ? couriers.find(c => c.id === n.courierId)
            ? `${couriers.find(c => c.id === n.courierId)!.firstName} ${couriers.find(c => c.id === n.courierId)!.lastName}`
            : `Kurye #${n.courierId}`
          : null,
      };
    });

    res.json(result.reverse());
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/courier-notifications/unread/:courierId", async (req, res) => {
  try {
    const courierId = Number(req.params.courierId);
    if (!courierId) { res.status(400).json({ error: "Geçersiz kurye" }); return; }

    const alreadyRead = await db
      .select({ notificationId: courierNotificationReadsTable.notificationId })
      .from(courierNotificationReadsTable)
      .where(eq(courierNotificationReadsTable.courierId, courierId));

    const readIds = alreadyRead.map(r => r.notificationId);

    const baseCondition = and(
      eq(courierNotificationsTable.restaurantId, RESTAURANT_ID),
      readIds.length > 0
        ? notInArray(courierNotificationsTable.id, readIds)
        : undefined
    );

    const unread = await db
      .select()
      .from(courierNotificationsTable)
      .where(
        and(
          baseCondition,
          or(
            isNull(courierNotificationsTable.courierId),
            eq(courierNotificationsTable.courierId, courierId),
          )
        )
      )
      .orderBy(courierNotificationsTable.sentAt);

    res.json(unread);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/courier-notifications/:id/read", async (req, res) => {
  try {
    const notifId = Number(req.params.id);
    const parsed = z.object({ courierId: z.number().int().positive() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz kurye" }); return; }

    const existing = await db
      .select()
      .from(courierNotificationReadsTable)
      .where(
        and(
          eq(courierNotificationReadsTable.notificationId, notifId),
          eq(courierNotificationReadsTable.courierId, parsed.data.courierId),
        )
      );

    if (existing.length === 0) {
      await db.insert(courierNotificationReadsTable).values({
        notificationId: notifId,
        courierId: parsed.data.courierId,
      });
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/courier-notifications/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(courierNotificationReadsTable).where(eq(courierNotificationReadsTable.notificationId, id));
    await db.delete(courierNotificationsTable).where(and(eq(courierNotificationsTable.id, id), eq(courierNotificationsTable.restaurantId, RESTAURANT_ID)));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
