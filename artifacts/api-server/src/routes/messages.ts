import { Router, type IRouter } from "express";
import { db, ordersTable, orderMessagesTable } from "@workspace/db";
import { eq, asc, and } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/orders/:id/messages", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { sender } = req.query;

    const messages = await db
      .select()
      .from(orderMessagesTable)
      .where(eq(orderMessagesTable.orderId, orderId))
      .orderBy(asc(orderMessagesTable.createdAt));

    if (sender === "customer") {
      await db
        .update(orderMessagesTable)
        .set({ readByCustomer: true })
        .where(and(eq(orderMessagesTable.orderId, orderId), eq(orderMessagesTable.sender, "restaurant")));
    } else if (sender === "restaurant") {
      await db
        .update(orderMessagesTable)
        .set({ readByRestaurant: true })
        .where(and(eq(orderMessagesTable.orderId, orderId), eq(orderMessagesTable.sender, "customer")));
    }

    const [order] = await db.select({ messagingClosed: ordersTable.messagingClosed }).from(ordersTable).where(eq(ordersTable.id, orderId));

    res.json({ messages, messagingClosed: order?.messagingClosed ?? false });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/orders/:id/messages", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const parsed = z.object({
      sender: z.enum(["customer", "restaurant"]),
      text: z.string().min(1).max(500),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz mesaj" });
      return;
    }

    const [order] = await db.select({ id: ordersTable.id, messagingClosed: ordersTable.messagingClosed }).from(ordersTable).where(eq(ordersTable.id, orderId));
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    if (order.messagingClosed) {
      res.status(403).json({ error: "Görüşme sonlandırıldı" });
      return;
    }

    const [message] = await db.insert(orderMessagesTable).values({
      orderId,
      sender: parsed.data.sender,
      text: parsed.data.text,
      readByRestaurant: parsed.data.sender === "restaurant",
      readByCustomer: parsed.data.sender === "customer",
    }).returning();

    res.json(message);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/orders/:id/messages/close", async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const [order] = await db
      .update(ordersTable)
      .set({ messagingClosed: true })
      .where(eq(ordersTable.id, orderId))
      .returning({ id: ordersTable.id });
    if (!order) {
      res.status(404).json({ error: "Sipariş bulunamadı" });
      return;
    }
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/admin/unread-messages", async (req, res) => {
  try {
    const unread = await db
      .select({
        orderId: orderMessagesTable.orderId,
        id: orderMessagesTable.id,
        text: orderMessagesTable.text,
        createdAt: orderMessagesTable.createdAt,
      })
      .from(orderMessagesTable)
      .where(and(eq(orderMessagesTable.sender, "customer"), eq(orderMessagesTable.readByRestaurant, false)));
    res.json(unread);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
