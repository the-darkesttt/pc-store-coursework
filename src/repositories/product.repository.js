import prisma from "../db.js";
import { Prisma } from "@prisma/client";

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

export function lockByIds(productIds, db = prisma) {
    return db.$queryRaw`
        SELECT product_id, name, stock_quantity, deleted_at
        FROM product
        WHERE product_id IN (${Prisma.join(productIds)})
        ORDER BY product_id
        FOR UPDATE`;
}

export function decreaseStock(productId, quantity, db = prisma) {
    return db.product.update({
        where: { product_id: productId },
        data: { stock_quantity: { decrement: quantity } },
    });
}

export function findById(productId, db = prisma) {
    return db.product.findUnique({ where: { product_id: productId } });
}

export function softDelete(productId, db = prisma) {
    return db.product.update({
        where: { product_id: productId },
        data: { deleted_at: new Date() },
        select: {
            product_id: true,
            sku: true,
            name: true,
            deleted_at: true,
            updated_at: true,
        },
    });
}
