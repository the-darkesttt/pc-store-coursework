import prisma from "../db.js";

export function create({ orderId, amount, method }, db = prisma) {
    return db.payment.create({
        data: {
            order_id: orderId,
            amount,
            method,
            // справжньої платіжної системи немає, тому оплата одразу успішна
            status: "completed",
            paid_at: new Date(),
        },
    });
}
