import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import { createOrder } from "../../src/services/order.service.js";
import {
    ConflictError,
    NotFoundError,
    ValidationError,
} from "../../src/errors.js";
import { resetDb, createTestCustomer, createTestProduct } from "../helpers.js";

const address = { deliveryAddress: "вул. Тестова, 1", deliveryCity: "Київ" };

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Створення замовлення", () => {
    it("створює замовлення з позиціями і рахує суму", async () => {
        const customer = await createTestCustomer();
        const cpu = await createTestProduct({ price: 8999 });
        const gpu = await createTestProduct({ price: 13499 });

        const order = await createOrder({
            customerId: customer.customer_id,
            ...address,
            items: [
                { productId: cpu.product_id, quantity: 1 },
                { productId: gpu.product_id, quantity: 2 },
            ],
        });

        expect(order.order_id).toBeDefined();
        expect(order.status).toBe("new");
        expect(order.items).toHaveLength(2);
        expect(order.total).toBe(35997);
    });

    it("бере ціну з бази, а не із запиту", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct({ price: 5000 });

        const order = await createOrder({
            customerId: customer.customer_id,
            ...address,
            items: [
                { productId: product.product_id, quantity: 1, unitPrice: 1 },
            ],
        });

        expect(Number(order.items[0].unit_price)).toBe(5000);
    });

    it("не зменшує залишок на складі (це робиться під час оплати)", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct({ stock: 10 });

        await createOrder({
            customerId: customer.customer_id,
            ...address,
            items: [{ productId: product.product_id, quantity: 3 }],
        });

        const updated = await prisma.product.findUnique({
            where: { product_id: product.product_id },
        });
        expect(updated.stock_quantity).toBe(10);
    });

    it("недостатньо товару → ConflictError, нічого не зберігається", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct({ stock: 1 });

        await expect(
            createOrder({
                customerId: customer.customer_id,
                ...address,
                items: [{ productId: product.product_id, quantity: 5 }],
            }),
        ).rejects.toThrow(ConflictError);

        expect(await prisma.customer_order.count()).toBe(0);
    });

    it("видалений товар → NotFoundError", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct({ deleted: true });

        await expect(
            createOrder({
                customerId: customer.customer_id,
                ...address,
                items: [{ productId: product.product_id, quantity: 1 }],
            }),
        ).rejects.toThrow(NotFoundError);
    });

    it("неіснуючий клієнт → NotFoundError", async () => {
        const product = await createTestProduct();

        await expect(
            createOrder({
                customerId: 999,
                ...address,
                items: [{ productId: product.product_id, quantity: 1 }],
            }),
        ).rejects.toThrow(NotFoundError);
    });

    it("порожній список товарів → ValidationError", async () => {
        const customer = await createTestCustomer();

        await expect(
            createOrder({
                customerId: customer.customer_id,
                ...address,
                items: [],
            }),
        ).rejects.toThrow(ValidationError);
    });

    it("дубль товару → порушення UNIQUE і повний ROLLBACK", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct();

        await expect(
            createOrder({
                customerId: customer.customer_id,
                ...address,
                items: [
                    { productId: product.product_id, quantity: 1 },
                    { productId: product.product_id, quantity: 1 },
                ],
            }),
        ).rejects.toMatchObject({ code: "P2002" });

        expect(await prisma.customer_order.count()).toBe(0);
        expect(await prisma.order_item.count()).toBe(0);
    });
});
