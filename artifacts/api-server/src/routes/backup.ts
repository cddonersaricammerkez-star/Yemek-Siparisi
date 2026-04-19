import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

function requireSuperAdmin(req: Request, res: Response): boolean {
  if (req.headers["x-super-admin"] !== "true") {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

// ─── GET /api/backup/restaurant-orders/:restaurantId ─────────────────────────
// Dışa aktar: tüm siparişler + alt tablolar JSON olarak
router.get("/backup/restaurant-orders/:restaurantId", async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;

  const restaurantId = parseInt(req.params["restaurantId"] ?? "");
  if (isNaN(restaurantId)) {
    res.status(400).json({ error: "Geçersiz restoran ID" });
    return;
  }

  const dateFrom = req.query["dateFrom"] as string | undefined;
  const dateTo = req.query["dateTo"] as string | undefined;

  try {
    let dateFilter = "";
    if (dateFrom) dateFilter += ` AND created_at >= '${dateFrom}'::date`;
    if (dateTo) dateFilter += ` AND created_at < ('${dateTo}'::date + INTERVAL '1 day')`;

    const ordersResult = await db.execute(
      sql.raw(`SELECT * FROM orders WHERE restaurant_id = ${restaurantId}${dateFilter} ORDER BY id`)
    );
    const orders = ordersResult.rows;
    const orderIds = orders.map((o: any) => o.id as number);

    let orderMessages: any[] = [];
    let ratings: any[] = [];
    let courierRatings: any[] = [];
    let courierTransfers: any[] = [];
    let courierNotifications: any[] = [];
    let courierNotificationReads: any[] = [];

    if (orderIds.length > 0) {
      const idList = orderIds.join(",");

      const msgRes = await db.execute(sql.raw(`SELECT * FROM order_messages WHERE order_id IN (${idList}) ORDER BY id`));
      orderMessages = msgRes.rows;

      const ratRes = await db.execute(sql.raw(`SELECT * FROM ratings WHERE order_id IN (${idList}) ORDER BY id`));
      ratings = ratRes.rows;

      const cRatRes = await db.execute(sql.raw(`SELECT * FROM courier_ratings WHERE order_id IN (${idList}) ORDER BY id`));
      courierRatings = cRatRes.rows;

      const ctRes = await db.execute(sql.raw(`SELECT * FROM courier_transfers WHERE order_id IN (${idList}) ORDER BY id`));
      courierTransfers = ctRes.rows;
    }

    const cnRes = await db.execute(sql.raw(`SELECT * FROM courier_notifications WHERE restaurant_id = ${restaurantId} ORDER BY id`));
    courierNotifications = cnRes.rows;
    const cnIds = courierNotifications.map((n: any) => n.id as number);
    if (cnIds.length > 0) {
      const cnIdList = cnIds.join(",");
      const cnrRes = await db.execute(sql.raw(`SELECT * FROM courier_notification_reads WHERE notification_id IN (${cnIdList}) ORDER BY id`));
      courierNotificationReads = cnrRes.rows;
    }

    const restaurantRes = await db.execute(sql.raw(`SELECT id, name, authorized_name FROM restaurants WHERE id = ${restaurantId}`));
    const restaurant = restaurantRes.rows[0] ?? { id: restaurantId, name: "" };

    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      restaurantId,
      restaurantName: (restaurant as any).name,
      dateFrom: dateFrom ?? null,
      dateTo: dateTo ?? null,
      counts: {
        orders: orders.length,
        orderMessages: orderMessages.length,
        ratings: ratings.length,
        courierRatings: courierRatings.length,
        courierTransfers: courierTransfers.length,
        courierNotifications: courierNotifications.length,
        courierNotificationReads: courierNotificationReads.length,
      },
      data: {
        orders,
        orderMessages,
        ratings,
        courierRatings,
        courierTransfers,
        courierNotifications,
        courierNotificationReads,
      },
    };

    const filename = `yedek-restoran-${restaurantId}-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.json(payload);
  } catch (err) {
    console.error("Backup export error:", err);
    res.status(500).json({ error: "Dışa aktarma başarısız" });
  }
});

// ─── DELETE /api/backup/restaurant-orders/:restaurantId ──────────────────────
// Sil: restorana ait siparişleri ve alt tabloları sil
router.delete("/backup/restaurant-orders/:restaurantId", async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;

  const restaurantId = parseInt(req.params["restaurantId"] ?? "");
  if (isNaN(restaurantId)) {
    res.status(400).json({ error: "Geçersiz restoran ID" });
    return;
  }

  const dateFrom = req.query["dateFrom"] as string | undefined;
  const dateTo = req.query["dateTo"] as string | undefined;

  try {
    let dateFilter = "";
    if (dateFrom) dateFilter += ` AND created_at >= '${dateFrom}'::date`;
    if (dateTo) dateFilter += ` AND created_at < ('${dateTo}'::date + INTERVAL '1 day')`;

    const ordersResult = await db.execute(
      sql.raw(`SELECT id FROM orders WHERE restaurant_id = ${restaurantId}${dateFilter}`)
    );
    const orderIds = (ordersResult.rows as any[]).map((r) => r.id as number);

    let deletedOrders = 0;
    let deletedMessages = 0;
    let deletedRatings = 0;
    let deletedCourierRatings = 0;
    let deletedTransfers = 0;
    let deletedNotifications = 0;
    let deletedNotificationReads = 0;

    if (orderIds.length > 0) {
      const idList = orderIds.join(",");
      const msgDel = await db.execute(sql.raw(`DELETE FROM order_messages WHERE order_id IN (${idList})`));
      deletedMessages = (msgDel as any).rowCount ?? 0;
      const ratDel = await db.execute(sql.raw(`DELETE FROM ratings WHERE order_id IN (${idList})`));
      deletedRatings = (ratDel as any).rowCount ?? 0;
      const cRatDel = await db.execute(sql.raw(`DELETE FROM courier_ratings WHERE order_id IN (${idList})`));
      deletedCourierRatings = (cRatDel as any).rowCount ?? 0;
      const ctDel = await db.execute(sql.raw(`DELETE FROM courier_transfers WHERE order_id IN (${idList})`));
      deletedTransfers = (ctDel as any).rowCount ?? 0;
      const ordDel = await db.execute(sql.raw(`DELETE FROM orders WHERE id IN (${idList})`));
      deletedOrders = (ordDel as any).rowCount ?? 0;
    }

    const cnRes = await db.execute(sql.raw(`SELECT id FROM courier_notifications WHERE restaurant_id = ${restaurantId}`));
    const cnIds = (cnRes.rows as any[]).map((r) => r.id as number);
    if (cnIds.length > 0) {
      const cnIdList = cnIds.join(",");
      const cnrDel = await db.execute(sql.raw(`DELETE FROM courier_notification_reads WHERE notification_id IN (${cnIdList})`));
      deletedNotificationReads = (cnrDel as any).rowCount ?? 0;
      const cnDel = await db.execute(sql.raw(`DELETE FROM courier_notifications WHERE id IN (${cnIdList})`));
      deletedNotifications = (cnDel as any).rowCount ?? 0;
    }

    res.json({
      success: true,
      deleted: {
        orders: deletedOrders,
        orderMessages: deletedMessages,
        ratings: deletedRatings,
        courierRatings: deletedCourierRatings,
        courierTransfers: deletedTransfers,
        courierNotifications: deletedNotifications,
        courierNotificationReads: deletedNotificationReads,
      },
    });
  } catch (err) {
    console.error("Backup delete error:", err);
    res.status(500).json({ error: "Silme işlemi başarısız" });
  }
});

// ─── POST /api/backup/restore ────────────────────────────────────────────────
// Geri yükle: JSON body ile siparişleri ve alt tabloları geri yükle
router.post("/backup/restore", async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;

  const body = req.body as any;
  if (!body || body.version !== 1 || !body.data) {
    res.status(400).json({ error: "Geçersiz yedek dosyası formatı" });
    return;
  }

  const { orders, orderMessages, ratings, courierRatings, courierTransfers, courierNotifications, courierNotificationReads } = body.data;

  let restoredOrders = 0;
  let restoredMessages = 0;
  let restoredRatings = 0;
  let restoredCourierRatings = 0;
  let restoredTransfers = 0;
  let restoredNotifications = 0;
  let restoredNotificationReads = 0;

  try {
    if (orders?.length) {
      for (const o of orders) {
        await db.execute(sql.raw(`
          INSERT INTO orders (
            id, daily_number, monthly_number, phone_number, restaurant_id, courier_id,
            items, delivery_address, note, payment_method, total_price, status, order_type,
            table_number, waiter_name, rejection_reason, admin_updated, courier_name,
            courier_rejection_reason, courier_rejected_at, pending_courier_rejection,
            messaging_closed, estimated_delivery_minutes, price_edited, discount_percent,
            auto_approved, accepted_at, departed_at, delivered_at, rejected_at,
            scheduled_delivery_time, created_at
          ) VALUES (
            ${o.id}, ${o.daily_number ?? "NULL"}, ${o.monthly_number ?? "NULL"},
            ${sqlStr(o.phone_number)}, ${o.restaurant_id}, ${o.courier_id ?? "NULL"},
            ${sqlJson(o.items)}, ${sqlStr(o.delivery_address ?? "")}, ${o.note ? sqlStr(o.note) : "NULL"},
            ${sqlStr(o.payment_method)}, ${o.total_price}, ${sqlStr(o.status)},
            ${sqlStr(o.order_type ?? "delivery")}, ${o.table_number ?? "NULL"}, ${o.waiter_name ? sqlStr(o.waiter_name) : "NULL"},
            ${o.rejection_reason ? sqlStr(o.rejection_reason) : "NULL"},
            ${o.admin_updated ? "true" : "false"}, ${o.courier_name ? sqlStr(o.courier_name) : "NULL"},
            ${o.courier_rejection_reason ? sqlStr(o.courier_rejection_reason) : "NULL"},
            ${o.courier_rejected_at ? sqlStr(o.courier_rejected_at) : "NULL"},
            ${o.pending_courier_rejection ? "true" : "false"},
            ${o.messaging_closed ? "true" : "false"},
            ${o.estimated_delivery_minutes ?? "NULL"}, ${o.price_edited ? "true" : "false"},
            ${o.discount_percent ?? "NULL"}, ${o.auto_approved ? "true" : "false"},
            ${o.accepted_at ? sqlStr(o.accepted_at) : "NULL"},
            ${o.departed_at ? sqlStr(o.departed_at) : "NULL"},
            ${o.delivered_at ? sqlStr(o.delivered_at) : "NULL"},
            ${o.rejected_at ? sqlStr(o.rejected_at) : "NULL"},
            ${o.scheduled_delivery_time ? sqlStr(o.scheduled_delivery_time) : "NULL"},
            ${sqlStr(o.created_at)}
          ) ON CONFLICT (id) DO NOTHING
        `));
        restoredOrders++;
      }
    }

    if (orderMessages?.length) {
      for (const m of orderMessages) {
        await db.execute(sql.raw(`
          INSERT INTO order_messages (id, order_id, sender, text, read_by_restaurant, read_by_customer, created_at)
          VALUES (${m.id}, ${m.order_id}, ${sqlStr(m.sender)}, ${sqlStr(m.text)},
            ${m.read_by_restaurant ? "true" : "false"}, ${m.read_by_customer ? "true" : "false"}, ${sqlStr(m.created_at)})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredMessages++;
      }
    }

    if (ratings?.length) {
      for (const r of ratings) {
        await db.execute(sql.raw(`
          INSERT INTO ratings (id, rating, comment, phone_number, order_id, created_at)
          VALUES (${r.id}, ${r.rating}, ${r.comment ? sqlStr(r.comment) : "NULL"},
            ${r.phone_number ? sqlStr(r.phone_number) : "NULL"}, ${r.order_id ?? "NULL"}, ${sqlStr(r.created_at)})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredRatings++;
      }
    }

    if (courierRatings?.length) {
      for (const cr of courierRatings) {
        await db.execute(sql.raw(`
          INSERT INTO courier_ratings (id, courier_id, rating, order_id, created_at)
          VALUES (${cr.id}, ${cr.courier_id}, ${cr.rating}, ${cr.order_id ?? "NULL"}, ${sqlStr(cr.created_at)})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredCourierRatings++;
      }
    }

    if (courierTransfers?.length) {
      for (const ct of courierTransfers) {
        await db.execute(sql.raw(`
          INSERT INTO courier_transfers (id, code, order_id, from_courier_id, from_courier_name, to_courier_id, to_courier_name, status, created_at, completed_at)
          VALUES (${ct.id}, ${sqlStr(ct.code)}, ${ct.order_id}, ${ct.from_courier_id}, ${sqlStr(ct.from_courier_name)},
            ${ct.to_courier_id ?? "NULL"}, ${ct.to_courier_name ? sqlStr(ct.to_courier_name) : "NULL"},
            ${sqlStr(ct.status)}, ${sqlStr(ct.created_at)}, ${ct.completed_at ? sqlStr(ct.completed_at) : "NULL"})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredTransfers++;
      }
    }

    if (courierNotifications?.length) {
      for (const cn of courierNotifications) {
        await db.execute(sql.raw(`
          INSERT INTO courier_notifications (id, restaurant_id, courier_id, message, sent_at)
          VALUES (${cn.id}, ${cn.restaurant_id}, ${cn.courier_id ?? "NULL"}, ${sqlStr(cn.message)}, ${sqlStr(cn.sent_at)})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredNotifications++;
      }
    }

    if (courierNotificationReads?.length) {
      for (const cnr of courierNotificationReads) {
        await db.execute(sql.raw(`
          INSERT INTO courier_notification_reads (id, notification_id, courier_id, read_at)
          VALUES (${cnr.id}, ${cnr.notification_id}, ${cnr.courier_id}, ${sqlStr(cnr.read_at)})
          ON CONFLICT (id) DO NOTHING
        `));
        restoredNotificationReads++;
      }
    }

    await syncSequences();

    res.json({
      success: true,
      restored: {
        orders: restoredOrders,
        orderMessages: restoredMessages,
        ratings: restoredRatings,
        courierRatings: restoredCourierRatings,
        courierTransfers: restoredTransfers,
        courierNotifications: restoredNotifications,
        courierNotificationReads: restoredNotificationReads,
      },
    });
  } catch (err) {
    console.error("Backup restore error:", err);
    res.status(500).json({ error: "Geri yükleme başarısız: " + String(err) });
  }
});

async function syncSequences() {
  const tables = [
    ["orders", "orders_id_seq"],
    ["order_messages", "order_messages_id_seq"],
    ["ratings", "ratings_id_seq"],
    ["courier_ratings", "courier_ratings_id_seq"],
    ["courier_transfers", "courier_transfers_id_seq"],
    ["courier_notifications", "courier_notifications_id_seq"],
    ["courier_notification_reads", "courier_notification_reads_id_seq"],
  ];
  for (const [table, seq] of tables) {
    try {
      await db.execute(sql.raw(`SELECT setval('${seq}', COALESCE((SELECT MAX(id) FROM ${table}), 1))`));
    } catch (_) {}
  }
}

// ─── GET /api/backup/full/:restaurantId ──────────────────────────────────────
// TAM yedek: restoran için tüm verileri dışa aktar (admin panel kullanır)
router.get("/backup/full/:restaurantId", async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const restaurantId = parseInt(req.params["restaurantId"] ?? "");
  if (isNaN(restaurantId)) { res.status(400).json({ error: "Geçersiz restoran ID" }); return; }

  // Her sorguyu güvenli şekilde çalıştır — hata varsa boş dizi döner
  const safe = async (sql_: string): Promise<any[]> => {
    try { return (await db.execute(sql.raw(sql_))).rows as any[]; }
    catch (e) { console.warn("Backup query skipped:", String(e).slice(0, 120)); return []; }
  };

  try {
    const restaurantRows = await safe(`SELECT * FROM restaurants WHERE id = ${restaurantId}`);

    // restaurant_id'ye göre filtreli tablolar
    const menuItems       = await safe(`SELECT * FROM menu_items WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const menuCategories  = await safe(`SELECT * FROM menu_categories WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const menuOptions     = await safe(`SELECT * FROM menu_options WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const personnel       = await safe(`SELECT * FROM personnel WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const kasaEntries     = await safe(`SELECT * FROM kasa_entries WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const addressBook     = await safe(`SELECT * FROM customer_address_book WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const appConfigs      = await safe(`SELECT * FROM app_configs WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const commissionRates = await safe(`SELECT * FROM commission_rates WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const courierNotifications = await safe(`SELECT * FROM courier_notifications WHERE restaurant_id = ${restaurantId} ORDER BY id`);

    // Global tablolar (restaurant_id filtresi yok)
    const couriers     = await safe(`SELECT * FROM couriers ORDER BY id`);
    const workingHours = await safe(`SELECT * FROM working_hours ORDER BY id`);
    const socialLinks  = await safe(`SELECT * FROM social_links ORDER BY id`);
    const campaigns    = await safe(`SELECT * FROM campaigns ORDER BY id`);

    // Kuryeye bağlı tahsilatlar
    const courierIds = couriers.map((c: any) => c.id as number);
    let cashCollections: any[] = [];
    if (courierIds.length > 0) {
      cashCollections = await safe(`SELECT * FROM cash_collections WHERE courier_id IN (${courierIds.join(",")}) ORDER BY id`);
    }

    // Siparişler ve alt tabloları
    const orders = await safe(`SELECT * FROM orders WHERE restaurant_id = ${restaurantId} ORDER BY id`);
    const orderIds = orders.map((o: any) => o.id as number);

    let orderMessages: any[] = [];
    let ratings: any[] = [];
    let courierRatings: any[] = [];
    let courierTransfers: any[] = [];
    if (orderIds.length > 0) {
      const idList = orderIds.join(",");
      orderMessages    = await safe(`SELECT * FROM order_messages WHERE order_id IN (${idList}) ORDER BY id`);
      ratings          = await safe(`SELECT * FROM ratings WHERE order_id IN (${idList}) ORDER BY id`);
      courierRatings   = await safe(`SELECT * FROM courier_ratings WHERE order_id IN (${idList}) ORDER BY id`);
      courierTransfers = await safe(`SELECT * FROM courier_transfers WHERE order_id IN (${idList}) ORDER BY id`);
    }

    const cnIds = courierNotifications.map((n: any) => n.id as number);
    let courierNotificationReads: any[] = [];
    if (cnIds.length > 0) {
      courierNotificationReads = await safe(`SELECT * FROM courier_notification_reads WHERE notification_id IN (${cnIds.join(",")}) ORDER BY id`);
    }

    const data = {
      restaurant: restaurantRows[0] ?? null,
      menuItems, menuCategories, menuOptions, couriers, personnel,
      workingHours, socialLinks, campaigns, kasaEntries, addressBook,
      cashCollections, appConfigs, commissionRates, orders, orderMessages,
      ratings, courierRatings, courierTransfers, courierNotifications, courierNotificationReads,
    };

    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(data)) {
      if (Array.isArray(v)) counts[k] = v.length;
    }

    const payload = { version: 2, exportedAt: new Date().toISOString(), restaurantId, restaurantName: restaurantRows[0]?.name ?? "", counts, data };

    const filename = `cd-yedek-${restaurantId}-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.json(payload);
  } catch (err) {
    console.error("Full backup export error:", err);
    res.status(500).json({ error: "Dışa aktarma başarısız: " + String(err) });
  }
});

// ─── POST /api/backup/full/restore ──────────────────────────────────────────
// TAM geri yükleme — sütun adlarını doğrudan veri satırından okur (şemadan bağımsız)
router.post("/backup/full/restore", async (req: Request, res: Response) => {
  if (!requireSuperAdmin(req, res)) return;
  const body = req.body as any;
  if (!body || !body.version || !body.data || !body.restaurantId) {
    res.status(400).json({ error: "Geçersiz yedek dosyası formatı" });
    return;
  }

  const d = body.data;
  const results: Record<string, number> = {};

  // Satırdan sütunları dinamik oku, ON CONFLICT (id) DO NOTHING ile ekle
  const upsertRows = async (tableName: string, rows: any[]) => {
    if (!rows?.length) { results[tableName] = 0; return; }
    let count = 0;
    for (const row of rows) {
      const cols = Object.keys(row).filter(k => k !== "__proto__");
      if (!cols.length) continue;
      const values = cols.map(c => {
        const v = row[c];
        if (v === null || v === undefined) return "NULL";
        if (typeof v === "boolean") return v ? "true" : "false";
        if (typeof v === "number") return String(v);
        if (typeof v === "object") return sqlJson(v);
        return sqlStr(String(v));
      });
      try {
        await db.execute(sql.raw(
          `INSERT INTO ${tableName} (${cols.join(",")}) VALUES (${values.join(",")}) ON CONFLICT (id) DO NOTHING`
        ));
        count++;
      } catch (_) {}
    }
    results[tableName] = count;
  };

  try {
    // Restore sırası: bağımlılık zinciri gözetilmeli (FK kısıtları)
    await upsertRows("menu_categories", d.menuCategories ?? []);
    await upsertRows("menu_items", d.menuItems ?? []);
    await upsertRows("menu_options", d.menuOptions ?? []);
    await upsertRows("couriers", d.couriers ?? []);
    await upsertRows("personnel", d.personnel ?? []);
    await upsertRows("working_hours", d.workingHours ?? []);
    await upsertRows("social_links", d.socialLinks ?? []);
    await upsertRows("campaigns", d.campaigns ?? []);
    await upsertRows("kasa_entries", d.kasaEntries ?? []);
    await upsertRows("customer_address_book", d.addressBook ?? []);
    await upsertRows("cash_collections", d.cashCollections ?? []);
    await upsertRows("app_configs", d.appConfigs ?? []);
    await upsertRows("commission_rates", d.commissionRates ?? []);
    await upsertRows("orders", d.orders ?? []);
    await upsertRows("order_messages", d.orderMessages ?? []);
    await upsertRows("ratings", d.ratings ?? []);
    await upsertRows("courier_ratings", d.courierRatings ?? []);
    await upsertRows("courier_transfers", d.courierTransfers ?? []);
    await upsertRows("courier_notifications", d.courierNotifications ?? []);
    await upsertRows("courier_notification_reads", d.courierNotificationReads ?? []);

    // Sequence senkronizasyonu
    const seqTables = [
      "menu_categories","menu_items","menu_options","couriers","personnel",
      "working_hours","social_links","campaigns","kasa_entries","customer_address_book",
      "cash_collections","app_configs","commission_rates","orders","order_messages",
      "ratings","courier_ratings","courier_transfers","courier_notifications","courier_notification_reads",
    ];
    for (const t of seqTables) {
      try { await db.execute(sql.raw(`SELECT setval(pg_get_serial_sequence('${t}','id'), COALESCE((SELECT MAX(id) FROM ${t}),1))`)); } catch (_) {}
    }

    res.json({ success: true, restored: results });
  } catch (err) {
    console.error("Full backup restore error:", err);
    res.status(500).json({ error: "Geri yükleme başarısız: " + String(err) });
  }
});

function sqlStr(val: string): string {
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function sqlJson(val: any): string {
  return "'" + JSON.stringify(val).replace(/'/g, "''") + "'::jsonb";
}

export default router;
