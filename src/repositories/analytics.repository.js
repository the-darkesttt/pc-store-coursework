import prisma from "../db.js";
import { Prisma } from "@prisma/client";

// продажем вважаються лише оплачені замовлення
export const SOLD_STATUSES = ["paid", "shipped", "delivered"];

// виручка кожної категорії по місяцях
// date_trunc обрізає дату до початку місяця, щоб усі замовлення місяця потрапили в одну групу
// count distinct рахує різні замовлення, бо після join одне замовлення повторюється для кожної позиції
// having відкидає групи, у яких виручка менша за minRevenue
// ::int потрібен, бо bigint з бази не перетворюється на json
export function categoryRevenueByMonth(minRevenue) {
    return prisma.$queryRaw`
        SELECT
            c.name AS category,
            TO_CHAR(DATE_TRUNC('month', o.ordered_at), 'YYYY-MM') AS month,
            COUNT(DISTINCT o.order_id)::int AS order_count,
            SUM(oi.quantity)::int AS items_sold,
            SUM(oi.quantity * oi.unit_price) AS revenue
        FROM customer_order o
        JOIN order_item oi ON oi.order_id = o.order_id
        JOIN product_category pc ON pc.product_id = oi.product_id
        JOIN category c ON c.category_id = pc.category_id
        WHERE o.status IN (${Prisma.join(SOLD_STATUSES)})
        GROUP BY c.name, DATE_TRUNC('month', o.ordered_at)
        HAVING SUM(oi.quantity * oi.unit_price) >= ${minRevenue}
        ORDER BY month DESC, revenue DESC`;
}

// топ товарів у кожній категорії за виручкою
// row_number нумерує товари окремо в кожній категорії завдяки partition by
// за номером можна фільтрувати лише у зовнішньому запиті, тому він рахується в cte product_sales
// product_id у сортуванні робить порядок передбачуваним, якщо виручка однакова
export function topProductsByCategory(limit) {
    return prisma.$queryRaw`
        WITH product_sales AS (
            SELECT
                c.name AS category,
                p.name AS product,
                SUM(oi.quantity)::int AS units_sold,
                SUM(oi.quantity * oi.unit_price) AS revenue,
                ROW_NUMBER() OVER (
                    PARTITION BY c.category_id
                    ORDER BY SUM(oi.quantity * oi.unit_price) DESC, p.product_id
                )::int AS rank_in_category
            FROM customer_order o
            JOIN order_item oi ON oi.order_id = o.order_id
            JOIN product p ON p.product_id = oi.product_id
            JOIN product_category pc ON pc.product_id = p.product_id
            JOIN category c ON c.category_id = pc.category_id
            WHERE o.status IN (${Prisma.join(SOLD_STATUSES)})
            GROUP BY c.category_id, c.name, p.product_id, p.name
        )
        SELECT category, rank_in_category, product, units_sold, revenue
        FROM product_sales
        WHERE rank_in_category <= ${limit}
        ORDER BY category, rank_in_category`;
}
