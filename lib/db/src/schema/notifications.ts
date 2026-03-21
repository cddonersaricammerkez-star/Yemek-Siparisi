import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const courierNotificationsTable = pgTable("courier_notifications", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull(),
  courierId: integer("courier_id"),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
});

export const courierNotificationReadsTable = pgTable("courier_notification_reads", {
  id: serial("id").primaryKey(),
  notificationId: integer("notification_id").notNull(),
  courierId: integer("courier_id").notNull(),
  readAt: timestamp("read_at").notNull().defaultNow(),
});
