import prisma from "../db.js";

export async function findByCategory({ categoryId, sort, skip, take }) {
    const where = {
        deleted_at: null,
        categories: { some: { category_id: categoryId } },
    };

    const items = await prisma.product.findMany({
        where,
        orderBy: { current_price: sort },
        skip,
        take,
        select: {
            product_id: true,
            sku: true,
            name: true,
            current_price: true,
            stock_quantity: true,
        },
    });
    const total = await prisma.product.count({ where });

    return { items, total };
}

export function findActiveByIds(productIds, db = prisma) {
    return db.product.findMany({
        where: { product_id: { in: productIds }, deleted_at: null },
    });
}
