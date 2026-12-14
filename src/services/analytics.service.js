import * as analyticsRepository from "../repositories/analytics.repository.js";
import { ValidationError } from "../errors.js";
import { toPositiveInt } from "../validators.js";

export function getCategoryRevenue(query) {
    const minRevenue =
        query.minRevenue === undefined ? 0 : Number(query.minRevenue);
    if (!Number.isFinite(minRevenue) || minRevenue < 0) {
        throw new ValidationError("minRevenue має бути невід'ємним числом");
    }
    return analyticsRepository.categoryRevenueByMonth(minRevenue);
}

export function getTopProducts(query) {
    const limit = Math.min(toPositiveInt(query.limit, "limit", 3), 10);
    return analyticsRepository.topProductsByCategory(limit);
}
