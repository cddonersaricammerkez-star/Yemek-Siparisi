import { Router, type IRouter } from "express";
import { db, restaurantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

function getRestaurantId(req: any): number {
  const raw = req.query?.restaurantId ?? req.body?.restaurantId ?? 3;
  const id = parseInt(String(raw), 10);
  return isNaN(id) ? 3 : id;
}

router.get("/marquee-text", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const [row] = await db
      .select({ marqueeText: restaurantsTable.marqueeText })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RID));
    res.json({ marqueeText: row?.marqueeText ?? "📱 WhatsApp üzerinden bize sipariş verin!" });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/marquee-text", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const { marqueeText } = req.body;
    if (typeof marqueeText !== "string" || marqueeText.trim() === "") {
      return res.status(400).json({ error: "Geçerli bir metin girin" });
    }
    await db
      .update(restaurantsTable)
      .set({ marqueeText: marqueeText.trim() })
      .where(eq(restaurantsTable.id, RID));
    res.json({ marqueeText: marqueeText.trim() });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.get("/restaurant-status", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const rows = await db
      .select({
        isOpen: restaurantsTable.isOpen,
        closedUntil: restaurantsTable.closedUntil,
        schedulerOverride: restaurantsTable.schedulerOverride,
        busyUntil: restaurantsTable.busyUntil,
        autoApprove: restaurantsTable.autoApprove,
        messagingEnabled: restaurantsTable.messagingEnabled,
      })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RID));

    let isOpen = rows[0]?.isOpen ?? true;
    let closedUntil = rows[0]?.closedUntil ?? null;
    const schedulerOverride = rows[0]?.schedulerOverride ?? false;
    let busyUntil = rows[0]?.busyUntil ?? null;
    const now = new Date();

    if (!isOpen && closedUntil && new Date(closedUntil) <= now) {
      await db.update(restaurantsTable).set({ isOpen: true, closedUntil: null }).where(eq(restaurantsTable.id, RID));
      isOpen = true;
      closedUntil = null;
    }

    if (busyUntil && new Date(busyUntil) <= now) {
      await db.update(restaurantsTable).set({ busyUntil: null }).where(eq(restaurantsTable.id, RID));
      busyUntil = null;
    }

    const isBusy = busyUntil !== null && new Date(busyUntil) > now;
    res.json({
      isOpen,
      closedUntil: closedUntil ? closedUntil.toISOString() : null,
      schedulerOverride,
      isBusy,
      busyUntil: busyUntil ? busyUntil.toISOString() : null,
      autoApprove: rows[0]?.autoApprove ?? false,
      messagingEnabled: rows[0]?.messagingEnabled ?? true,
    });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status/busy", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const { minutes } = req.body;
    let busyUntil: Date | null = null;
    if (typeof minutes === "number" && minutes > 0) {
      busyUntil = new Date(Date.now() + minutes * 60 * 1000);
    }
    await db.update(restaurantsTable).set({ busyUntil }).where(eq(restaurantsTable.id, RID));
    res.json({ isBusy: busyUntil !== null, busyUntil: busyUntil ? busyUntil.toISOString() : null });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status/messaging", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const { messagingEnabled } = req.body;
    if (typeof messagingEnabled !== "boolean") return res.status(400).json({ error: "messagingEnabled boolean olmalı" });
    await db.update(restaurantsTable).set({ messagingEnabled }).where(eq(restaurantsTable.id, RID));
    res.json({ messagingEnabled });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status/auto-approve", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const { autoApprove } = req.body;
    if (typeof autoApprove !== "boolean") return res.status(400).json({ error: "autoApprove boolean olmalı" });
    await db.update(restaurantsTable).set({ autoApprove }).where(eq(restaurantsTable.id, RID));
    res.json({ autoApprove });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status", async (req, res) => {
  const RID = getRestaurantId(req);
  try {
    const { isOpen, closedUntil, schedulerOverride } = req.body;
    if (typeof isOpen !== "boolean") return res.status(400).json({ error: "isOpen boolean olmalı" });
    const closedUntilDate: Date | null = closedUntil ? new Date(closedUntil) : null;
    const override: boolean = isOpen && schedulerOverride === true;
    await db.update(restaurantsTable).set({ isOpen, closedUntil: closedUntilDate, schedulerOverride: override }).where(eq(restaurantsTable.id, RID));
    res.json({ isOpen, closedUntil: closedUntilDate ? closedUntilDate.toISOString() : null, schedulerOverride: override });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
