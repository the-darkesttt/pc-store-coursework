import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import {
    createOrder,
    payOrder,
    deleteOrder,
} from "../../src/services/order.service.js";
import { ConflictError, NotFoundError } from "../../src/errors.js";
import {
    resetDb,
    createTestCustomer,
    createTestProduct,
    createTestOrder,
    getStock,
} from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Жорстке видалення замовлення", () => {
    it("видаляє неоплачене замовлення разом з позиціями (CASCADE)", async () => {
        const customer = await createTestCustomer();
        const cpu = await createTestProduct();
        const gpu = await createTestProduct();
        const order = await createOrder({
            customerId: customer.customer_id,
            deliveryAddress: "вул. Тестова, 1",
            deliveryCity: "Київ",
            items: [
                { productId: cpu.product_id, quantity: 1 },
                { productId: gpu.product_id, quantity: 2 },
            ],
        });

        const result = await deleteOrder(order.order_id);

        expect(result).toEqual({ order_id: order.order_id, deleted_items: 2 });
        expect(await prisma.customer_order.count()).toBe(0);
        expect(await prisma.order_item.count()).toBe(0);
    });

    it("видаляє скасоване замовлення", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await prisma.customer_order.update({
            where: { order_id: order.order_id },
            data: { status: "cancelled" },
        });

        await deleteOrder(order.order_id);

        expect(await prisma.customer_order.count()).toBe(0);
    });

    it("не змінює залишок на складі", async () => {
        const product = await createTestProduct({ stock: 10 });
        const order = await createTestOrder(product, 3);

        await deleteOrder(order.order_id);

        expect(await getStock(product.product_id)).toBe(10);
    });

    it("не чіпає інші замовлення", async () => {
        const product = await createTestProduct();
        const first = await createTestOrder(product);
        const second = await createTestOrder(product);

        await deleteOrder(first.order_id);

        expect(await prisma.customer_order.count()).toBe(1);
        const secondItems = await prisma.order_item.findMany({
            where: { order_id: second.order_id },
        });
        expect(secondItems).toHaveLength(1);
    });

    it("оплачене замовлення → ConflictError, нічого не видаляється", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await payOrder(order.order_id, { method: "card" });

        await expect(deleteOrder(order.order_id)).rejects.toThrow(
            ConflictError,
        );

        expect(await prisma.customer_order.count()).toBe(1);
        expect(await prisma.order_item.count()).toBe(1);
        expect(await prisma.payment.count()).toBe(1);
    });

    it("неіснуюче замовлення → NotFoundError", async () => {
        await expect(deleteOrder(999)).rejects.toThrow(NotFoundError);
    });

    it("база сама не дає видалити оплачене замовлення (RESTRICT)", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await payOrder(order.order_id, { method: "card" });

        await expect(
            prisma.customer_order.delete({
                where: { order_id: order.order_id },
            }),
        ).rejects.toMatchObject({ code: "P2003" });
    });
});
