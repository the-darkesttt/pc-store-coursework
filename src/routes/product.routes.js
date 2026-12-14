import { Router } from "express";
import * as productService from "../services/product.service.js";

const router = Router();

router.get("/", async (req, res) => {
    const result = await productService.getCatalog(req.query);
    res.json(result);
});

router.delete("/:id", async (req, res) => {
    const product = await productService.deleteProduct(req.params.id);
    res.json(product);
});

export default router;
