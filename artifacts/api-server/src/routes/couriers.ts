import { Router, type IRouter } from "express";
import { db, couriersTable, ordersTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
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

export default router;
