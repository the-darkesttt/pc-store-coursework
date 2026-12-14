import prisma from "../src/db.js";
import { createOrder } from "../src/services/order.service.js";

let counter = 0;

export async function resetDb() {
    await prisma.$executeRaw`TRUNCATE review, shipment, payment, order_item, customer_order,
    product_category, product, category, customer RESTART IDENTITY CASCADE`;
}

export function createTestCustomer() {
    counter++;
    return prisma.customer.create({
        data: {
            full_name: `Тестовий клієнт ${counter}`,
            email: `client${counter}@test.com`,
        },
    });
}

export function createTestCategory(name = "Тестова категорія") {
    return prisma.category.create({ data: { name } });
}

export function createTestProduct({
    price = 1000,
    stock = 10,
    categoryId,
    deleted = false,
} = {}) {
    counter++;
    return prisma.product.create({
        data: {
            sku: `TEST-${counter}`,
            name: `Тестовий товар ${counter}`,
            current_price: price,
            stock_quantity: stock,
            deleted_at: deleted ? new Date() : null,
            categories: categoryId
                ? {
                      create: [
                          {
                              category: {
                                  connect: { category_id: categoryId },
                              },
                          },
                      ],
                  }
                : undefined,
        },
    });
}

export async function createTestOrder(product, quantity = 1) {
    const customer = await createTestCustomer();
    return createOrder({
        customerId: customer.customer_id,
        deliveryAddress: "вул. Тестова, 1",
        deliveryCity: "Київ",
        items: [{ productId: product.product_id, quantity }],
    });
}

export async function getStock(productId) {
    const product = await prisma.product.findUnique({
        where: { product_id: productId },
    });
    return product.stock_quantity;
}
