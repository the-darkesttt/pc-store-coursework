import prisma from "../db.js";

export function findById(categoryId) {
    return prisma.category.findUnique({ where: { category_id: categoryId } });
}
