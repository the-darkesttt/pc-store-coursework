import { describe, it, expect } from "vitest";
import { calculateTotal } from "../../src/calculations.js";

describe("calculateTotal", () => {
    it("рахує суму позицій: ціна × кількість", () => {
        const items = [
            { unit_price: "10.00", quantity: 2 },
            { unit_price: "15.50", quantity: 1 },
        ];
        expect(calculateTotal(items)).toBe(35.5);
    });

    it("прибирає похибку дробових чисел", () => {
        const items = [
            { unit_price: 0.1, quantity: 1 },
            { unit_price: 0.2, quantity: 1 },
        ];
        expect(calculateTotal(items)).toBe(0.3);
    });

    it("для порожнього списку повертає 0", () => {
        expect(calculateTotal([])).toBe(0);
    });
});