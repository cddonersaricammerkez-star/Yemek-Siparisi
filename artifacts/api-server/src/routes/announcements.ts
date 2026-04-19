import { Router, type IRouter } from "express";
import { db, announcementsTable } from "@workspace/db";
import { eq, or, isNull, and, gt } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

// GET /announcements?restaurantId=3
// Returns active announcements for the given restaurant AND broadcast ones (restaurantId=null)
router.get("/announcements", async (req, res) => {
  try {
    const restaurantId = req.query.restaurantId ? parseInt(String(req.query.restaurantId)) : null;
    const now = new Date();

    const rows = await db
      .select()
      .from(announcementsTable)
      .where(
        and(
          eq(announcementsTable.isActive, true),
          or(
            isNull(announcementsTable.expiresAt),
            gt(announcementsTable.expiresAt, now)
          ),
          restaurantId
            ? or(isNull(announcementsTable.restaurantId), eq(announcementsTable.restaurantId, restaurantId))
            : isNull(announcementsTable.restaurantId)
        )
      )
      .orderBy(announcementsTable.createdAt);

    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /admin/announcements — list all for administrator
router.get("/admin/announcements", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(announcementsTable)
      .orderBy(announcementsTable.createdAt);
    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /admin/announcements — create
router.post("/admin/announcements", async (req, res) => {
  try {
    const schema = z.object({
      restaurantId: z.number().int().positive().nullable().optional(),
      message: z.string().min(1).max(500),
      isActive: z.boolean().optional(),
      expiresAt: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri", details: parsed.error.flatten() });
      return;
    }
    const { restaurantId, message, isActive, expiresAt } = parsed.data;
    const [row] = await db
      .insert(announcementsTable)
      .values({
        restaurantId: restaurantId ?? null,
        message,
        isActive: isActive ?? true,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      })
      .returning();
    res.status(201).json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// PATCH /admin/announcements/:id
router.patch("/admin/announcements/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const schema = z.object({
      restaurantId: z.number().int().positive().nullable().optional(),
      message: z.string().min(1).max(500).optional(),
      isActive: z.boolean().optional(),
      expiresAt: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const updates: Record<string, unknown> = {};
    if (parsed.data.message !== undefined) updates.message = parsed.data.message;
    if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;
    if ("restaurantId" in parsed.data) updates.restaurantId = parsed.data.restaurantId ?? null;
    if ("expiresAt" in parsed.data) updates.expiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt as string) : null;

    const [row] = await db
      .update(announcementsTable)
      .set(updates)
      .where(eq(announcementsTable.id, id))
      .returning();
    if (!row) { res.status(404).json({ error: "Bulunamadı" }); return; }
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /admin/announcements/:id
router.delete("/admin/announcements/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(announcementsTable).where(eq(announcementsTable.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
