import { describe, it, expect, beforeEach, afterAll } from "vitest";
import prisma from "../../src/db.js";
import { getCatalog } from "../../src/services/product.service.js";
import { NotFoundError, ValidationError } from "../../src/errors.js";
import { resetDb, createTestCategory, createTestProduct } from "../helpers.js";

beforeEach(resetDb);
afterAll(() => prisma.$disconnect());

describe("Каталог товарів", () => {
    it("повертає тільки товари категорії без видалених, від найдорожчого", async () => {
        const gpus = await createTestCategory("Відеокарти");
        const cpus = await createTestCategory("Процесори");
        await createTestProduct({ price: 100, categoryId: gpus.category_id });
        await createTestProduct({ price: 300, categoryId: gpus.category_id });
        await createTestProduct({ price: 200, categoryId: gpus.category_id });
        await createTestProduct({
            price: 500,
            categoryId: gpus.category_id,
            deleted: true,
        });
        await createTestProduct({ price: 999, categoryId: cpus.category_id });

        const result = await getCatalog({
            categoryId: String(gpus.category_id),
            sort: "desc",
        });

        expect(result.total).toBe(3);
        expect(result.items.map((p) => Number(p.current_price))).toEqual([
            300, 200, 100,
        ]);
    });

    it("розбиває результат на сторінки", async () => {
        const category = await createTestCategory();
        for (let i = 1; i <= 5; i++) {
            await createTestProduct({
                price: i * 100,
                categoryId: category.category_id,
            });
        }

        const result = await getCatalog({
            categoryId: String(category.category_id),
            limit: "2",
            page: "3",
        });

        expect(result.total).toBe(5);
        expect(result.items).toHaveLength(1);
        expect(Number(result.items[0].current_price)).toBe(500);
    });

    it("неіснуюча категорія → NotFoundError", async () => {
        await expect(getCatalog({ categoryId: "999" })).rejects.toThrow(
            NotFoundError,
        );
    });

    it("некоректний sort → ValidationError", async () => {
        const category = await createTestCategory();
        await expect(
            getCatalog({
                categoryId: String(category.category_id),
                sort: "random",
            }),
        ).rejects.toThrow(ValidationError);
    });
});
