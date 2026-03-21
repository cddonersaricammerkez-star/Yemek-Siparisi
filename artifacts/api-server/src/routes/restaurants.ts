import { Router, type IRouter } from "express";
import { db, restaurantsTable, menuItemsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

const RESTAURANT_ID = 3;

const router: IRouter = Router();

router.get("/restaurants", async (_req, res) => {
  try {
    const restaurants = await db.select().from(restaurantsTable).orderBy(restaurantsTable.id);
    res.json(restaurants);
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/restaurants/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Geçersiz restoran ID" });
      return;
    }

    const [restaurant] = await db
      .select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, id))
      .limit(1);

    if (!restaurant) {
      res.status(404).json({ error: "Restoran bulunamadı" });
      return;
    }

    const menuItems = await db
      .select()
      .from(menuItemsTable)
      .where(and(eq(menuItemsTable.restaurantId, id), eq(menuItemsTable.available, true)))
      .orderBy(menuItemsTable.category, menuItemsTable.id);

    res.json({ ...restaurant, menuItems });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ── Collection PIN endpoints ──────────────────────────── */

router.get("/collection-pin/status", async (_req, res) => {
  try {
    const [row] = await db
      .select({ collectionPin: restaurantsTable.collectionPin })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID))
      .limit(1);
    res.json({ hasPin: !!(row?.collectionPin) });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/collection-pin/verify", async (req, res) => {
  const schema = z.object({ pin: z.string().length(4) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Geçersiz PIN" });
    return;
  }
  try {
    const [row] = await db
      .select({ collectionPin: restaurantsTable.collectionPin })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID))
      .limit(1);
    res.json({ valid: row?.collectionPin === parsed.data.pin });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/collection-pin", async (req, res) => {
  const schema = z.object({ pin: z.string().length(4).regex(/^\d{4}$/) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "PIN 4 rakamdan oluşmalıdır" });
    return;
  }
  try {
    await db
      .update(restaurantsTable)
      .set({ collectionPin: parsed.data.pin })
      .where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/collection-pin", async (_req, res) => {
  try {
    await db
      .update(restaurantsTable)
      .set({ collectionPin: null })
      .where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
