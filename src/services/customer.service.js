import * as customerRepository from "../repositories/customer.repository.js";
import * as orderRepository from "../repositories/order.repository.js";
import { NotFoundError, ValidationError } from "../errors.js";
import { toPositiveInt } from "../validators.js";

const ORDER_STATUSES = ["new", "paid", "shipped", "delivered", "cancelled"];

export async function getCustomerOrders(customerIdParam, query) {
    const customerId = toPositiveInt(customerIdParam, "id клієнта");
    const page = toPositiveInt(query.page, "page", 1);
    const limit = Math.min(toPositiveInt(query.limit, "limit", 10), 50);

    // статус необов'язковий, перевіряємо його лише якщо передали
    const status = query.status;
    if (status !== undefined && !ORDER_STATUSES.includes(status)) {
        throw new ValidationError(
            `status має бути одним із: ${ORDER_STATUSES.join(", ")}`,
        );
    }

    // без цієї перевірки для неіснуючого клієнта повернувся б просто порожній список
    const customer = await customerRepository.findById(customerId);
    if (!customer) {
        throw new NotFoundError(`Клієнта ${customerId} не знайдено`);
    }

    const { items, total } = await orderRepository.findByCustomer({
        customerId,
        status,
        skip: (page - 1) * limit,
        take: limit,
    });

    return { customer: customer.full_name, page, limit, total, items };
}
