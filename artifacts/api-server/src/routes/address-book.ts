import { Router } from "express";
import { db } from "@workspace/db";
import { customerAddressBookTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router = Router();

// GET /api/address-book/lookup?restaurantId=3&phone=05321234567
router.get("/lookup", async (req, res) => {
  try {
    const restaurantId = Number(req.query.restaurantId);
    const phone = String(req.query.phone || "").trim();
    if (!restaurantId || !phone) return res.status(400).json({ error: "restaurantId and phone required" });

    const rows = await db
      .select()
      .from(customerAddressBookTable)
      .where(and(eq(customerAddressBookTable.restaurantId, restaurantId), eq(customerAddressBookTable.phone, phone)));

    res.json(rows[0] ?? null);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/address-book?restaurantId=3
router.get("/", async (req, res) => {
  try {
    const restaurantId = Number(req.query.restaurantId);
    if (!restaurantId) return res.status(400).json({ error: "restaurantId required" });

    const rows = await db
      .select()
      .from(customerAddressBookTable)
      .where(eq(customerAddressBookTable.restaurantId, restaurantId))
      .orderBy(customerAddressBookTable.createdAt);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/address-book — create or update (upsert by id)
router.post("/", async (req, res) => {
  try {
    const { id, restaurantId, phone, name, homeAddress, workAddress } = req.body;
    if (!restaurantId || !phone) return res.status(400).json({ error: "restaurantId and phone required" });

    if (id) {
      // update existing
      const [updated] = await db
        .update(customerAddressBookTable)
        .set({ phone, name: name || null, homeAddress: homeAddress || "", workAddress: workAddress || "", updatedAt: new Date() })
        .where(and(eq(customerAddressBookTable.id, id), eq(customerAddressBookTable.restaurantId, restaurantId)))
        .returning();
      return res.json(updated);
    } else {
      // insert new
      const [inserted] = await db
        .insert(customerAddressBookTable)
        .values({ restaurantId, phone, name: name || null, homeAddress: homeAddress || "", workAddress: workAddress || "" })
        .returning();
      return res.json(inserted);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /api/address-book/sync-phone — upsert by (restaurantId, phone)
// Used by paket page to persist customer addresses to DB without needing a record ID.
router.post("/sync-phone", async (req, res) => {
  try {
    const { restaurantId, phone, homeAddress, name } = req.body;
    if (!restaurantId || !phone) return res.status(400).json({ error: "restaurantId and phone required" });

    const existing = await db
      .select()
      .from(customerAddressBookTable)
      .where(and(eq(customerAddressBookTable.restaurantId, restaurantId), eq(customerAddressBookTable.phone, phone)));

    if (existing.length > 0) {
      const [updated] = await db
        .update(customerAddressBookTable)
        .set({
          homeAddress: homeAddress || existing[0].homeAddress,
          name: name || existing[0].name,
          updatedAt: new Date(),
        })
        .where(and(eq(customerAddressBookTable.restaurantId, restaurantId), eq(customerAddressBookTable.phone, phone)))
        .returning();
      return res.json(updated);
    } else {
      const [inserted] = await db
        .insert(customerAddressBookTable)
        .values({ restaurantId, phone, name: name || null, homeAddress: homeAddress || "", workAddress: "" })
        .returning();
      return res.json(inserted);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/address-book/:id
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(customerAddressBookTable).where(eq(customerAddressBookTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
