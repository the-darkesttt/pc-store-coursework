import { ValidationError } from "./errors.js";

export function toPositiveInt(value, name, defaultValue) {
    if (value === undefined) return defaultValue;

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) {
        throw new ValidationError(`${name} має бути цілим додатним числом`);
    }
    return number;
}

function requireString(value, name) {
    if (typeof value !== "string" || value.trim() === "") {
        throw new ValidationError(`${name} є обов'язковим текстовим полем`);
    }
    return value.trim();
}

export function validateCreateOrder(body) {
    const customerId = toPositiveInt(body?.customerId, "customerId");
    if (!customerId) throw new ValidationError("Потрібно вказати customerId");

    const deliveryAddress = requireString(
        body.deliveryAddress,
        "deliveryAddress",
    );
    const deliveryCity = requireString(body.deliveryCity, "deliveryCity");

    if (!Array.isArray(body.items) || body.items.length === 0) {
        throw new ValidationError("Замовлення має містити хоча б один товар");
    }

    const items = body.items.map((item, index) => {
        const productId = toPositiveInt(
            item?.productId,
            `items[${index}].productId`,
        );
        const quantity = toPositiveInt(
            item?.quantity,
            `items[${index}].quantity`,
        );
        if (!productId || !quantity) {
            throw new ValidationError(
                `items[${index}] має містити productId і quantity`,
            );
        }
        return { productId, quantity };
    });

    return { customerId, deliveryAddress, deliveryCity, items };
}

export const PAYMENT_METHODS = ["card", "cash", "bank_transfer"];

export function validatePayment(orderIdParam, body) {
    const orderId = toPositiveInt(orderIdParam, "id замовлення");

    const method = body?.method;
    if (!PAYMENT_METHODS.includes(method)) {
        throw new ValidationError(
            `method має бути одним із: ${PAYMENT_METHODS.join(", ")}`,
        );
    }

    return { orderId, method };
}
