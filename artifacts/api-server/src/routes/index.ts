import { Router, type IRouter } from "express";
import healthRouter from "./health";
import restaurantsRouter from "./restaurants";
import ordersRouter from "./orders";

const router: IRouter = Router();

router.use(healthRouter);
router.use(restaurantsRouter);
router.use(ordersRouter);

export default router;
