import { Router, type IRouter } from "express";
import { db, restaurantsTable, menuItemsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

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
      .where(eq(menuItemsTable.restaurantId, id))
      .orderBy(menuItemsTable.category, menuItemsTable.id);

    res.json({ ...restaurant, menuItems });
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/restaurants/:id/menu-items", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Geçersiz restoran ID" });
      return;
    }
    const items = await db
      .select()
      .from(menuItemsTable)
      .where(eq(menuItemsTable.restaurantId, id))
      .orderBy(menuItemsTable.category, menuItemsTable.id);
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/restaurants", async (req, res) => {
  try {
    const { name, description, category, phone1, phone2, authorizedName, address } = req.body;
    if (!name?.trim() || !category?.trim()) {
      res.status(400).json({ error: "Ad ve kategori zorunludur" });
      return;
    }
    const [restaurant] = await db.insert(restaurantsTable).values({
      name: name.trim(),
      description: (description ?? "").trim(),
      category: category.trim(),
      phone1: phone1?.trim() || null,
      phone2: phone2?.trim() || null,
      authorizedName: authorizedName?.trim() || null,
      address: address?.trim() || null,
    }).returning();
    res.status(201).json(restaurant);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.put("/restaurants/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
    const { name, description, category, phone1, phone2, authorizedName, address } = req.body;
    const [restaurant] = await db.update(restaurantsTable).set({
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description: description.trim() }),
      ...(category !== undefined && { category: category.trim() }),
      phone1: phone1?.trim() || null,
      phone2: phone2?.trim() || null,
      authorizedName: authorizedName?.trim() || null,
      address: address?.trim() || null,
    }).where(eq(restaurantsTable.id, id)).returning();
    if (!restaurant) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }
    res.json(restaurant);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.delete("/restaurants/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

    const all = await db.select({ id: restaurantsTable.id }).from(restaurantsTable);
    if (all.length <= 1) {
      res.status(400).json({ error: "Sistemde en az 1 restoran olmalıdır" });
      return;
    }

    const [deleted] = await db.delete(restaurantsTable).where(eq(restaurantsTable.id, id)).returning();
    if (!deleted) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.post("/menu-items", async (req, res) => {
  try {
    const data = req.body?.data ?? req.body;
    const [item] = await db.insert(menuItemsTable).values(data).returning();
    res.status(201).json(item);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.patch("/menu-items/category-availability", async (req, res) => {
  try {
    const parsed = z.object({
      restaurantId: z.number().int().positive(),
      category: z.string().min(1),
      available: z.boolean(),
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const { restaurantId, category, available } = parsed.data;
    await db
      .update(menuItemsTable)
      .set({ available })
      .where(
        and(
          eq(menuItemsTable.restaurantId, restaurantId),
          eq(menuItemsTable.category, category)
        )
      );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/menu-items/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Geçersiz ID" });
      return;
    }
    const data = req.body?.data ?? req.body;
    const { id: _id, createdAt: _c, restaurantId: _r, ...updateData } = data;
    const [item] = await db
      .update(menuItemsTable)
      .set(updateData)
      .where(eq(menuItemsTable.id, id))
      .returning();
    if (!item) {
      res.status(404).json({ error: "Ürün bulunamadı" });
      return;
    }
    res.json(item);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.delete("/menu-items/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      res.status(400).json({ error: "Geçersiz ID" });
      return;
    }
    await db.delete(menuItemsTable).where(eq(menuItemsTable.id, id));
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

export default router;
