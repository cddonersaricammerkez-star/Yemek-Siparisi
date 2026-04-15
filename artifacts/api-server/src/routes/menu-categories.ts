import { Router, type IRouter } from "express";
import { db, menuCategoriesTable } from "@workspace/db";
import { eq, asc, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/menu-categories", async (req, res) => {
  try {
    const restaurantId = Number(req.query.restaurantId ?? 3);
    const rows = await db
      .select()
      .from(menuCategoriesTable)
      .where(eq(menuCategoriesTable.restaurantId, restaurantId))
      .orderBy(asc(menuCategoriesTable.displayOrder), asc(menuCategoriesTable.createdAt));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/menu-categories", async (req, res) => {
  try {
    const { restaurantId = 3, name, displayOrder = 0 } = req.body;
    if (!name?.trim()) { res.status(400).json({ error: "Kategori adı gerekli" }); return; }
    const [row] = await db.insert(menuCategoriesTable).values({
      restaurantId: Number(restaurantId),
      name: String(name).trim(),
      displayOrder: Number(displayOrder),
    }).returning();
    res.status(201).json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/menu-categories/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, displayOrder } = req.body;
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (displayOrder !== undefined) updates.displayOrder = Number(displayOrder);
    const [row] = await db.update(menuCategoriesTable).set(updates).where(eq(menuCategoriesTable.id, id)).returning();
    if (!row) { res.status(404).json({ error: "Bulunamadı" }); return; }
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/menu-categories/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(menuCategoriesTable).where(eq(menuCategoriesTable.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
