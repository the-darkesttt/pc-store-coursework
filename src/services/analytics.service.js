import * as analyticsRepository from "../repositories/analytics.repository.js";
import { ValidationError } from "../errors.js";
import { toPositiveInt } from "../validators.js";

export function getCategoryRevenue(query) {
    // поріг може бути дробовим або нулем, тому тут звичайне число, а не ціле додатне
    const minRevenue =
        query.minRevenue === undefined ? 0 : Number(query.minRevenue);
    if (!Number.isFinite(minRevenue) || minRevenue < 0) {
        throw new ValidationError("minRevenue має бути невід'ємним числом");
    }
    return analyticsRepository.categoryRevenueByMonth(minRevenue);
}

export function getTopProducts(query) {
    // за замовчуванням топ 3, але не більше 10
    const limit = Math.min(toPositiveInt(query.limit, "limit", 3), 10);
    return analyticsRepository.topProductsByCategory(limit);
}
