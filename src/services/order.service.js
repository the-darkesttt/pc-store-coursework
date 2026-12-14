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

// видаляти можна лише замовлення, які ще не стали частиною історії продажів
const DELETABLE_STATUSES = ["new", "cancelled"];

export async function createOrder(body) {
    // перевіряємо дані ще до звернення до бази
    const data = validateCreateOrder(body);

    // усе всередині виконується як одне ціле, при помилці prisma робить rollback
    // запити йдуть через tx, інакше вони виконаються поза транзакцією
    return prisma.$transaction(async (tx) => {
        const customer = await customerRepository.findById(data.customerId, tx);
        if (!customer)
            throw new NotFoundError(`Клієнта ${data.customerId} не знайдено`);

        // збираємо id товарів, щоб отримати їх одним запитом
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
            // ціну беремо з бази, а не з запиту, щоб клієнт не міг її підмінити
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
        // блокуємо замовлення, щоб його не оплатили двічі одночасно
        const order = await orderRepository.lockById(orderId, tx);
        if (!order) {
            throw new NotFoundError(`Замовлення ${orderId} не знайдено`);
        }
        // статус перевіряється вже після блокування, тому він точно актуальний
        if (order.status !== "new") {
            throw new ConflictError(
                `Замовлення ${orderId} не можна оплатити: поточний статус "${order.status}"`,
            );
        }

        const items = await orderRepository.findItems(orderId, tx);
        // блокуємо товари, щоб двоє покупців не забрали останній товар одночасно
        const products = await productRepository.lockByIds(
            items.map((item) => item.product_id),
            tx,
        );

        // спочатку перевіряємо всі товари і лише потім щось змінюємо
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

        // сума рахується за цінами із замовлення, а не за поточними цінами товарів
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
        // блокування не дасть видалити замовлення, яке саме зараз оплачують
        const order = await orderRepository.lockById(orderId, tx);
        if (!order) {
            throw new NotFoundError(`Замовлення ${orderId} не знайдено`);
        }
        if (!DELETABLE_STATUSES.includes(order.status)) {
            throw new ConflictError(
                `Замовлення ${orderId} має статус "${order.status}" і не може бути видалене: воно є частиною історії продажів`,
            );
        }

        // позиції рахуємо лише для відповіді, видалить їх база каскадом
        const items = await orderRepository.findItems(orderId, tx);
        await orderRepository.deleteById(orderId, tx);

        return { order_id: orderId, deleted_items: items.length };
    });
}
