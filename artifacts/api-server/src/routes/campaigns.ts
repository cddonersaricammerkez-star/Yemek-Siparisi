import { Router, type IRouter } from "express";
import { db, campaignsTable, menuItemsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

// Item stored in DB:
//   { type:"menu",   id:5, campaignPrice:90 }
//   { type:"custom", name:"...", price:200, category:"Özel" }

router.get("/campaigns/active/raw", async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(campaignsTable)
      .where(eq(campaignsTable.isActive, true))
      .orderBy(campaignsTable.createdAt)
      .limit(1);
    if (rows.length === 0) return res.json(null);
    const campaign = rows[0];
    res.json({
      id: campaign.id,
      title: campaign.title,
      items: campaign.itemIds,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "DB hatası" });
  }
});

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
    const storedItems: any[] = (campaign.itemIds as any[]) ?? [];

    // Separate menu vs custom
    const menuEntries = storedItems.filter(i => i.type === "menu" && i.id);
    const customEntries = storedItems.filter(i => i.type === "custom");

    // Fetch menu items from DB for menu entries
    const menuIds = menuEntries.map(i => i.id);
    let dbItems: any[] = [];
    if (menuIds.length > 0) {
      dbItems = await db.select().from(menuItemsTable).where(inArray(menuItemsTable.id, menuIds));
    }

    // Build final items list, preserving order
    const items = storedItems.map(stored => {
      if (stored.type === "menu") {
        const dbItem = dbItems.find(d => d.id === stored.id);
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
        // custom item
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

    res.json({ id: campaign.id, title: campaign.title, isActive: campaign.isActive, items });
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
});

router.post("/campaigns", async (req, res) => {
  try {
    const parsed = campaignSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Geçersiz veri" });

    await db.update(campaignsTable).set({ isActive: false });

    const [campaign] = await db
      .insert(campaignsTable)
      .values({ title: parsed.data.title, itemIds: parsed.data.items as any, isActive: true })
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
