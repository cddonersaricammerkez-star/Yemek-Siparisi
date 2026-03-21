import { Router, type IRouter } from "express";
import { db, ratingsTable, courierRatingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

/* ─── Restoran Puanları ─── */

router.post("/ratings", async (req, res) => {
  try {
    const { rating, orderId } = req.body;
    if (typeof rating !== "number" || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Geçersiz puan (1-5 arası olmalı)" });
    }
    const [row] = await db
      .insert(ratingsTable)
      .values({ rating: Math.round(rating), orderId: typeof orderId === "number" ? orderId : null })
      .returning();
    res.json({ id: row.id, rating: row.rating });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.get("/ratings/stats", async (_req, res) => {
  try {
    const rows = await db.select({ rating: ratingsTable.rating }).from(ratingsTable);
    const count = rows.length;
    if (count === 0) {
      return res.json({ average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
    }
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of rows) {
      distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
      sum += r.rating;
    }
    res.json({ average: Math.round((sum / count) * 10) / 10, count, distribution });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

/* ─── Kurye Puanları ─── */

router.post("/courier-ratings", async (req, res) => {
  try {
    const { rating, courierId, orderId } = req.body;
    if (typeof rating !== "number" || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Geçersiz puan (1-5 arası olmalı)" });
    }
    if (typeof courierId !== "number") {
      return res.status(400).json({ error: "courierId gerekli" });
    }
    const [row] = await db
      .insert(courierRatingsTable)
      .values({
        courierId,
        rating: Math.round(rating),
        orderId: typeof orderId === "number" ? orderId : null,
      })
      .returning();
    res.json({ id: row.id, rating: row.rating });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

router.get("/courier-ratings/stats", async (req, res) => {
  try {
    const courierId = req.query.courierId ? Number(req.query.courierId) : null;
    const rows = courierId
      ? await db.select({ rating: courierRatingsTable.rating }).from(courierRatingsTable).where(eq(courierRatingsTable.courierId, courierId))
      : await db.select({ rating: courierRatingsTable.rating }).from(courierRatingsTable);
    const count = rows.length;
    if (count === 0) {
      return res.json({ average: 0, count: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
    }
    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    for (const r of rows) {
      distribution[r.rating] = (distribution[r.rating] ?? 0) + 1;
      sum += r.rating;
    }
    res.json({ average: Math.round((sum / count) * 10) / 10, count, distribution });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

export default router;
