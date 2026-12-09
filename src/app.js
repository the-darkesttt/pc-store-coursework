import express from "express";
import productRoutes from "./routes/product.routes.js";
import { AppError } from "./errors.js";

const app = express();
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.use("/products", productRoutes);

app.use((error, req, res, next) => {
    if (error instanceof AppError) {
        return res.status(error.status).json({ error: error.message });
    }
    console.error(error);
    res.status(500).json({ error: "Внутрішня помилка сервера" });
});

export default app;
