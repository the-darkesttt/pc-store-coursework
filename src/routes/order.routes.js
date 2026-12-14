import { Router } from "express";
import * as orderService from "../services/order.service.js";

const router = Router();

router.post("/", async (req, res) => {
    const order = await orderService.createOrder(req.body);
    res.status(201).json(order);
});

// :id з адреси потрапляє в req.params.id як рядок
router.post("/:id/pay", async (req, res) => {
    const order = await orderService.payOrder(req.params.id, req.body);
    res.json(order);
});

router.delete("/:id", async (req, res) => {
    const result = await orderService.deleteOrder(req.params.id);
    res.json(result);
});

export default router;
