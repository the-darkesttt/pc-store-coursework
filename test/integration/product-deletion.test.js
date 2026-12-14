import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import {
    getCatalog,
    deleteProduct,
} from "../../src/services/product.service.js";
import { payOrder } from "../../src/services/order.service.js";
import { ConflictError, NotFoundError } from "../../src/errors.js";
import {
    resetDb,
    createTestCategory,
    createTestProduct,
    createTestOrder,
} from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("М'яке видалення товару", () => {
    it("ставить deleted_at, але рядок залишається в базі", async () => {
        const product = await createTestProduct();

        const result = await deleteProduct(product.product_id);

        expect(result.deleted_at).toBeInstanceOf(Date);
        const inDb = await prisma.product.findUnique({
            where: { product_id: product.product_id },
        });
        expect(inDb).not.toBeNull();
        expect(inDb.deleted_at).not.toBeNull();
    });

    it("видалений товар зникає з каталогу", async () => {
        const category = await createTestCategory();
        const kept = await createTestProduct({
            categoryId: category.category_id,
        });
        const removed = await createTestProduct({
            categoryId: category.category_id,
        });

        await deleteProduct(removed.product_id);

        const catalog = await getCatalog({
            categoryId: String(category.category_id),
        });
        expect(catalog.total).toBe(1);
        expect(catalog.items[0].product_id).toBe(kept.product_id);
    });

    it("видалений товар не можна замовити", async () => {
        const product = await createTestProduct();
        await deleteProduct(product.product_id);

        await expect(createTestOrder(product)).rejects.toThrow(NotFoundError);
    });

    it("старі замовлення з цим товаром залишаються без змін", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product, 2);

        await deleteProduct(product.product_id);

        const items = await prisma.order_item.findMany({
            where: { order_id: order.order_id },
        });
        expect(items).toHaveLength(1);
        expect(items[0].product_id).toBe(product.product_id);
        expect(items[0].quantity).toBe(2);
    });

    it("замовлення з товаром, видаленим після оформлення, не можна оплатити", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await deleteProduct(product.product_id);

        await expect(
            payOrder(order.order_id, { method: "card" }),
        ).rejects.toThrow(ConflictError);
    });

    it("повторне видалення → ConflictError", async () => {
        const product = await createTestProduct();
        await deleteProduct(product.product_id);

        await expect(deleteProduct(product.product_id)).rejects.toThrow(
            ConflictError,
        );
    });

    it("неіснуючий товар → NotFoundError", async () => {
        await expect(deleteProduct(999)).rejects.toThrow(NotFoundError);
    });
});
