import { Router, type IRouter } from "express";
import { db, restaurantsTable, menuItemsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

function generateUniqueCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `R-${code}`;
}

async function generateDistinctCode(): Promise<string> {
  const all = await db.select({ uniqueCode: restaurantsTable.uniqueCode }).from(restaurantsTable);
  const existing = new Set(all.map(r => r.uniqueCode));
  let code: string;
  do { code = generateUniqueCode(); } while (existing.has(code));
  return code;
}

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
    const { name, description, category, phone1, phone2, authorizedName, tcNumber, ownerPhone, taxNumber, address, city } = req.body;
    if (!name?.trim() || !category?.trim()) {
      res.status(400).json({ error: "Ad ve kategori zorunludur" });
      return;
    }
    const uniqueCode = await generateDistinctCode();
    const [restaurant] = await db.insert(restaurantsTable).values({
      uniqueCode,
      name: name.trim(),
      description: (description ?? "").trim(),
      category: category.trim(),
      phone1: phone1?.trim() || null,
      phone2: phone2?.trim() || null,
      authorizedName: authorizedName?.trim() || null,
      tcNumber: tcNumber?.trim() || null,
      ownerPhone: ownerPhone?.trim() || null,
      taxNumber: taxNumber?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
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
    const { name, description, category, phone1, phone2, authorizedName, tcNumber, ownerPhone, taxNumber, address, city, imageUrl } = req.body;
    const [restaurant] = await db.update(restaurantsTable).set({
      ...(name !== undefined && { name: name.trim() }),
      ...(description !== undefined && { description: description.trim() }),
      ...(category !== undefined && { category: category.trim() }),
      phone1: phone1?.trim() || null,
      phone2: phone2?.trim() || null,
      authorizedName: authorizedName?.trim() || null,
      tcNumber: tcNumber?.trim() || null,
      ownerPhone: ownerPhone?.trim() || null,
      taxNumber: taxNumber?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
      ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
    }).where(eq(restaurantsTable.id, id)).returning();
    if (!restaurant) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }
    res.json(restaurant);
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Sunucu hatası" });
  }
});

router.get("/restaurants/:id/qr", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
    const [r] = await db.select({ qrToken: restaurantsTable.qrToken, qrManageCode: restaurantsTable.qrManageCode }).from(restaurantsTable).where(eq(restaurantsTable.id, id));
    if (!r) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }
    res.json({ qrToken: r.qrToken ?? null, hasManageCode: !!r.qrManageCode });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/restaurants/:id/qr", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }

    const parsed = z.object({
      manageCode: z.string().length(10),
      action: z.enum(["generate", "delete", "set-code"]),
      newCode: z.string().length(10).optional(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz istek" }); return; }

    const { manageCode, action, newCode } = parsed.data;

    const [r] = await db.select({ qrManageCode: restaurantsTable.qrManageCode }).from(restaurantsTable).where(eq(restaurantsTable.id, id));
    if (!r) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }

    if (r.qrManageCode && r.qrManageCode !== manageCode) {
      res.status(403).json({ error: "Yanlış kod" });
      return;
    }

    let updateValues: Record<string, any> = {};
    if (action === "generate") {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const token = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
      updateValues.qrToken = token;
      if (!r.qrManageCode) updateValues.qrManageCode = manageCode;
    } else if (action === "delete") {
      updateValues.qrToken = null;
    } else if (action === "set-code") {
      if (!newCode) { res.status(400).json({ error: "Yeni kod gerekli" }); return; }
      updateValues.qrManageCode = newCode;
    }

    const [updated] = await db.update(restaurantsTable).set(updateValues).where(eq(restaurantsTable.id, id)).returning({ qrToken: restaurantsTable.qrToken });
    res.json({ qrToken: updated?.qrToken ?? null });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/restaurants/:id/toggle-active", async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz ID" }); return; }
    const [current] = await db.select({ isActive: restaurantsTable.isActive }).from(restaurantsTable).where(eq(restaurantsTable.id, id));
    if (!current) { res.status(404).json({ error: "Restoran bulunamadı" }); return; }
    const [updated] = await db.update(restaurantsTable).set({ isActive: !current.isActive }).where(eq(restaurantsTable.id, id)).returning({ id: restaurantsTable.id, isActive: restaurantsTable.isActive });
    res.json(updated);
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
