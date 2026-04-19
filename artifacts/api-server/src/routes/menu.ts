import { Router, type IRouter } from "express";
import { db, menuItemsTable, pushTokensTable } from "@workspace/db";
import { eq, sql, and } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

const menuItemSchema = z.object({
  restaurantId: z.number().int(),
  name: z.string().min(1),
  description: z.string(),
  price: z.number().positive(),
  discountPrice: z.number().positive().nullable().optional(),
  campaignLabel: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  category: z.string().min(1),
  available: z.boolean().optional().default(true),
});

async function sendPushNotification(title: string, body: string) {
  try {
    const tokens = await db.select().from(pushTokensTable);
    if (tokens.length === 0) return;

    const messages = tokens.map((t) => ({
      to: t.token,
      sound: "default",
      title,
      body,
    }));

    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(messages),
    });
  } catch (err) {
    console.error("Push bildirim gönderilemedi:", err);
  }
}

router.get("/menu-items", async (req, res) => {
  try {
    const restaurantId = req.query.restaurantId ? Number(req.query.restaurantId) : undefined;
    const items = await db
      .select()
      .from(menuItemsTable)
      .where(restaurantId ? eq(menuItemsTable.restaurantId, restaurantId) : undefined)
      .orderBy(menuItemsTable.category, menuItemsTable.name);
    res.json(items);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/menu-items", async (req, res) => {
  try {
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri", details: parsed.error.issues });
      return;
    }
    const [item] = await db
      .insert(menuItemsTable)
      .values({
        restaurantId: parsed.data.restaurantId,
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        discountPrice: parsed.data.discountPrice ?? null,
        campaignLabel: parsed.data.campaignLabel ?? null,
        imageUrl: parsed.data.imageUrl ?? null,
        category: parsed.data.category,
        available: parsed.data.available ?? true,
      })
      .returning();
    res.status(201).json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.put("/menu-items/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const parsed = menuItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [item] = await db
      .update(menuItemsTable)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        discountPrice: parsed.data.discountPrice ?? null,
        campaignLabel: parsed.data.campaignLabel ?? null,
        imageUrl: parsed.data.imageUrl ?? null,
        category: parsed.data.category,
        available: parsed.data.available ?? true,
      })
      .where(eq(menuItemsTable.id, id))
      .returning();
    if (!item) {
      res.status(404).json({ error: "Ürün bulunamadı" });
      return;
    }
    res.json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/menu-items/:id/discount", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({
      discountPrice: z.number().positive().nullable(),
      campaignLabel: z.string().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [item] = await db
      .update(menuItemsTable)
      .set({
        discountPrice: parsed.data.discountPrice,
        campaignLabel: parsed.data.campaignLabel,
      })
      .where(eq(menuItemsTable.id, id))
      .returning();
    if (!item) {
      res.status(404).json({ error: "Ürün bulunamadı" });
      return;
    }

    if (parsed.data.discountPrice && parsed.data.discountPrice < item.price) {
      const label = parsed.data.campaignLabel ?? "İndirim";
      const discountPct = Math.round((1 - parsed.data.discountPrice / item.price) * 100);
      await sendPushNotification(
        `🎉 ${label}`,
        `${item.name} ürününde %${discountPct} indirim! Hemen sipariş ver.`
      );
    }

    res.json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/menu-items/category-availability", async (req, res) => {
  try {
    const schema = z.object({
      restaurantId: z.number().int(),
      category: z.string().min(1),
      available: z.boolean(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) { res.status(400).json({ error: "Geçersiz veri" }); return; }
    const { restaurantId, category, available } = parsed.data;
    await db
      .update(menuItemsTable)
      .set({ available })
      .where(and(eq(menuItemsTable.restaurantId, restaurantId), eq(menuItemsTable.category, category)));
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.delete("/menu-items/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(menuItemsTable).where(eq(menuItemsTable.id, id));
    res.status(204).send();
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.patch("/menu-items/:id/cost", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const schema = z.object({ cost: z.number().nonnegative().nullable() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [item] = await db
      .update(menuItemsTable)
      .set({ cost: parsed.data.cost })
      .where(eq(menuItemsTable.id, id))
      .returning();
    if (!item) {
      res.status(404).json({ error: "Ürün bulunamadı" });
      return;
    }
    res.json(item);
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.get("/admin/cost-schedule", async (req, res) => {
  try {
    const period = (req.query.period as string) || "daily";
    const now = new Date();
    let startDate: Date;
    if (period === "daily") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === "weekly") {
      const day = now.getDay() === 0 ? 6 : now.getDay() - 1;
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
    } else if (period === "monthly") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    const rows = await db.execute(sql`
      WITH order_items AS (
        SELECT
          elem->>'name' AS name,
          (elem->>'menuItemId')::int AS menu_item_id,
          SUM((elem->>'quantity')::int) AS total_qty,
          SUM((elem->>'price')::float * (elem->>'quantity')::int) AS total_revenue
        FROM orders
        CROSS JOIN LATERAL jsonb_array_elements(items) AS elem
        WHERE restaurant_id = 3
          AND status NOT IN ('rejected', 'cancelled')
          AND created_at >= ${startDate.toISOString()}
        GROUP BY name, menu_item_id
      )
      SELECT
        oi.name,
        oi.menu_item_id,
        oi.total_qty::int,
        oi.total_revenue::float,
        mi.cost::float,
        mi.category,
        CASE WHEN mi.cost IS NOT NULL THEN (oi.total_qty::float * mi.cost) ELSE NULL END AS total_cost,
        CASE WHEN mi.cost IS NOT NULL THEN (oi.total_revenue - oi.total_qty::float * mi.cost) ELSE NULL END AS total_profit
      FROM order_items oi
      LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
      ORDER BY oi.total_revenue DESC
    `);

    res.json(rows.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

router.post("/push-tokens", async (req, res) => {
  try {
    const schema = z.object({ token: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Geçersiz token" });
      return;
    }
    await db
      .insert(pushTokensTable)
      .values({ token: parsed.data.token })
      .onConflictDoNothing();
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
