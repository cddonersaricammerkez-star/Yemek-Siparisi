import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";

export const ratingsTable = pgTable("ratings", {
  id: serial("id").primaryKey(),
  rating: integer("rating").notNull(),
  orderId: integer("order_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courierRatingsTable = pgTable("courier_ratings", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull(),
  rating: integer("rating").notNull(),
  orderId: integer("order_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
