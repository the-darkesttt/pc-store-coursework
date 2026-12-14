import prisma from "../db.js";
import { Prisma } from "@prisma/client";

export async function findByCategory({ categoryId, sort, skip, take }) {
    const where = {
        // товари з датою видалення в каталог не потрапляють
        deleted_at: null,
        // у товару є хоча б один зв'язок з цією категорією через product_category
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
    // загальна кількість з тим самим фільтром потрібна для пагінації
    const total = await prisma.product.count({ where });

    return { items, total };
}

// усі потрібні товари одним запитом замість окремого запиту на кожен
export function findActiveByIds(productIds, db = prisma) {
    return db.product.findMany({
        where: { product_id: { in: productIds }, deleted_at: null },
    });
}

// for update блокує рядки товарів до кінця транзакції, щоб двоє не купили останній товар одночасно
// order by product_id потрібен, щоб усі транзакції блокували рядки в одному порядку і не чекали одна на одну вічно
// join з prisma перетворює масив id на безпечний список параметрів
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
        // віднімання робить сама база, а не js
        data: { stock_quantity: { decrement: quantity } },
    });
}

// шукаємо без фільтра deleted_at, щоб відрізнити неіснуючий товар від уже видаленого
export function findById(productId, db = prisma) {
    return db.product.findUnique({ where: { product_id: productId } });
}

// м'яке видалення, рядок залишається в базі, лише отримує дату видалення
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
