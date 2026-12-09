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
