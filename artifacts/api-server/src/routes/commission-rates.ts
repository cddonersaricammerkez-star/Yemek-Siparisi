import { Router, type IRouter } from "express";
import { db, commissionRatesTable } from "@workspace/db";
import { desc, lte } from "drizzle-orm";

const router: IRouter = Router();

const SUPER_ADMIN = (req: any, res: any, next: any) => {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  next();
};

// GET /api/commission-rates — tüm tarifeyi listele (yeniden eskiye)
router.get("/commission-rates", SUPER_ADMIN, async (_req, res) => {
  try {
    const rates = await db
      .select()
      .from(commissionRatesTable)
      .orderBy(desc(commissionRatesTable.effectiveFrom));
    res.json(rates);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// GET /api/commission-rates/active — şu an geçerli tarife
router.get("/commission-rates/active", SUPER_ADMIN, async (_req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [rate] = await db
      .select()
      .from(commissionRatesTable)
      .where(lte(commissionRatesTable.effectiveFrom, today))
      .orderBy(desc(commissionRatesTable.effectiveFrom))
      .limit(1);
    if (!rate) {
      res.status(404).json({ error: "Tarife bulunamadı" });
      return;
    }
    res.json(rate);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /api/commission-rates — yeni tarife ekle
router.post("/commission-rates", SUPER_ADMIN, async (req, res) => {
  try {
    const { dailyFee, commissionPerOrder, effectiveFrom, note } = req.body;
    if (
      typeof dailyFee !== "number" || dailyFee < 0 ||
      typeof commissionPerOrder !== "number" || commissionPerOrder < 0 ||
      typeof effectiveFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)
    ) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const [inserted] = await db
      .insert(commissionRatesTable)
      .values({ dailyFee, commissionPerOrder, effectiveFrom, note: note ?? null })
      .returning();
    res.json(inserted);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
