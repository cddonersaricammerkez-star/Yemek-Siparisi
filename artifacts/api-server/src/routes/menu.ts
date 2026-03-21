import { Router, type IRouter } from "express";
import { db, menuItemsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const menuItemSchema = z.object({
  restaurantId: z.number().int(),
  name: z.string().min(1),
  description: z.string(),
  price: z.number().positive(),
  imageUrl: z.string().nullable().optional(),
  category: z.string().min(1),
  available: z.boolean().optional().default(true),
});

router.get("/menu-items", async (req, res) => {
  try {
    const restaurantId = req.query.restaurantId ? Number(req.query.restaurantId) : undefined;
    const items = await db
      .select()
      .from(menuItemsTable)
      .where(restaurantId ? eq(menuItemsTable.restaurantId, restaurantId) : undefined)
      .orderBy(menuItemsTable.category, menuItemsTable.name);
    res.json(items);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/menu-items", async (req, res) => {
  try {
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri", details: parsed.error.issues });
      return;
    }
    const [item] = await db
      .insert(menuItemsTable)
      .values({
        restaurantId: parsed.data.restaurantId,
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: parsed.data.imageUrl ?? null,
        category: parsed.data.category,
        available: parsed.data.available ?? true,
      })
      .returning();
    res.status(201).json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/menu-items/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [item] = await db
      .update(menuItemsTable)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: parsed.data.imageUrl ?? null,
        category: parsed.data.category,
        available: parsed.data.available ?? true,
      })
      .where(eq(menuItemsTable.id, id))
      .returning();
    if (!item) {
      res.status(404).json({ error: "Ürün bulunamadı" });
      return;
    }
    res.json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/menu-items/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(menuItemsTable).where(eq(menuItemsTable.id, id));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
