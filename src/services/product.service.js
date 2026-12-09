import * as productRepository from "../repositories/product.repository.js";
import * as categoryRepository from "../repositories/category.repository.js";
import { NotFoundError, ValidationError } from "../errors.js";
import { toPositiveInt } from "../validators.js";

export async function getCatalog(query) {
    const categoryId = toPositiveInt(query.categoryId, "categoryId");
    if (!categoryId) throw new ValidationError("Потрібно вказати categoryId");

    const page = toPositiveInt(query.page, "page", 1);
    const limit = Math.min(toPositiveInt(query.limit, "limit", 10), 50);

    const sort = query.sort ?? "asc";
    if (!["asc", "desc"].includes(sort)) {
        throw new ValidationError("sort може бути тільки asc або desc");
    }

    const category = await categoryRepository.findById(categoryId);
    if (!category)
        throw new NotFoundError(`Категорію ${categoryId} не знайдено`);

    const { items, total } = await productRepository.findByCategory({
        categoryId,
        sort,
        skip: (page - 1) * limit,
        take: limit,
    });

    return { category: category.name, page, limit, total, items };
}
