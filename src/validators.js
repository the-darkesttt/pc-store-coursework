import { ValidationError } from "./errors.js";

// значення з адреси завжди приходить рядком, тому перетворюємо його на ціле додатне число
export function toPositiveInt(value, name, defaultValue) {
    if (value === undefined) return defaultValue;

    // на відміну від parseInt тут рядок на кшталт 12abc не пройде перевірку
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
    // знак питання з крапкою не дає впасти, якщо тіла запиту немає взагалі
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

    // перевіряємо кожну позицію, index потрібен для зрозумілого тексту помилки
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
        // у результат потрапляють лише потрібні поля, усе зайве з запиту відкидається
        return { productId, quantity };
    });

    return { customerId, deliveryAddress, deliveryCity, items };
}

// той самий список, що й у check обмеженні таблиці payment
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
