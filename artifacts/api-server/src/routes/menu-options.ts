import { Router, type IRouter } from "express";
import { db, menuOptionsTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/menu-options", async (req, res) => {
  try {
    const restaurantId = Number(req.query.restaurantId ?? 3);
    const rows = await db
      .select()
      .from(menuOptionsTable)
      .where(eq(menuOptionsTable.restaurantId, restaurantId))
      .orderBy(asc(menuOptionsTable.createdAt));
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/menu-options", async (req, res) => {
  try {
    const { restaurantId = 3, name } = req.body;
    if (!name?.trim()) { res.status(400).json({ error: "İsim gerekli" }); return; }
    const [row] = await db.insert(menuOptionsTable).values({
      restaurantId: Number(restaurantId),
      name: String(name).trim(),
    }).returning();
    res.status(201).json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/menu-options/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, isActive } = req.body;
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = String(name).trim();
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    const [row] = await db.update(menuOptionsTable).set(updates).where(eq(menuOptionsTable.id, id)).returning();
    if (!row) { res.status(404).json({ error: "Bulunamadı" }); return; }
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/menu-options/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(menuOptionsTable).where(eq(menuOptionsTable.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
