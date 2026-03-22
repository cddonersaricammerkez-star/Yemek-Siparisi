import { db, restaurantsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { logger } from "./lib/logger";

const RESTAURANT_ID = 3;

export async function seedDatabase() {
  try {
    const [existing] = await db
      .select({ id: restaurantsTable.id })
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, RESTAURANT_ID));

    if (existing) {
      logger.info({ id: RESTAURANT_ID }, "Restaurant already exists, skipping seed");
      return;
    }

    await db.execute(sql`
      INSERT INTO restaurants (id, name, description, rating, delivery_time, min_order, category, is_open, auto_approve, messaging_enabled, marquee_text, collection_pin, cost_table_pin)
      VALUES (
        ${RESTAURANT_ID},
        'ÇD Döner',
        'Günlük taze döner ve Türk mutfağı lezzetleri',
        4.9,
        '30-45 dk',
        120,
        'Türk Mutfağı',
        true,
        false,
        true,
        '🔥 ÇD Döner GO''ya hoş geldiniz!',
        '0102',
        '01020'
      )
      ON CONFLICT (id) DO NOTHING
    `);

    await db.execute(sql`SELECT setval('restaurants_id_seq', GREATEST(${RESTAURANT_ID}, (SELECT MAX(id) FROM restaurants)))`);

    logger.info({ id: RESTAURANT_ID }, "Restaurant seeded successfully");
  } catch (err) {
    logger.error({ err }, "Failed to seed database");
  }
}
