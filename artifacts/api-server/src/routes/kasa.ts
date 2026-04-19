import { Router, type IRouter } from "express";
import { db, kasaEntriesTable, appConfigsTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();
const DEFAULT_RESTAURANT_ID = 3;

// GET /admin/kasa?restaurantId=3&from=2024-01-01&to=2024-12-31
router.get("/admin/kasa", async (req, res) => {
  try {
    const restaurantId = parseInt(String(req.query.restaurantId)) || DEFAULT_RESTAURANT_ID;
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;

    const rows = await db
      .select()
      .from(kasaEntriesTable)
      .where(
        and(
          eq(kasaEntriesTable.restaurantId, restaurantId),
          from ? gte(kasaEntriesTable.date, from) : undefined,
          to ? lte(kasaEntriesTable.date, to) : undefined,
        )
      )
      .orderBy(kasaEntriesTable.date);

    res.json(rows);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /admin/kasa
router.post("/admin/kasa", async (req, res) => {
  try {
    const schema = z.object({
      restaurantId: z.number().int().positive().optional(),
      date: z.string().min(1),
      nakit: z.number().min(0).default(0),
      kart: z.number().min(0).default(0),
      masraflar: z.number().min(0).default(0),
      masrafNot: z.string().optional(),
      note: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const restaurantId = parsed.data.restaurantId ?? DEFAULT_RESTAURANT_ID;
    const [row] = await db
      .insert(kasaEntriesTable)
      .values({
        restaurantId,
        date: parsed.data.date,
        nakit: parsed.data.nakit,
        kart: parsed.data.kart,
        masraflar: parsed.data.masraflar,
        masrafNot: parsed.data.masrafNot ?? null,
        note: parsed.data.note ?? null,
      })
      .returning();
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ── PIN routes MUST come before /:id routes ───────────────────────────────────

// GET /admin/kasa/pin?restaurantId=3
router.get("/admin/kasa/pin", async (req, res) => {
  try {
    const restaurantId = parseInt(String(req.query.restaurantId)) || DEFAULT_RESTAURANT_ID;
    const rows = await db
      .select()
      .from(appConfigsTable)
      .where(
        and(
          eq(appConfigsTable.scope, "kasa_pin"),
          eq(appConfigsTable.restaurantId, restaurantId),
          eq(appConfigsTable.configKey, "pin")
        )
      );
    const pin = rows[0]?.configValue ?? null;
    res.json({ pin });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /admin/kasa/pin
router.post("/admin/kasa/pin", async (req, res) => {
  try {
    const schema = z.object({
      restaurantId: z.number().int().positive().optional(),
      pin: z.string().min(4).max(8),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz PIN" });
      return;
    }
    const restaurantId = parsed.data.restaurantId ?? DEFAULT_RESTAURANT_ID;
    const existing = await db
      .select()
      .from(appConfigsTable)
      .where(
        and(
          eq(appConfigsTable.scope, "kasa_pin"),
          eq(appConfigsTable.restaurantId, restaurantId),
          eq(appConfigsTable.configKey, "pin")
        )
      );
    if (existing.length > 0) {
      await db
        .update(appConfigsTable)
        .set({ configValue: parsed.data.pin })
        .where(
          and(
            eq(appConfigsTable.scope, "kasa_pin"),
            eq(appConfigsTable.restaurantId, restaurantId),
            eq(appConfigsTable.configKey, "pin")
          )
        );
    } else {
      await db.insert(appConfigsTable).values({
        scope: "kasa_pin",
        restaurantId,
        configKey: "pin",
        configValue: parsed.data.pin,
      });
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /admin/kasa/pin?restaurantId=3
router.delete("/admin/kasa/pin", async (req, res) => {
  try {
    const restaurantId = parseInt(String(req.query.restaurantId)) || DEFAULT_RESTAURANT_ID;
    await db
      .delete(appConfigsTable)
      .where(
        and(
          eq(appConfigsTable.scope, "kasa_pin"),
          eq(appConfigsTable.restaurantId, restaurantId),
          eq(appConfigsTable.configKey, "pin")
        )
      );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ── Per-entry routes ──────────────────────────────────────────────────────────

// PATCH /admin/kasa/:id
router.patch("/admin/kasa/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const schema = z.object({
      date: z.string().min(1).optional(),
      nakit: z.number().min(0).optional(),
      kart: z.number().min(0).optional(),
      masraflar: z.number().min(0).optional(),
      masrafNot: z.string().nullable().optional(),
      note: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [row] = await db
      .update(kasaEntriesTable)
      .set(parsed.data)
      .where(eq(kasaEntriesTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Kayıt bulunamadı" });
      return;
    }
    res.json(row);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// DELETE /admin/kasa/:id
router.delete("/admin/kasa/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(kasaEntriesTable).where(eq(kasaEntriesTable.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
