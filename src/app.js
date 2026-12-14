import express from "express";
import { Prisma } from "@prisma/client";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import { AppError } from "./errors.js";
import customerRoutes from "./routes/customer.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";

const app = express();
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.use("/products", productRoutes);
app.use("/orders", orderRoutes);
app.use("/customers", customerRoutes);
app.use("/analytics", analyticsRoutes);

const prismaErrors = {
    P2000: [400, "Значення занадто довге для поля"],
    P2002: [409, "Порушено унікальне обмеження"],
    P2003: [400, "Порушено обмеження зовнішнього ключа"],
};

app.use((error, req, res, next) => {
    if (error instanceof AppError) {
        return res.status(error.status).json({ error: error.message });
    }
    if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        prismaErrors[error.code]
    ) {
        const [status, message] = prismaErrors[error.code];
        return res.status(status).json({ error: message, details: error.meta });
    }
    if (error.type === "entity.parse.failed") {
        return res
            .status(400)
            .json({ error: "Некоректний JSON у тілі запиту" });
    }
    console.error(error);
    res.status(500).json({ error: "Внутрішня помилка сервера" });
});

export default app;
