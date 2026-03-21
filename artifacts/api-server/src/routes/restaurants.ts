import { Router, type IRouter } from "express";
import { db, restaurantsTable, menuItemsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";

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

export default router;
