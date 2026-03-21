import { Router, type IRouter } from "express";
import { db, restaurantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();
const RESTAURANT_ID = 3;

router.get("/restaurant-status", async (_req, res) => {
  try {
    const rows = await db.select({ isOpen: restaurantsTable.isOpen }).from(restaurantsTable).where(eq(restaurantsTable.id, RESTAURANT_ID));
    const isOpen = rows[0]?.isOpen ?? true;
    res.json({ isOpen });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.put("/restaurant-status", async (req, res) => {
  try {
    const { isOpen } = req.body;
    if (typeof isOpen !== "boolean") return res.status(400).json({ error: "isOpen boolean olmalı" });
    await db.update(restaurantsTable).set({ isOpen }).where(eq(restaurantsTable.id, RESTAURANT_ID));
    res.json({ isOpen });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
