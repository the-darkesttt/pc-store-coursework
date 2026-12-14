import express from "express";
import { Prisma } from "@prisma/client";
import productRoutes from "./routes/product.routes.js";
import orderRoutes from "./routes/order.routes.js";
import { AppError } from "./errors.js";
import customerRoutes from "./routes/customer.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";

const app = express();

// перетворює json з тіла запиту на об'єкт у req.body
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.use("/products", productRoutes);
app.use("/orders", orderRoutes);
app.use("/customers", customerRoutes);
app.use("/analytics", analyticsRoutes);

// коди помилок бази від prisma і відповідь, яку на них повертаємо
const prismaErrors = {
    P2000: [400, "Значення занадто довге для поля"],
    P2002: [409, "Порушено унікальне обмеження"],
    P2003: [400, "Порушено обмеження зовнішнього ключа"],
};

// загальний обробник помилок, express впізнає його саме за чотирма параметрами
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
    // невідома помилка, подробиці бачимо тільки в консолі сервера
    console.error(error);
    res.status(500).json({ error: "Внутрішня помилка сервера" });
});

export default app;
