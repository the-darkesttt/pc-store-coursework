import prisma from "../db.js";

export function createWithItems(
    { customerId, deliveryAddress, deliveryCity, items },
    db = prisma,
) {
    return db.customer_order.create({
        data: {
            customer_id: customerId,
            delivery_address: deliveryAddress,
            delivery_city: deliveryCity,
            items: {
                create: items.map((item) => ({
                    product_id: item.productId,
                    quantity: item.quantity,
                    unit_price: item.unitPrice,
                })),
            },
        },
        include: {
            items: {
                include: { product: { select: { name: true, sku: true } } },
            },
        },
    });
}

export async function lockById(orderId, db = prisma) {
    const rows = await db.$queryRaw`
        SELECT order_id, status
        FROM customer_order
        WHERE order_id = ${orderId}
        FOR UPDATE`;
    return rows[0] ?? null;
}

export function findItems(orderId, db = prisma) {
    return db.order_item.findMany({ where: { order_id: orderId } });
}

export function markAsPaid(orderId, db = prisma) {
    return db.customer_order.update({
        where: { order_id: orderId },
        data: { status: "paid" },
        include: {
            items: {
                include: { product: { select: { name: true, sku: true } } },
            },
            payment: true,
        },
    });
}

export function deleteById(orderId, db = prisma) {
    return db.customer_order.delete({ where: { order_id: orderId } });
}

export async function findByCustomer({ customerId, status, skip, take }) {
    const where = status
        ? { customer_id: customerId, status }
        : { customer_id: customerId };

    const items = await prisma.customer_order.findMany({
        where,
        orderBy: { ordered_at: "desc" },
        skip,
        take,
        select: {
            order_id: true,
            status: true,
            ordered_at: true,
            delivery_city: true,
            payment: { select: { amount: true, method: true } },
            _count: { select: { items: true } },
        },
    });
    const total = await prisma.customer_order.count({ where });

    return { items, total };
}
