import { Router } from "express";
import * as analyticsService from "../services/analytics.service.js";

const router = Router();

router.get("/category-revenue", async (req, res) => {
    res.json(await analyticsService.getCategoryRevenue(req.query));
});

router.get("/top-products", async (req, res) => {
    res.json(await analyticsService.getTopProducts(req.query));
});

export default router;
