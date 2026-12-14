import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import { createOrder, payOrder } from "../../src/services/order.service.js";
import {
    ConflictError,
    NotFoundError,
    ValidationError,
} from "../../src/errors.js";
import { resetDb, createTestCustomer, createTestProduct } from "../helpers.js";

async function createTestOrder(product, quantity = 1) {
    const customer = await createTestCustomer();
    return createOrder({
        customerId: customer.customer_id,
        deliveryAddress: "вул. Тестова, 1",
        deliveryCity: "Київ",
        items: [{ productId: product.product_id, quantity }],
    });
}

async function getStock(productId) {
    const product = await prisma.product.findUnique({
        where: { product_id: productId },
    });
    return product.stock_quantity;
}

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Оплата замовлення", () => {
    it("змінює статус на paid, створює оплату і зменшує залишок", async () => {
        const product = await createTestProduct({ price: 2500, stock: 10 });
        const order = await createTestOrder(product, 3);

        const paid = await payOrder(order.order_id, { method: "card" });

        expect(paid.status).toBe("paid");
        expect(Number(paid.payment.amount)).toBe(7500);
        expect(paid.payment.method).toBe("card");
        expect(await getStock(product.product_id)).toBe(7);
    });

    it("рахує суму за цінами із замовлення, а не за поточними", async () => {
        const product = await createTestProduct({ price: 1000 });
        const order = await createTestOrder(product, 2);
        await prisma.product.update({
            where: { product_id: product.product_id },
            data: { current_price: 1500 },
        });

        const paid = await payOrder(order.order_id, { method: "cash" });

        expect(Number(paid.payment.amount)).toBe(2000);
    });

    it("неіснуюче замовлення → NotFoundError", async () => {
        await expect(payOrder(999, { method: "card" })).rejects.toThrow(
            NotFoundError,
        );
    });

    it("невідомий спосіб оплати → ValidationError", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);

        await expect(
            payOrder(order.order_id, { method: "bitcoin" }),
        ).rejects.toThrow(ValidationError);
    });

    it("повторна оплата → ConflictError", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await payOrder(order.order_id, { method: "card" });

        await expect(
            payOrder(order.order_id, { method: "card" }),
        ).rejects.toThrow(ConflictError);
    });

    it("скасоване замовлення → ConflictError", async () => {
        const product = await createTestProduct();
        const order = await createTestOrder(product);
        await prisma.customer_order.update({
            where: { order_id: order.order_id },
            data: { status: "cancelled" },
        });

        await expect(
            payOrder(order.order_id, { method: "card" }),
        ).rejects.toThrow(ConflictError);
    });

    it("товару вже не вистачає → ConflictError, нічого не змінюється", async () => {
        const product = await createTestProduct({ stock: 5 });
        const first = await createTestOrder(product, 3);
        const second = await createTestOrder(product, 3);
        await payOrder(first.order_id, { method: "card" });

        await expect(
            payOrder(second.order_id, { method: "card" }),
        ).rejects.toThrow(ConflictError);

        const secondAfter = await prisma.customer_order.findUnique({
            where: { order_id: second.order_id },
        });
        expect(secondAfter.status).toBe("new");
        expect(await prisma.payment.count()).toBe(1);
        expect(await getStock(product.product_id)).toBe(2);
    });

    it("двоє одночасно оплачують останній товар: успішна лише одна оплата", async () => {
        const product = await createTestProduct({ stock: 1 });
        const first = await createTestOrder(product, 1);
        const second = await createTestOrder(product, 1);

        const results = await Promise.allSettled([
            payOrder(first.order_id, { method: "card" }),
            payOrder(second.order_id, { method: "cash" }),
        ]);

        const fulfilled = results.filter((r) => r.status === "fulfilled");
        const rejected = results.filter((r) => r.status === "rejected");
        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(1);
        expect(rejected[0].reason).toBeInstanceOf(ConflictError);
        expect(await getStock(product.product_id)).toBe(0);
        expect(await prisma.payment.count()).toBe(1);
    });

    it("подвійна одночасна оплата одного замовлення: проходить лише одна", async () => {
        const product = await createTestProduct({ stock: 10 });
        const order = await createTestOrder(product, 2);

        const results = await Promise.allSettled([
            payOrder(order.order_id, { method: "card" }),
            payOrder(order.order_id, { method: "card" }),
        ]);

        const rejected = results.filter((r) => r.status === "rejected");
        expect(rejected).toHaveLength(1);
        expect(rejected[0].reason).toBeInstanceOf(ConflictError);
        expect(await getStock(product.product_id)).toBe(8);
        expect(await prisma.payment.count()).toBe(1);
    });
});
