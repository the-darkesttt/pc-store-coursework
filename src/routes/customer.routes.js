import { Router } from "express";
import * as customerService from "../services/customer.service.js";

const router = Router();

router.get("/:id/orders", async (req, res) => {
    const result = await customerService.getCustomerOrders(
        req.params.id,
        req.query,
    );
    res.json(result);
});

export default router;
