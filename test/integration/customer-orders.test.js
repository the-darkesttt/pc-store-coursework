import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import { getCustomerOrders } from "../../src/services/customer.service.js";
import { createOrder, payOrder } from "../../src/services/order.service.js";
import { NotFoundError, ValidationError } from "../../src/errors.js";
import { resetDb, createTestCustomer, createTestProduct } from "../helpers.js";

async function orderFor(customer, product, orderedAt) {
    const order = await createOrder({
        customerId: customer.customer_id,
        deliveryAddress: "вул. Тестова, 1",
        deliveryCity: "Київ",
        items: [{ productId: product.product_id, quantity: 1 }],
    });
    await prisma.customer_order.update({
        where: { order_id: order.order_id },
        data: { ordered_at: new Date(orderedAt) },
    });
    return order;
}

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Замовлення клієнта", () => {
    it("повертає лише замовлення цього клієнта, нові першими", async () => {
        const anna = await createTestCustomer();
        const boris = await createTestCustomer();
        const product = await createTestProduct();
        const older = await orderFor(anna, product, "2026-10-01");
        const newer = await orderFor(anna, product, "2026-11-01");
        await orderFor(boris, product, "2026-11-05");

        const result = await getCustomerOrders(anna.customer_id, {});

        expect(result.total).toBe(2);
        expect(result.items.map((o) => o.order_id)).toEqual([
            newer.order_id,
            older.order_id,
        ]);
    });

    it("фільтрує за статусом", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct();
        const paid = await orderFor(customer, product, "2026-10-01");
        await orderFor(customer, product, "2026-11-01");
        await payOrder(paid.order_id, { method: "card" });

        const result = await getCustomerOrders(customer.customer_id, {
            status: "paid",
        });

        expect(result.total).toBe(1);
        expect(result.items[0].order_id).toBe(paid.order_id);
        expect(Number(result.items[0].payment.amount)).toBe(1000);
    });

    it("розбиває результат на сторінки", async () => {
        const customer = await createTestCustomer();
        const product = await createTestProduct();
        for (let day = 1; day <= 5; day++) {
            await orderFor(customer, product, `2026-11-0${day}`);
        }

        const result = await getCustomerOrders(customer.customer_id, {
            limit: "2",
            page: "3",
        });

        expect(result.total).toBe(5);
        expect(result.items).toHaveLength(1);
    });

    it("неіснуючий клієнт → NotFoundError", async () => {
        await expect(getCustomerOrders(999, {})).rejects.toThrow(NotFoundError);
    });

    it("невідомий статус → ValidationError", async () => {
        const customer = await createTestCustomer();

        await expect(
            getCustomerOrders(customer.customer_id, { status: "lost" }),
        ).rejects.toThrow(ValidationError);
    });
});
