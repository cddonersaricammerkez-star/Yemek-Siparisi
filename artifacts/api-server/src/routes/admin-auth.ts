import { Router, type IRouter } from "express";
import { db, adminUsersTable, restaurantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";

const RESTAURANT_ID = 3;

const router: IRouter = Router();

router.post("/admin/login", async (req, res) => {
  try {
    const parsed = z.object({ username: z.string(), password: z.string() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz istek" }); return; }
    const { username, password } = parsed.data;
    const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username));
    if (!user) { res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı" }); return; }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) { res.status(401).json({ error: "Kullanıcı adı veya şifre hatalı" }); return; }
    res.json({ id: user.id, username: user.username, restaurantId: user.restaurantId ?? null });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/admin/users", async (_req, res) => {
  try {
    const users = await db.select({
      id: adminUsersTable.id,
      username: adminUsersTable.username,
      restaurantId: adminUsersTable.restaurantId,
      createdAt: adminUsersTable.createdAt,
    }).from(adminUsersTable).orderBy(adminUsersTable.createdAt);
    res.json(users);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/users", async (req, res) => {
  try {
    const parsed = z.object({
      username: z.string().min(3),
      password: z.string().min(4),
      restaurantId: z.number().int().nullable().optional(),
    }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Kullanıcı adı min 3, şifre min 4 karakter olmalı" }); return; }
    const { username, password, restaurantId } = parsed.data;
    const existing = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username));
    if (existing.length > 0) { res.status(409).json({ error: "Bu kullanıcı adı zaten kullanılıyor" }); return; }
    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(adminUsersTable).values({ username, passwordHash, restaurantId: restaurantId ?? null }).returning({
      id: adminUsersTable.id,
      username: adminUsersTable.username,
      restaurantId: adminUsersTable.restaurantId,
      createdAt: adminUsersTable.createdAt,
    });
    res.status(201).json(user);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/admin/users/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const users = await db.select().from(adminUsersTable);
    if (users.length <= 1) { res.status(400).json({ error: "En az bir admin kullanıcısı bulunmalıdır" }); return; }
    await db.delete(adminUsersTable).where(eq(adminUsersTable.id, id));
    res.status(204).end();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/admin/cost-pin", async (_req, res) => {
  try {
    const [r] = await db.select({ costTablePin: restaurantsTable.costTablePin }).from(restaurantsTable).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ enabled: !!(r?.costTablePin) });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/cost-pin", async (req, res) => {
  try {
    const parsed = z.object({ pin: z.string().regex(/^\d{5}$/, "PIN 5 rakamdan oluşmalıdır") }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "PIN 5 rakamdan oluşmalıdır" }); return; }
    await db.update(restaurantsTable).set({ costTablePin: parsed.data.pin }).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/admin/cost-pin", async (_req, res) => {
  try {
    await db.update(restaurantsTable).set({ costTablePin: null }).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/cost-pin/verify", async (req, res) => {
  try {
    const parsed = z.object({ pin: z.string() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz istek" }); return; }
    const [r] = await db.select({ costTablePin: restaurantsTable.costTablePin }).from(restaurantsTable).where(eq(restaurantsTable.id, RESTAURANT_ID));
    if (!r?.costTablePin) { res.json({ success: true }); return; }
    res.json({ success: parsed.data.pin === r.costTablePin });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// ─── Tahsilat PIN ─────────────────────────────────────────────────────────────
router.get("/admin/collection-pin", async (_req, res) => {
  try {
    const [r] = await db.select({ collectionPin: restaurantsTable.collectionPin }).from(restaurantsTable).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ enabled: !!(r?.collectionPin) });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/collection-pin", async (req, res) => {
  try {
    const parsed = z.object({ pin: z.string().min(4, "PIN en az 4 karakter olmalıdır") }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: parsed.error.errors[0]?.message ?? "Geçersiz PIN" }); return; }
    await db.update(restaurantsTable).set({ collectionPin: parsed.data.pin }).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/admin/collection-pin", async (_req, res) => {
  try {
    await db.update(restaurantsTable).set({ collectionPin: null }).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/collection-pin/verify", async (req, res) => {
  try {
    const parsed = z.object({ pin: z.string() }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz istek" }); return; }
    const [r] = await db.select({ collectionPin: restaurantsTable.collectionPin }).from(restaurantsTable).where(eq(restaurantsTable.id, RESTAURANT_ID));
    if (!r?.collectionPin) { res.json({ success: true, required: false }); return; }
    res.json({ success: parsed.data.pin === r.collectionPin, required: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
