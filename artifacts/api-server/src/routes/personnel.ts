import { Router, type IRouter } from "express";
import { db, personnelTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();
const DEFAULT_RESTAURANT_ID = 3;

router.get("/admin/personnel", async (req, res) => {
  try {
    const restaurantId = parseInt(String(req.query.restaurantId)) || DEFAULT_RESTAURANT_ID;
    const rows = await db
      .select()
      .from(personnelTable)
      .where(eq(personnelTable.restaurantId, restaurantId))
      .orderBy(personnelTable.createdAt);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/personnel", async (req, res) => {
  try {
    const schema = z.object({
      name: z.string().min(1),
      surname: z.string().min(1),
      dailyWage: z.number().min(0),
      restaurantId: z.number().int().positive().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const restaurantId = parsed.data.restaurantId ?? DEFAULT_RESTAURANT_ID;
    const [row] = await db
      .insert(personnelTable)
      .values({
        restaurantId,
        name: parsed.data.name,
        surname: parsed.data.surname,
        dailyWage: parsed.data.dailyWage,
        offDays: [],
      })
      .returning();
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/admin/personnel/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const schema = z.object({
      name: z.string().min(1).optional(),
      surname: z.string().min(1).optional(),
      dailyWage: z.number().min(0).optional(),
      offDays: z.array(z.number().int().min(0).max(6)).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const updateData: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.surname !== undefined) updateData.surname = parsed.data.surname;
    if (parsed.data.dailyWage !== undefined) updateData.dailyWage = parsed.data.dailyWage;
    if (parsed.data.offDays !== undefined) updateData.offDays = parsed.data.offDays;

    const [row] = await db
      .update(personnelTable)
      .set(updateData)
      .where(eq(personnelTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Personel bulunamadı" });
      return;
    }
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/admin/personnel/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(personnelTable).where(eq(personnelTable.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
