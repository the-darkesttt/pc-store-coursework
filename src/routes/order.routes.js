import { Router } from "express";
import * as orderService from "../services/order.service.js";

const router = Router();

router.post("/", async (req, res) => {
    const order = await orderService.createOrder(req.body);
    res.status(201).json(order);
});

router.post("/:id/pay", async (req, res) => {
    const order = await orderService.payOrder(req.params.id, req.body);
    res.json(order);
});

export default router;
