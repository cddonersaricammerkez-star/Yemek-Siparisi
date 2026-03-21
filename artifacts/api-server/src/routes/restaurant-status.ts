import { Router, type IRouter } from "express";
import { db, restaurantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();
const RESTAURANT_ID = 3;

router.get("/restaurant-status", async (_req, res) => {
  try {
    const rows = await db
      .select({ isOpen: restaurantsTable.isOpen, closedUntil: restaurantsTable.closedUntil })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID));

    let isOpen = rows[0]?.isOpen ?? true;
    let closedUntil = rows[0]?.closedUntil ?? null;

    if (!isOpen && closedUntil && new Date(closedUntil) <= new Date()) {
      await db
        .update(restaurantsTable)
        .set({ isOpen: true, closedUntil: null })
        .where(eq(restaurantsTable.id, RESTAURANT_ID));
      isOpen = true;
      closedUntil = null;
    }

    res.json({ isOpen, closedUntil: closedUntil ? closedUntil.toISOString() : null });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status", async (req, res) => {
  try {
    const { isOpen, closedUntil } = req.body;
    if (typeof isOpen !== "boolean") return res.status(400).json({ error: "isOpen boolean olmalı" });

    const closedUntilDate: Date | null =
      closedUntil ? new Date(closedUntil) : null;

    await db
      .update(restaurantsTable)
      .set({ isOpen, closedUntil: closedUntilDate })
      .where(eq(restaurantsTable.id, RESTAURANT_ID));

    res.json({ isOpen, closedUntil: closedUntilDate ? closedUntilDate.toISOString() : null });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
