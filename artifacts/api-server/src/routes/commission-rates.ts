import { Router, type IRouter } from "express";
import { db, commissionRatesTable, restaurantsTable } from "@workspace/db";
import { desc, eq, isNull, lte, or } from "drizzle-orm";

const router: IRouter = Router();

const SUPER_ADMIN = (req: any, res: any, next: any) => {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Erişim reddedildi" });
    return;
  }
  next();
};

// GET /api/commission-rates — tüm tarifeleri listele (yeniden eskiye)
// ?restaurantId=X sadece o restoranın tarifelerini + global (null) tarifeleri döner
router.get("/commission-rates", SUPER_ADMIN, async (req, res) => {
  try {
    const rates = await db
      .select({
        id: commissionRatesTable.id,
        restaurantId: commissionRatesTable.restaurantId,
        restaurantName: restaurantsTable.name,
        dailyFee: commissionRatesTable.dailyFee,
        commissionPerOrder: commissionRatesTable.commissionPerOrder,
        effectiveFrom: commissionRatesTable.effectiveFrom,
        note: commissionRatesTable.note,
        createdAt: commissionRatesTable.createdAt,
      })
      .from(commissionRatesTable)
      .leftJoin(restaurantsTable, eq(commissionRatesTable.restaurantId, restaurantsTable.id))
      .orderBy(desc(commissionRatesTable.effectiveFrom), desc(commissionRatesTable.createdAt));
    res.json(rates);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

// POST /api/commission-rates — yeni tarife ekle
// body: { dailyFee, commissionPerOrder, effectiveFrom, note?, restaurantId? }
router.post("/commission-rates", SUPER_ADMIN, async (req, res) => {
  try {
    const { dailyFee, commissionPerOrder, effectiveFrom, note, restaurantId } = req.body;
    if (
      typeof dailyFee !== "number" || dailyFee < 0 ||
      typeof commissionPerOrder !== "number" || commissionPerOrder < 0 ||
      typeof effectiveFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)
    ) {
      res.status(400).json({ error: "Geçersiz veri" });
      return;
    }
    const rId = restaurantId != null ? Number(restaurantId) : null;
    const [inserted] = await db
      .insert(commissionRatesTable)
      .values({ dailyFee, commissionPerOrder, effectiveFrom, note: note ?? null, restaurantId: rId })
      .returning();
    res.json(inserted);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Sunucu hatası" });
  }
});

export default router;
