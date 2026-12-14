import { Router } from "express";
import * as customerService from "../services/customer.service.js";

const router = Router();

// id клієнта береться з адреси, фільтри з параметрів після знака питання
router.get("/:id/orders", async (req, res) => {
    const result = await customerService.getCustomerOrders(
        req.params.id,
        req.query,
    );
    res.json(result);
});

export default router;
