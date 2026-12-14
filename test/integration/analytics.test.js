import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import {
    getCategoryRevenue,
    getTopProducts,
} from "../../src/services/analytics.service.js";
import { payOrder } from "../../src/services/order.service.js";
import { ValidationError } from "../../src/errors.js";
import {
    resetDb,
    createTestCategory,
    createTestProduct,
    createTestOrder,
} from "../helpers.js";

async function sell(product, quantity, orderedAt = "2026-11-10") {
    const order = await createTestOrder(product, quantity);
    await payOrder(order.order_id, { method: "card" });
    await prisma.customer_order.update({
        where: { order_id: order.order_id },
        data: { ordered_at: new Date(orderedAt) },
    });
}

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Виручка за категоріями по місяцях", () => {
    it("рахує лише оплачені замовлення", async () => {
        const category = await createTestCategory("Відеокарти");
        const product = await createTestProduct({
            price: 1000,
            categoryId: category.category_id,
        });
        await sell(product, 2);
        await createTestOrder(product, 5);

        const rows = await getCategoryRevenue({});

        expect(rows).toHaveLength(1);
        expect(rows[0].category).toBe("Відеокарти");
        expect(rows[0].order_count).toBe(1);
        expect(rows[0].items_sold).toBe(2);
        expect(Number(rows[0].revenue)).toBe(2000);
    });

    it("групує за місяцями, свіжі місяці першими", async () => {
        const category = await createTestCategory();
        const product = await createTestProduct({
            price: 100,
            categoryId: category.category_id,
        });
        await sell(product, 1, "2026-10-15");
        await sell(product, 3, "2026-11-15");

        const rows = await getCategoryRevenue({});

        expect(rows.map((r) => r.month)).toEqual(["2026-11", "2026-10"]);
        expect(rows.map((r) => Number(r.revenue))).toEqual([300, 100]);
    });

    it("товар у двох категоріях враховується в кожній", async () => {
        const gpus = await createTestCategory("Відеокарти");
        const gaming = await createTestCategory("Для ігрового ПК");
        const product = await createTestProduct({
            price: 500,
            categoryId: gpus.category_id,
        });
        await prisma.product_category.create({
            data: {
                product_id: product.product_id,
                category_id: gaming.category_id,
            },
        });
        await sell(product, 1);

        const rows = await getCategoryRevenue({});

        expect(rows).toHaveLength(2);
        expect(rows.every((r) => Number(r.revenue) === 500)).toBe(true);
    });

    it("HAVING відкидає групи з меншою виручкою", async () => {
        const big = await createTestCategory("Велика");
        const small = await createTestCategory("Мала");
        await sell(
            await createTestProduct({
                price: 2000,
                categoryId: big.category_id,
            }),
            1,
        );
        await sell(
            await createTestProduct({
                price: 500,
                categoryId: small.category_id,
            }),
            1,
        );

        const rows = await getCategoryRevenue({ minRevenue: "1000" });

        expect(rows).toHaveLength(1);
        expect(rows[0].category).toBe("Велика");
    });

    it("від'ємний minRevenue → ValidationError", () => {
        expect(() => getCategoryRevenue({ minRevenue: "-5" })).toThrow(
            ValidationError,
        );
    });
});

describe("Топ товарів у кожній категорії", () => {
    it("нумерує товари за виручкою і обрізає за limit", async () => {
        const category = await createTestCategory();
        for (const price of [100, 400, 300, 200]) {
            await sell(
                await createTestProduct({
                    price,
                    categoryId: category.category_id,
                }),
                1,
            );
        }

        const rows = await getTopProducts({ limit: "3" });

        expect(rows.map((r) => r.rank_in_category)).toEqual([1, 2, 3]);
        expect(rows.map((r) => Number(r.revenue))).toEqual([400, 300, 200]);
    });

    it("рейтинг рахується окремо для кожної категорії", async () => {
        const first = await createTestCategory("А");
        const second = await createTestCategory("Б");
        await sell(
            await createTestProduct({
                price: 900,
                categoryId: first.category_id,
            }),
            1,
        );
        await sell(
            await createTestProduct({
                price: 100,
                categoryId: second.category_id,
            }),
            1,
        );

        const rows = await getTopProducts({ limit: "1" });

        expect(rows).toHaveLength(2);
        expect(rows.every((r) => r.rank_in_category === 1)).toBe(true);
    });

    it("не враховує неоплачені замовлення", async () => {
        const category = await createTestCategory();
        const product = await createTestProduct({
            categoryId: category.category_id,
        });
        await createTestOrder(product, 3);

        const rows = await getTopProducts({});

        expect(rows).toHaveLength(0);
    });

    it("некоректний limit → ValidationError", () => {
        expect(() => getTopProducts({ limit: "abc" })).toThrow(ValidationError);
    });
});
