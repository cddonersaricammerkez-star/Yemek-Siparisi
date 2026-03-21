import { Router, type IRouter } from "express";
import { db, ordersTable, restaurantsTable, couriersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const orderItemSchema = z.object({
  menuItemId: z.number().int(),
  quantity: z.number().int().min(1),
  name: z.string(),
  price: z.number().positive(),
});

const createOrderSchema = z.object({
  phoneNumber: z.string().min(10),
  restaurantId: z.number().int(),
  items: z.array(orderItemSchema).min(1),
  deliveryAddress: z.string().min(5),
  note: z.string().nullable().optional(),
  paymentMethod: z.enum(["cash", "card"]),
  totalPrice: z.number().positive(),
});

const orderWithItemsSelect = {
  id: ordersTable.id,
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
  createdAt: ordersTable.createdAt,
};

router.post("/orders", async (req, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz sipariş verisi" });
      return;
    }

    const data = parsed.data;
    const [order] = await db
      .insert(ordersTable)
      .values({
        phoneNumber: data.phoneNumber,
        restaurantId: data.restaurantId,
        items: data.items,
        deliveryAddress: data.deliveryAddress,
        note: data.note ?? null,
        paymentMethod: data.paymentMethod,
        totalPrice: data.totalPrice,
        status: "pending",
      })
      .returning();

    res.status(201).json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/orders/admin", async (_req, res) => {
  try {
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
      .orderBy(desc(ordersTable.createdAt));
    res.json(orders);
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

router.patch("/orders/:id/status", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({
      status: z.enum(["pending", "preparing", "on-the-way", "delivered", "rejected"]),
      rejectionReason: z.string().optional(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz durum" });
      return;
    }
    const [order] = await db
      .update(ordersTable)
      .set({
        status: parsed.data.status,
        rejectionReason: parsed.data.rejectionReason ?? null,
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
    const [order] = await db
      .update(ordersTable)
      .set({ courierId: parsed.data.courierId })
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
    const [order] = await db
      .update(ordersTable)
      .set({ courierId: null, status: "preparing" })
      .where(eq(ordersTable.id, id))
      .returning();
    res.json(order);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
