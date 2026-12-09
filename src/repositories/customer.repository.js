import prisma from "../db.js";

export function findById(customerId, db = prisma) {
    return db.customer.findUnique({ where: { customer_id: customerId } });
}
