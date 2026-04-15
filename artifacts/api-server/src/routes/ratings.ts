import { Router, type IRouter } from "express";
import { db, ratingsTable, courierRatingsTable, ordersTable, couriersTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";

const router: IRouter = Router();

/* ─── Restoran Puanları ─── */

router.post("/ratings", async (req, res) => {
  try {
    const { rating, orderId, comment, phoneNumber } = req.body;
    if (typeof rating !== "number" || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Geçersiz puan (1-5 arası olmalı)" });
    }
    const [row] = await db
      .insert(ratingsTable)
      .values({
        rating: Math.round(rating),
        orderId: typeof orderId === "number" ? orderId : null,
        comment: typeof comment === "string" && comment.trim() ? comment.trim() : null,
        phoneNumber: typeof phoneNumber === "string" && phoneNumber.trim() ? phoneNumber.trim() : null,
      })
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

// Yorumları listele — kurye adı ile birlikte
router.get("/ratings/comments", async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: ratingsTable.id,
        rating: ratingsTable.rating,
        comment: ratingsTable.comment,
        phoneNumber: ratingsTable.phoneNumber,
        createdAt: ratingsTable.createdAt,
        courierFirstName: couriersTable.firstName,
        courierLastName: couriersTable.lastName,
      })
      .from(ratingsTable)
      .leftJoin(ordersTable, eq(ratingsTable.orderId, ordersTable.id))
      .leftJoin(couriersTable, eq(ordersTable.courierId, couriersTable.id))
      .orderBy(desc(ratingsTable.createdAt))
      .limit(50);

    // Yorumu olmayanları filtrele
    const withComments = rows.filter(r => r.comment && r.comment.trim().length > 0);

    const masked = withComments.map(r => {
      // Kurye baş harfleri: A. Y. formatı
      const courierInitials =
        r.courierFirstName && r.courierLastName
          ? `${r.courierFirstName[0].toUpperCase()}. ${r.courierLastName[0].toUpperCase()}.`
          : null;
      return {
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        displayName: maskPhone(r.phoneNumber),
        courierInitials,
        createdAt: r.createdAt,
      };
    });

    res.json(masked);
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

// Yorum sil (admin)
router.delete("/ratings/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Geçersiz id" }); return; }
    await db.delete(ratingsTable).where(eq(ratingsTable.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "DB hatası" });
  }
});

function maskPhone(phone: string | null): string {
  if (!phone) return "Misafir";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return "Misafir";
  // 05** *** **34 formatı
  return `${digits.slice(0, 2)}** *** **${digits.slice(-2)}`;
}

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
