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
    if (dateFrom) dateFilter += ` AND o.created_at >= '${dateFrom}'::date`;
    if (dateTo) dateFilter += ` AND o.created_at < ('${dateTo}'::date + INTERVAL '1 day')`;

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

function sqlStr(val: string): string {
  return "'" + String(val).replace(/'/g, "''") + "'";
}

function sqlJson(val: any): string {
  return "'" + JSON.stringify(val).replace(/'/g, "''") + "'::jsonb";
}

export default router;
