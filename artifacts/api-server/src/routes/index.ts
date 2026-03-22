import { Router, type IRouter } from "express";
import healthRouter from "./health";
import restaurantsRouter from "./restaurants";
import ordersRouter from "./orders";
import menuRouter from "./menu";
import couriersRouter from "./couriers";
import adminAuthRouter from "./admin-auth";
import storageRouter from "./storage";
import workingHoursRouter from "./working-hours";
import restaurantStatusRouter from "./restaurant-status";
import campaignsRouter from "./campaigns";
import socialLinksRouter from "./social-links";
import personnelRouter from "./personnel";
import messagesRouter from "./messages";
import ratingsRouter from "./ratings";
import courierNotificationsRouter from "./courier-notifications";
import aiCostRouter from "./ai-cost";

const router: IRouter = Router();

router.use(healthRouter);
router.use(restaurantsRouter);
router.use(ordersRouter);
router.use(menuRouter);
router.use(couriersRouter);
router.use(adminAuthRouter);
router.use(storageRouter);
router.use(workingHoursRouter);
router.use(restaurantStatusRouter);
router.use(campaignsRouter);
router.use(socialLinksRouter);
router.use(personnelRouter);
router.use(messagesRouter);
router.use(ratingsRouter);
router.use(courierNotificationsRouter);
router.use(aiCostRouter);

export default router;
