import { Router, type IRouter } from "express";
import { db, ordersTable, restaurantsTable } from "@workspace/db";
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
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/orders/admin", async (_req, res) => {
  try {
    const orders = await db
      .select({
        id: ordersTable.id,
        phoneNumber: ordersTable.phoneNumber,
        restaurantId: ordersTable.restaurantId,
        restaurantName: restaurantsTable.name,
        items: ordersTable.items,
        deliveryAddress: ordersTable.deliveryAddress,
        note: ordersTable.note,
        paymentMethod: ordersTable.paymentMethod,
        totalPrice: ordersTable.totalPrice,
        status: ordersTable.status,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .innerJoin(restaurantsTable, eq(ordersTable.restaurantId, restaurantsTable.id))
      .orderBy(desc(ordersTable.createdAt));

    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
