import { Router } from "express";
import { db } from "@workspace/db";
import { customerAddressBookTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router = Router();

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
