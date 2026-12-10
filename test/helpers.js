import prisma from "../src/db.js";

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
