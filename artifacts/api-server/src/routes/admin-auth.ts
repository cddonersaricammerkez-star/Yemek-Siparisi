import { Router, type IRouter } from "express";
import { db, adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";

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
    res.json({ id: user.id, username: user.username });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/admin/users", async (_req, res) => {
  try {
    const users = await db.select({ id: adminUsersTable.id, username: adminUsersTable.username, createdAt: adminUsersTable.createdAt }).from(adminUsersTable).orderBy(adminUsersTable.createdAt);
    res.json(users);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/admin/users", async (req, res) => {
  try {
    const parsed = z.object({ username: z.string().min(3), password: z.string().min(4) }).safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Kullanıcı adı min 3, şifre min 4 karakter olmalı" }); return; }
    const { username, password } = parsed.data;
    const existing = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username));
    if (existing.length > 0) { res.status(409).json({ error: "Bu kullanıcı adı zaten kullanılıyor" }); return; }
    const passwordHash = await bcrypt.hash(password, 10);
    const [user] = await db.insert(adminUsersTable).values({ username, passwordHash }).returning({ id: adminUsersTable.id, username: adminUsersTable.username, createdAt: adminUsersTable.createdAt });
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

export default router;
