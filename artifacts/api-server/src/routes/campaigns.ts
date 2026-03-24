import { Router, type IRouter } from "express";
import { db, campaignsTable, menuItemsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

async function buildCampaignItems(campaign: any) {
  const storedItems: any[] = (campaign.itemIds as any[]) ?? [];
  const menuEntries = storedItems.filter(i => i.type === "menu" && i.id);
  const menuIds = menuEntries.map((i: any) => i.id);
  let dbItems: any[] = [];
  if (menuIds.length > 0) {
    dbItems = await db.select().from(menuItemsTable).where(inArray(menuItemsTable.id, menuIds));
  }
  const items = storedItems.map((stored: any) => {
    if (stored.type === "menu") {
      const dbItem = dbItems.find((d: any) => d.id === stored.id);
      if (!dbItem) return null;
      return {
        id: dbItem.id,
        name: dbItem.name,
        price: dbItem.price,
        discountPrice: stored.campaignPrice != null ? stored.campaignPrice : dbItem.discountPrice,
        category: dbItem.category,
        imageUrl: dbItem.imageUrl,
        campaignLabel: stored.campaignPrice != null && stored.campaignPrice < dbItem.price ? "İndirimli" : null,
      };
    } else {
      return {
        id: null,
        name: stored.name,
        price: stored.price,
        discountPrice: null,
        category: stored.category || "Özel",
        imageUrl: stored.imageUrl || null,
        campaignLabel: stored.label || null,
      };
    }
  }).filter(Boolean);
  return items;
}

// All campaigns (admin)
router.get("/campaigns", async (_req, res) => {
  try {
    const rows = await db.select().from(campaignsTable).orderBy(campaignsTable.createdAt);
    res.json(rows.map(r => ({
      id: r.id,
      title: r.title,
      isActive: r.isActive,
      createdAt: r.createdAt,
      itemCount: ((r.itemIds as any[]) ?? []).length,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

// All active campaigns with full item details (mobile)
router.get("/campaigns/active", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.isActive, true))
      .orderBy(campaignsTable.createdAt);

    if (rows.length === 0) return res.json([]);

    const result = await Promise.all(rows.map(async campaign => {
      const items = await buildCampaignItems(campaign);
      return { id: campaign.id, title: campaign.title, isActive: campaign.isActive, items };
    }));

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

// Raw single campaign for editing
router.get("/campaigns/:id/raw", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Geçersiz ID" });
    const rows = await db.select().from(campaignsTable).where(eq(campaignsTable.id, id));
    if (rows.length === 0) return res.status(404).json({ error: "Bulunamadı" });
    const campaign = rows[0];
    res.json({ id: campaign.id, title: campaign.title, items: campaign.itemIds });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

const menuItemEntrySchema = z.object({
  type: z.literal("menu"),
  id: z.number().int().positive(),
  campaignPrice: z.number().positive().optional(),
});

const customItemEntrySchema = z.object({
  type: z.literal("custom"),
  name: z.string().min(1),
  price: z.number().positive(),
  category: z.string().optional(),
  label: z.string().optional(),
  imageUrl: z.string().optional(),
});

const campaignSchema = z.object({
  title: z.string().min(1),
  items: z.array(z.union([menuItemEntrySchema, customItemEntrySchema])).min(1),
  isActive: z.boolean().optional(),
});

// Create new campaign (does NOT deactivate others)
router.post("/campaigns", async (req, res) => {
  try {
    const parsed = campaignSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Geçersiz veri" });

    const [campaign] = await db
      .insert(campaignsTable)
      .values({
        title: parsed.data.title,
        itemIds: parsed.data.items as any,
        isActive: parsed.data.isActive ?? true,
      })
      .returning();

    res.json(campaign);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

// Update specific campaign
router.patch("/campaigns/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Geçersiz ID" });

    const { title, items, isActive } = req.body;
    const updates: any = {};
    if (title !== undefined) updates.title = title;
    if (items !== undefined) updates.itemIds = items;
    if (isActive !== undefined) updates.isActive = isActive;

    if (Object.keys(updates).length === 0) return res.status(400).json({ error: "Güncellenecek alan yok" });

    const [updated] = await db
      .update(campaignsTable)
      .set(updates)
      .where(eq(campaignsTable.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Bulunamadı" });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

// Delete specific campaign
router.delete("/campaigns/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "Geçersiz ID" });
    await db.delete(campaignsTable).where(eq(campaignsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
