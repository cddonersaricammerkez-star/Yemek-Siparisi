import { Router, type IRouter } from "express";
import { db, campaignsTable, menuItemsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/campaigns/active", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.isActive, true))
      .orderBy(campaignsTable.createdAt)
      .limit(1);

    if (rows.length === 0) return res.json(null);

    const campaign = rows[0];
    const ids = (campaign.itemIds as number[]) ?? [];

    let items: any[] = [];
    if (ids.length > 0) {
      items = await db.select().from(menuItemsTable).where(inArray(menuItemsTable.id, ids));
      items = ids.map(id => items.find(i => i.id === id)).filter(Boolean);
    }

    res.json({ ...campaign, items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

const campaignSchema = z.object({
  title: z.string().min(1),
  itemIds: z.array(z.number().int().positive()),
});

router.post("/campaigns", async (req, res) => {
  try {
    const parsed = campaignSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Geçersiz veri" });

    await db.update(campaignsTable).set({ isActive: false });

    const [campaign] = await db
      .insert(campaignsTable)
      .values({ title: parsed.data.title, itemIds: parsed.data.itemIds, isActive: true })
      .returning();

    res.json(campaign);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

router.delete("/campaigns/active", async (_req, res) => {
  try {
    await db.update(campaignsTable).set({ isActive: false }).where(eq(campaignsTable.isActive, true));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
