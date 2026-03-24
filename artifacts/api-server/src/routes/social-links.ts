import { Router } from "express";
import { db, socialLinksTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router = Router();

router.get("/social-links", async (_req, res) => {
  try {
    const links = await db
      .select()
      .from(socialLinksTable)
      .orderBy(asc(socialLinksTable.sortOrder), asc(socialLinksTable.createdAt));
    res.json(links);
  } catch (e) {
    res.status(500).json({ error: "DB error" });
  }
});

router.post("/social-links", async (req, res) => {
  try {
    const { platform, url, label } = req.body as { platform: string; url: string; label?: string };
    if (!platform || !url) return res.status(400).json({ error: "platform ve url zorunlu" });

    const count = await db.select().from(socialLinksTable);
    const [link] = await db
      .insert(socialLinksTable)
      .values({ platform, url, label: label || null, sortOrder: count.length, isActive: true })
      .returning();
    res.json(link);
  } catch (e) {
    res.status(500).json({ error: "DB error" });
  }
});

router.patch("/social-links/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { platform, url, label, isActive, sortOrder } = req.body as {
      platform?: string; url?: string; label?: string; isActive?: boolean; sortOrder?: number;
    };
    const updates: Record<string, unknown> = {};
    if (platform !== undefined) updates.platform = platform;
    if (url !== undefined) updates.url = url;
    if (label !== undefined) updates.label = label;
    if (isActive !== undefined) updates.isActive = isActive;
    if (sortOrder !== undefined) updates.sortOrder = sortOrder;

    const [link] = await db
      .update(socialLinksTable)
      .set(updates)
      .where(eq(socialLinksTable.id, id))
      .returning();
    res.json(link);
  } catch (e) {
    res.status(500).json({ error: "DB error" });
  }
});

router.delete("/social-links/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(socialLinksTable).where(eq(socialLinksTable.id, id));
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: "DB error" });
  }
});

export default router;
