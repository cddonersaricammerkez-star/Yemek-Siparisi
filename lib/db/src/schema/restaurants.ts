import { pgTable, serial, text, real, integer, timestamp, jsonb, boolean, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const restaurantsTable = pgTable("restaurants", {
  id: serial("id").primaryKey(),
  uniqueCode: varchar("unique_code", { length: 11 }).unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  rating: real("rating").notNull().default(4.5),
  deliveryTime: text("delivery_time").notNull().default("30-45 dk"),
  minOrder: real("min_order").notNull().default(50),
  category: text("category").notNull(),
  isOpen: boolean("is_open").notNull().default(true),
  closedUntil: timestamp("closed_until"),
  schedulerOverride: boolean("scheduler_override").notNull().default(false),
  busyUntil: timestamp("busy_until"),
  marqueeText: text("marquee_text").notNull().default("📱 WhatsApp üzerinden bize sipariş verin!"),
  collectionPin: text("collection_pin"),
  costTablePin: text("cost_table_pin"),
  qrToken: varchar("qr_token", { length: 16 }),
  qrManageCode: varchar("qr_manage_code", { length: 10 }),
  autoApprove: boolean("auto_approve").notNull().default(false),
  messagingEnabled: boolean("messaging_enabled").notNull().default(true),
  phone1: text("phone1"),
  phone2: text("phone2"),
  authorizedName: text("authorized_name"),
  tcNumber: text("tc_number"),
  ownerPhone: text("owner_phone"),
  taxNumber: text("tax_number"),
  address: text("address"),
  city: text("city"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const menuItemsTable = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  name: text("name").notNull(),
  description: text("description").notNull(),
  price: real("price").notNull(),
  discountPrice: real("discount_price"),
  campaignLabel: text("campaign_label"),
  imageUrl: text("image_url"),
  category: text("category").notNull(),
  available: boolean("available").notNull().default(true),
  cost: real("cost"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const couriersTable = pgTable("couriers", {
  id: serial("id").primaryKey(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone").notNull().unique(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cashCollectionsTable = pgTable("cash_collections", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriersTable.id),
  paymentType: text("payment_type").notNull().default("cash"),
  amount: real("amount").notNull(),
  note: text("note"),
  collectedAt: timestamp("collected_at").defaultNow().notNull(),
});

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  dailyNumber: integer("daily_number"),
  monthlyNumber: integer("monthly_number"),
  phoneNumber: text("phone_number").notNull(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  courierId: integer("courier_id").references(() => couriersTable.id),
  items: jsonb("items").notNull(),
  deliveryAddress: text("delivery_address").notNull().default(""),
  note: text("note"),
  paymentMethod: text("payment_method").notNull(),
  totalPrice: real("total_price").notNull(),
  status: text("status").notNull().default("pending"),
  orderType: text("order_type").notNull().default("delivery"),
  tableNumber: integer("table_number"),
  salonZone: text("salon_zone"),
  waiterName: text("waiter_name"),
  rejectionReason: text("rejection_reason"),
  adminUpdated: boolean("admin_updated").notNull().default(false),
  courierName: text("courier_name"),
  courierRejectionReason: text("courier_rejection_reason"),
  courierRejectedAt: timestamp("courier_rejected_at"),
  pendingCourierRejection: boolean("pending_courier_rejection").notNull().default(false),
  messagingClosed: boolean("messaging_closed").notNull().default(false),
  estimatedDeliveryMinutes: integer("estimated_delivery_minutes"),
  priceEdited: boolean("price_edited").notNull().default(false),
  discountPercent: integer("discount_percent"),
  autoApproved: boolean("auto_approved").notNull().default(false),
  acceptedAt: timestamp("accepted_at"),
  departedAt: timestamp("departed_at"),
  deliveredAt: timestamp("delivered_at"),
  rejectedAt: timestamp("rejected_at"),
  scheduledDeliveryTime: text("scheduled_delivery_time"),
  deliveryKm: real("delivery_km"),
  pickupLat: real("pickup_lat"),
  pickupLng: real("pickup_lng"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const pushTokensTable = pgTable("push_tokens", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const campaignsTable = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  itemIds: jsonb("item_ids").notNull().default([]),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const workingHoursTable = pgTable("working_hours", {
  id: serial("id").primaryKey(),
  dayOfWeek: integer("day_of_week").notNull(), // 0=Pazartesi ... 6=Pazar
  isOpen: boolean("is_open").notNull().default(true),
  openTime: text("open_time").notNull().default("10:00"),
  closeTime: text("close_time").notNull().default("22:00"),
});

export const socialLinksTable = pgTable("social_links", {
  id: serial("id").primaryKey(),
  platform: text("platform").notNull(), // instagram | tiktok | twitter | facebook | youtube | whatsapp
  url: text("url").notNull(),
  label: text("label"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const personnelTable = pgTable("personnel", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  name: text("name").notNull(),
  surname: text("surname").notNull(),
  dailyWage: real("daily_wage").notNull().default(0),
  offDays: jsonb("off_days").notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orderMessagesTable = pgTable("order_messages", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => ordersTable.id),
  sender: text("sender").notNull(), // 'customer' | 'restaurant'
  text: text("text").notNull(),
  readByRestaurant: boolean("read_by_restaurant").notNull().default(false),
  readByCustomer: boolean("read_by_customer").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const adminUsersTable = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  restaurantId: integer("restaurant_id").references(() => restaurantsTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const ratingsTable = pgTable("ratings", {
  id: serial("id").primaryKey(),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  phoneNumber: text("phone_number"),
  orderId: integer("order_id").references(() => ordersTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courierRatingsTable = pgTable("courier_ratings", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriersTable.id),
  rating: integer("rating").notNull(),
  comment: text("comment"),
  orderId: integer("order_id").references(() => ordersTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appConfigsTable = pgTable("app_configs", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").references(() => restaurantsTable.id),
  scope: text("scope").notNull().default("mobile"), // mobile | courier-panel | admin-panel
  configKey: text("config_key").notNull(),
  configValue: text("config_value"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const courierNotificationsTable = pgTable("courier_notifications", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  courierId: integer("courier_id").references(() => couriersTable.id),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

export const courierNotificationReadsTable = pgTable("courier_notification_reads", {
  id: serial("id").primaryKey(),
  notificationId: integer("notification_id").notNull().references(() => courierNotificationsTable.id),
  courierId: integer("courier_id").notNull().references(() => couriersTable.id),
  readAt: timestamp("read_at").defaultNow().notNull(),
});

export const garsonNotificationsTable = pgTable("garson_notifications", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  tableNumber: integer("table_number"),
  message: text("message").notNull(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

export const garsonNotificationReadsTable = pgTable("garson_notification_reads", {
  id: serial("id").primaryKey(),
  notificationId: integer("notification_id").notNull().references(() => garsonNotificationsTable.id),
  waiterName: varchar("waiter_name", { length: 100 }).notNull(),
  readAt: timestamp("read_at").defaultNow().notNull(),
});

export const menuOptionsTable = pgTable("menu_options", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  name: varchar("name", { length: 100 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courierTransfersTable = pgTable("courier_transfers", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 6 }).notNull().unique(),
  orderId: integer("order_id").notNull().references(() => ordersTable.id),
  fromCourierId: integer("from_courier_id").notNull().references(() => couriersTable.id),
  fromCourierName: varchar("from_courier_name", { length: 200 }).notNull(),
  toCourierId: integer("to_courier_id").references(() => couriersTable.id),
  toCourierName: varchar("to_courier_name", { length: 200 }),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const courierManualTasksTable = pgTable("courier_manual_tasks", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriersTable.id),
  amount: real("amount").notNull(),
  note: text("note"),
  status: text("status").notNull().default("pending"), // pending | accepted | delivered
  createdAt: timestamp("created_at").defaultNow().notNull(),
  acceptedAt: timestamp("accepted_at"),
  deliveredAt: timestamp("delivered_at"),
});

export const customerAddressBookTable = pgTable("customer_address_book", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  phone: text("phone").notNull(),
  name: text("name"),
  homeAddress: text("home_address").notNull().default(""),
  workAddress: text("work_address").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type CustomerAddressBook = typeof customerAddressBookTable.$inferSelect;

export const insertAdminUserSchema = createInsertSchema(adminUsersTable).omit({ id: true, createdAt: true });
export type AdminUser = typeof adminUsersTable.$inferSelect;

export const insertRestaurantSchema = createInsertSchema(restaurantsTable).omit({ id: true, createdAt: true });
export const insertMenuItemSchema = createInsertSchema(menuItemsTable).omit({ id: true, createdAt: true });
export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export const insertCourierSchema = createInsertSchema(couriersTable).omit({ id: true, createdAt: true });
export const insertCashCollectionSchema = createInsertSchema(cashCollectionsTable).omit({ id: true, collectedAt: true });
export const insertOrderMessageSchema = createInsertSchema(orderMessagesTable).omit({ id: true, createdAt: true });

export const cashCollectionCodesTable = pgTable("cash_collection_codes", {
  id: serial("id").primaryKey(),
  courierId: integer("courier_id").notNull().references(() => couriersTable.id),
  code: text("code").notNull().unique(),
  amount: real("amount").notNull(),
  paymentType: text("payment_type").notNull().default("cash"),
  note: text("note"),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const phoneVerificationsTable = pgTable("phone_verifications", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull().unique(),
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courierLocationsTable = pgTable("courier_locations", {
  courierId: integer("courier_id").primaryKey().references(() => couriersTable.id),
  lat: real("lat").notNull(),
  lng: real("lng").notNull(),
  accuracy: real("accuracy"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const menuCategoriesTable = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  name: varchar("name", { length: 100 }).notNull(),
  displayOrder: integer("display_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const commissionRatesTable = pgTable("commission_rates", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").references(() => restaurantsTable.id),
  dailyFee: real("daily_fee").notNull(),
  commissionPerOrder: real("commission_per_order").notNull(),
  effectiveFrom: text("effective_from").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const kasaEntriesTable = pgTable("kasa_entries", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").notNull().references(() => restaurantsTable.id),
  date: text("date").notNull(),
  nakit: real("nakit").notNull().default(0),
  kart: real("kart").notNull().default(0),
  masraflar: real("masraflar").notNull().default(0),
  masrafNot: text("masraf_not"),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const announcementsTable = pgTable("announcements", {
  id: serial("id").primaryKey(),
  restaurantId: integer("restaurant_id").references(() => restaurantsTable.id), // null = tüm restoranlar
  message: text("message").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
});

export type Announcement = typeof announcementsTable.$inferSelect;

export type KasaEntry = typeof kasaEntriesTable.$inferSelect;

export type CommissionRate = typeof commissionRatesTable.$inferSelect;

export type Restaurant = typeof restaurantsTable.$inferSelect;
export type OrderMessage = typeof orderMessagesTable.$inferSelect;
export type MenuItem = typeof menuItemsTable.$inferSelect;
export type Order = typeof ordersTable.$inferSelect;
export type Courier = typeof couriersTable.$inferSelect;
export type CashCollection = typeof cashCollectionsTable.$inferSelect;
export type PhoneVerification = typeof phoneVerificationsTable.$inferSelect;
export type InsertRestaurant = z.infer<typeof insertRestaurantSchema>;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type InsertCourier = z.infer<typeof insertCourierSchema>;
