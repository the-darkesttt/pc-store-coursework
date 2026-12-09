import { Router } from "express";
import * as orderService from "../services/order.service.js";

const router = Router();

router.post("/", async (req, res) => {
    const order = await orderService.createOrder(req.body);
    res.status(201).json(order);
});

export default router;
