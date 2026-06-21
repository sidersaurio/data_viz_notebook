import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { edaRouter } from "./eda";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/eda", edaRouter);

export default router;
