import { PrismaClient } from "@prisma/client";

// один клієнт prisma на весь застосунок, щоб не відкривати зайві підключення до бази
const prisma = new PrismaClient();

export default prisma;
