import { Router, type IRouter } from "express";
import { db, workingHoursTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

async function ensureDefaults() {
  const existing = await db.select().from(workingHoursTable);
  if (existing.length === 0) {
    await db.insert(workingHoursTable).values(
      DAYS.map((_, i) => ({
        dayOfWeek: i,
        isOpen: i < 6,
        openTime: "10:00",
        closeTime: "22:00",
      }))
    );
  }
}

router.get("/working-hours", async (_req, res) => {
  try {
    await ensureDefaults();
    const rows = await db.select().from(workingHoursTable).orderBy(workingHoursTable.dayOfWeek);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "DB hatası" });
  }
});

const updateSchema = z.object({
  isOpen: z.boolean(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/),
});

router.put("/working-hours/:dayOfWeek", async (req, res) => {
  try {
    const day = parseInt(req.params.dayOfWeek, 10);
    if (isNaN(day) || day < 0 || day > 6) return res.status(400).json({ error: "Geçersiz gün" });
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Geçersiz veri" });
    await ensureDefaults();
    await db
      .update(workingHoursTable)
      .set(parsed.data)
      .where(eq(workingHoursTable.dayOfWeek, day));
    const rows = await db.select().from(workingHoursTable).orderBy(workingHoursTable.dayOfWeek);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
