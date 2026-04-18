import { Router, type IRouter } from "express";
import { db, appConfigsTable, restaurantsTable, adminUsersTable } from "@workspace/db";
import { eq, and, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";

const router: IRouter = Router();

async function upsertConfig(
  restaurantId: number | null,
  scope: string,
  configKey: string,
  configValue: string | null
) {
  const whereClause = and(
    restaurantId != null ? eq(appConfigsTable.restaurantId, restaurantId) : isNull(appConfigsTable.restaurantId),
    eq(appConfigsTable.scope, scope),
    eq(appConfigsTable.configKey, configKey)
  );
  const existing = await db.select({ id: appConfigsTable.id }).from(appConfigsTable).where(whereClause).limit(1);
  if (existing.length > 0) {
    await db.update(appConfigsTable).set({ configValue, updatedAt: new Date() }).where(eq(appConfigsTable.id, existing[0].id));
  } else {
    await db.insert(appConfigsTable).values({ restaurantId, scope, configKey, configValue, updatedAt: new Date() });
  }
}

/* ─── GET /api/app-config ─── */
router.get("/app-config", async (req, res) => {
  try {
    const restaurantId = req.query.restaurantId ? Number(req.query.restaurantId) : null;
    const scope = (req.query.scope as string) || undefined;

    const conditions = [];
    if (restaurantId != null) conditions.push(eq(appConfigsTable.restaurantId, restaurantId));
    if (scope) conditions.push(eq(appConfigsTable.scope, scope));

    const rows = conditions.length > 0
      ? await db.select().from(appConfigsTable).where(and(...conditions))
      : await db.select().from(appConfigsTable);

    const map: Record<string, string | null> = {};
    for (const r of rows) {
      map[`${r.scope}:${r.configKey}`] = r.configValue;
    }
    res.json({ configs: rows, map });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── PUT /api/app-config ─── */
router.put("/app-config", async (req, res) => {
  if (req.headers["x-admin-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const schema = z.object({
      restaurantId: z.number().int().nullable().optional(),
      scope: z.enum(["mobile", "courier-panel", "admin-panel"]),
      configKey: z.string().min(1),
      configValue: z.string().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const { restaurantId, scope, configKey, configValue } = parsed.data;
    await upsertConfig(restaurantId ?? null, scope, configKey, configValue ?? null);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── PUT /api/app-config/bulk ─── */
router.put("/app-config/bulk", async (req, res) => {
  if (req.headers["x-admin-role"] !== "true" && req.headers["x-administrator-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const schema = z.object({
      restaurantId: z.number().int().nullable().optional(),
      scope: z.enum(["mobile", "courier-panel", "admin-panel"]),
      configs: z.record(z.string().nullable()),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const { restaurantId, scope, configs } = parsed.data;
    for (const [configKey, configValue] of Object.entries(configs)) {
      await upsertConfig(restaurantId ?? null, scope, configKey, configValue ?? null);
    }
    res.json({ ok: true, count: Object.keys(configs).length });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── GET /api/admin/restaurant-users ─── */
router.get("/admin/restaurant-users", async (req, res) => {
  if (req.headers["x-administrator-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const users = await db
      .select({
        id: adminUsersTable.id,
        username: adminUsersTable.username,
        restaurantId: adminUsersTable.restaurantId,
        restaurantName: restaurantsTable.name,
      })
      .from(adminUsersTable)
      .leftJoin(restaurantsTable, eq(adminUsersTable.restaurantId, restaurantsTable.id))
      .orderBy(restaurantsTable.name);
    res.json(users);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── PUT /api/admin/change-password ─── */
router.put("/admin/change-password", async (req, res) => {
  if (req.headers["x-administrator-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  try {
    const schema = z.object({
      restaurantId: z.number().int(),
      newUsername: z.string().min(3).optional(),
      newPassword: z.string().min(6),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri: " + parsed.error.message }); return; }
    const { restaurantId, newUsername, newPassword } = parsed.data;
    const hash = await bcrypt.hash(newPassword, 10);
    const updateData: Record<string, string> = { passwordHash: hash };
    if (newUsername) updateData.username = newUsername;
    const result = await db
      .update(adminUsersTable)
      .set(updateData)
      .where(eq(adminUsersTable.restaurantId, restaurantId))
      .returning({ id: adminUsersTable.id, username: adminUsersTable.username });
    if (result.length === 0) {
      res.status(404).json({ error: "Bu restorana ait kullanıcı bulunamadı" });
      return;
    }
    res.json({ ok: true, username: result[0].username });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── GET /api/system/support-phone (public) ─── */
router.get("/system/support-phone", async (_req, res) => {
  try {
    const rows = await db.select().from(appConfigsTable).where(
      and(isNull(appConfigsTable.restaurantId), eq(appConfigsTable.scope, "system"), eq(appConfigsTable.configKey, "supportPhone"))
    ).limit(1);
    res.json({ supportPhone: rows[0]?.configValue ?? null });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── PUT /api/system/support-phone (x-administrator-role) ─── */
router.put("/system/support-phone", async (req, res) => {
  if (req.headers["x-administrator-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" }); return;
  }
  try {
    const parsed = z.object({ supportPhone: z.string().max(30) }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const val = parsed.data.supportPhone.trim() || null;
    await upsertConfig(null, "system", "supportPhone", val);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── GET /api/system/support-email (public) ─── */
router.get("/system/support-email", async (_req, res) => {
  try {
    const rows = await db.select().from(appConfigsTable).where(
      and(isNull(appConfigsTable.restaurantId), eq(appConfigsTable.scope, "system"), eq(appConfigsTable.configKey, "supportEmail"))
    ).limit(1);
    res.json({ supportEmail: rows[0]?.configValue ?? null });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

/* ─── PUT /api/system/support-email (x-administrator-role) ─── */
router.put("/system/support-email", async (req, res) => {
  if (req.headers["x-administrator-role"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" }); return;
  }
  try {
    const parsed = z.object({ supportEmail: z.string().max(100) }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const val = parsed.data.supportEmail.trim() || null;
    await upsertConfig(null, "system", "supportEmail", val);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
