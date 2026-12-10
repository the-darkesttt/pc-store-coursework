import { describe, it, expect } from "vitest";
import { toPositiveInt, validateCreateOrder } from "../../src/validators.js";
import { ValidationError } from "../../src/errors.js";

describe("toPositiveInt", () => {
    it("перетворює рядок на число", () => {
        expect(toPositiveInt("5", "x")).toBe(5);
    });

    it("повертає значення за замовчуванням, якщо значення немає", () => {
        expect(toPositiveInt(undefined, "x", 10)).toBe(10);
    });

    it.each(["abc", "0", "-3", "2.5", "12abc"])(
        'відхиляє значення "%s"',
        (value) => {
            expect(() => toPositiveInt(value, "x")).toThrow(ValidationError);
        },
    );
});

describe("validateCreateOrder", () => {
    const validBody = {
        customerId: 1,
        deliveryAddress: "  вул. Тестова, 1  ",
        deliveryCity: "Київ",
        items: [{ productId: 2, quantity: 3 }],
    };

    it("повертає очищені дані для коректного запиту", () => {
        const result = validateCreateOrder(validBody);
        expect(result.deliveryAddress).toBe("вул. Тестова, 1");
        expect(result.items).toEqual([{ productId: 2, quantity: 3 }]);
    });

    it("вимагає customerId", () => {
        expect(() =>
            validateCreateOrder({ ...validBody, customerId: undefined }),
        ).toThrow(ValidationError);
    });

    it("не приймає порожній список товарів", () => {
        expect(() => validateCreateOrder({ ...validBody, items: [] })).toThrow(
            ValidationError,
        );
    });

    it("не приймає позицію без кількості", () => {
        expect(() =>
            validateCreateOrder({ ...validBody, items: [{ productId: 2 }] }),
        ).toThrow(ValidationError);
    });
});
