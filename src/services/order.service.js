import prisma from "../db.js";
import * as customerRepository from "../repositories/customer.repository.js";
import * as productRepository from "../repositories/product.repository.js";
import * as orderRepository from "../repositories/order.repository.js";
import { ConflictError, NotFoundError } from "../errors.js";
import {
    validateCreateOrder,
    validatePayment,
    toPositiveInt,
} from "../validators.js";
import { calculateTotal } from "../calculations.js";
import * as paymentRepository from "../repositories/payment.repository.js";

const DELETABLE_STATUSES = ["new", "cancelled"];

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

export async function payOrder(orderIdParam, body) {
    const { orderId, method } = validatePayment(orderIdParam, body);

    return prisma.$transaction(async (tx) => {
        const order = await orderRepository.lockById(orderId, tx);
        if (!order) {
            throw new NotFoundError(`Замовлення ${orderId} не знайдено`);
        }
        if (order.status !== "new") {
            throw new ConflictError(
                `Замовлення ${orderId} не можна оплатити: поточний статус "${order.status}"`,
            );
        }

        const items = await orderRepository.findItems(orderId, tx);
        const products = await productRepository.lockByIds(
            items.map((item) => item.product_id),
            tx,
        );

        for (const item of items) {
            const product = products.find(
                (p) => p.product_id === item.product_id,
            );
            if (product.deleted_at) {
                throw new ConflictError(
                    `Товар "${product.name}" більше не продається`,
                );
            }
            if (product.stock_quantity < item.quantity) {
                throw new ConflictError(
                    `Недостатньо товару "${product.name}": на складі ${product.stock_quantity}, потрібно ${item.quantity}`,
                );
            }
        }

        for (const item of items) {
            await productRepository.decreaseStock(
                item.product_id,
                item.quantity,
                tx,
            );
        }

        await paymentRepository.create(
            { orderId, amount: calculateTotal(items), method },
            tx,
        );

        const paidOrder = await orderRepository.markAsPaid(orderId, tx);
        return { ...paidOrder, total: calculateTotal(paidOrder.items) };
    });
}

export async function deleteOrder(orderIdParam) {
    const orderId = toPositiveInt(orderIdParam, "id замовлення");

    return prisma.$transaction(async (tx) => {
        const order = await orderRepository.lockById(orderId, tx);
        if (!order) {
            throw new NotFoundError(`Замовлення ${orderId} не знайдено`);
        }
        if (!DELETABLE_STATUSES.includes(order.status)) {
            throw new ConflictError(
                `Замовлення ${orderId} має статус "${order.status}" і не може бути видалене: воно є частиною історії продажів`,
            );
        }

        const items = await orderRepository.findItems(orderId, tx);
        await orderRepository.deleteById(orderId, tx);

        return { order_id: orderId, deleted_items: items.length };
    });
}
