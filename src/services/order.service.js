import prisma from "../db.js";
import * as customerRepository from "../repositories/customer.repository.js";
import * as productRepository from "../repositories/product.repository.js";
import * as orderRepository from "../repositories/order.repository.js";
import { ConflictError, NotFoundError } from "../errors.js";
import { validateCreateOrder } from "../validators.js";
import { calculateTotal } from "../calculations.js";

export async function createOrder(body) {
    const data = validateCreateOrder(body);

    return prisma.$transaction(async (tx) => {
        const customer = await customerRepository.findById(data.customerId, tx);
        if (!customer)
            throw new NotFoundError(`Клієнта ${data.customerId} не знайдено`);

        const productIds = data.items.map((item) => item.productId);
        const products = await productRepository.findActiveByIds(
            productIds,
            tx,
        );

        const items = data.items.map((item) => {
            const product = products.find(
                (p) => p.product_id === item.productId,
            );
            if (!product) {
                throw new NotFoundError(
                    `Товар ${item.productId} не знайдено або він більше не продається`,
                );
            }
            if (product.stock_quantity < item.quantity) {
                throw new ConflictError(
                    `Недостатньо товару "${product.name}": на складі ${product.stock_quantity}, замовлено ${item.quantity}`,
                );
            }
            return { ...item, unitPrice: product.current_price };
        });

        const order = await orderRepository.createWithItems(
            { ...data, items },
            tx,
        );
        return { ...order, total: calculateTotal(order.items) };
    });
}
