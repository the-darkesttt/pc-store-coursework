import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const categories = [
    "Процесори",
    "Відеокарти",
    "Материнські плати",
    "Оперативна пам'ять",
    "SSD-накопичувачі",
    "Блоки живлення",
    "Корпуси",
    "Для ігрового ПК",
    "Монітори",
];

const products = [
    {
        sku: "CPU-R5-7600",
        name: "AMD Ryzen 5 7600",
        price: 8999,
        stock: 15,
        cats: ["Процесори", "Для ігрового ПК"],
    },
    {
        sku: "CPU-R7-7800X3D",
        name: "AMD Ryzen 7 7800X3D",
        price: 17999,
        stock: 8,
        cats: ["Процесори", "Для ігрового ПК"],
    },
    {
        sku: "CPU-I5-14400F",
        name: "Intel Core i5-14400F",
        price: 7499,
        stock: 20,
        cats: ["Процесори"],
    },
    {
        sku: "GPU-RTX4060",
        name: "GeForce RTX 4060 8GB",
        price: 13499,
        stock: 10,
        cats: ["Відеокарти", "Для ігрового ПК"],
    },
    {
        sku: "GPU-RTX4070S",
        name: "GeForce RTX 4070 Super 12GB",
        price: 27999,
        stock: 5,
        cats: ["Відеокарти", "Для ігрового ПК"],
    },
    {
        sku: "GPU-RX7800XT",
        name: "Radeon RX 7800 XT 16GB",
        price: 22999,
        stock: 6,
        cats: ["Відеокарти", "Для ігрового ПК"],
    },
    {
        sku: "GPU-GTX1660S",
        name: "GeForce GTX 1660 Super 6GB",
        price: 7999,
        stock: 0,
        cats: ["Відеокарти"],
        deleted: true,
    },
    {
        sku: "MB-B650",
        name: "MSI B650 Gaming Plus WiFi",
        price: 7999,
        stock: 12,
        cats: ["Материнські плати"],
    },
    {
        sku: "MB-B760M",
        name: "ASUS Prime B760M-A",
        price: 5499,
        stock: 14,
        cats: ["Материнські плати"],
    },
    {
        sku: "RAM-DDR5-32",
        name: "Kingston Fury Beast DDR5 32GB",
        price: 4199,
        stock: 25,
        cats: ["Оперативна пам'ять", "Для ігрового ПК"],
    },
    {
        sku: "RAM-DDR4-16",
        name: "Corsair Vengeance DDR4 16GB",
        price: 1599,
        stock: 30,
        cats: ["Оперативна пам'ять"],
    },
    {
        sku: "SSD-990PRO-1TB",
        name: "Samsung 990 Pro 1TB",
        price: 4599,
        stock: 18,
        cats: ["SSD-накопичувачі"],
    },
    {
        sku: "SSD-SN770-1TB",
        name: "WD Black SN770 1TB",
        price: 2999,
        stock: 22,
        cats: ["SSD-накопичувачі"],
    },
    {
        sku: "PSU-RM750E",
        name: "Corsair RM750e 750W",
        price: 4299,
        stock: 9,
        cats: ["Блоки живлення"],
    },
    {
        sku: "PSU-PP12-650",
        name: "be quiet! Pure Power 12 650W",
        price: 3499,
        stock: 11,
        cats: ["Блоки живлення"],
    },
    {
        sku: "CASE-H5",
        name: "NZXT H5 Flow",
        price: 3999,
        stock: 7,
        cats: ["Корпуси"],
    },
    {
        sku: "CASE-4000D",
        name: "Corsair 4000D Airflow",
        price: 4299,
        stock: 6,
        cats: ["Корпуси"],
    },
];

const customers = [
    ["Олена Коваль", "olena.koval@gmail.com"],
    ["Андрій Шевчук", "andrii.shevchuk@gmail.com"],
    ["Марія Бондар", "maria.bondar@ukr.net"],
    ["Дмитро Ткаченко", "dmytro.tkachenko@gmail.com"],
    ["Ірина Мельник", "iryna.melnyk@gmail.com"],
    ["Олег Кравченко", "oleh.kravchenko@ukr.net"],
    ["Наталія Савчук", "natalia.savchuk@gmail.com"],
    ["Максим Лисенко", "maksym.lysenko@gmail.com"],
    ["Юлія Руденко", "yulia.rudenko@ukr.net"],
    ["Віктор Поліщук", "viktor.polishchuk@gmail.com"],
];

const reviews = [
    { product: 0, customer: 0, rating: 5, text: "Швидкий і майже не гріється" },
    {
        product: 3,
        customer: 1,
        rating: 4,
        text: "Для Full HD вистачає з запасом",
    },
    {
        product: 3,
        customer: 2,
        rating: 3,
        text: "Хотілось би більше відеопамʼяті",
    },
    { product: 9, customer: 3, rating: 5, text: null },
    { product: 11, customer: 4, rating: 5, text: "Дуже швидкий SSD" },
    {
        product: 15,
        customer: 5,
        rating: 4,
        text: "Гарний корпус, але шумні вентилятори",
    },
];

const cities = ["Київ", "Львів", "Одеса", "Харків", "Дніпро"];
const statuses = [
    "delivered",
    "delivered",
    "shipped",
    "paid",
    "new",
    "cancelled",
];
const methods = ["card", "cash", "bank_transfer"];

const addHours = (date, hours) =>
    new Date(date.getTime() + hours * 60 * 60 * 1000);

async function main() {
    // очищаємо таблиці і скидаємо лічильники id, щоб seed можна було запускати повторно
    await prisma.$executeRaw`TRUNCATE review, shipment, payment, order_item, customer_order,
    product_category, product, category, customer RESTART IDENTITY CASCADE`;

    const categoryIds = {};
    for (const name of categories) {
        const category = await prisma.category.create({ data: { name } });
        categoryIds[name] = category.category_id;
    }

    const createdProducts = [];
    for (const p of products) {
        const product = await prisma.product.create({
            data: {
                sku: p.sku,
                name: p.name,
                current_price: p.price,
                stock_quantity: p.stock,
                deleted_at: p.deleted ? new Date(2026, 11, 1) : null,
                categories: {
                    create: p.cats.map((name) => ({
                        category: {
                            connect: { category_id: categoryIds[name] },
                        },
                    })),
                },
            },
        });
        createdProducts.push(product);
    }

    const createdCustomers = [];
    for (const [full_name, email] of customers) {
        createdCustomers.push(
            await prisma.customer.create({ data: { full_name, email } }),
        );
    }

    // 40 замовлень, по 8 на місяць з липня по листопад
    for (let i = 0; i < 40; i++) {
        const status = statuses[i % statuses.length];
        const orderedAt = new Date(
            2026,
            6 + Math.floor(i / 8),
            1 + ((i * 3) % 27),
            12,
        );

        const items = [];
        for (let k = 0; k < 1 + (i % 3); k++) {
            const product =
                createdProducts[(i * 2 + k * 5) % createdProducts.length];
            items.push({
                product_id: product.product_id,
                quantity: 1 + ((i + k) % 2),
                unit_price: product.current_price,
            });
        }
        const total = items.reduce(
            (sum, item) => sum + item.quantity * Number(item.unit_price),
            0,
        );

        const isPaid = ["paid", "shipped", "delivered"].includes(status);
        const isShipped = ["shipped", "delivered"].includes(status);

        await prisma.customer_order.create({
            data: {
                customer_id:
                    createdCustomers[i % createdCustomers.length].customer_id,
                status,
                delivery_address: `вул. Шевченка, ${i + 1}`,
                delivery_city: cities[i % cities.length],
                ordered_at: orderedAt,
                items: { create: items },
                payment: isPaid
                    ? {
                          create: {
                              amount: total,
                              method: methods[i % 3],
                              status: "completed",
                              paid_at: addHours(orderedAt, 1),
                          },
                      }
                    : undefined,
                shipment: isShipped
                    ? {
                          create: {
                              carrier: i % 2 === 0 ? "Нова пошта" : "Укрпошта",
                              tracking_number: `TTN${100000 + i}`,
                              status:
                                  status === "delivered"
                                      ? "delivered"
                                      : "in_transit",
                              shipped_at: addHours(orderedAt, 24),
                              delivered_at:
                                  status === "delivered"
                                      ? addHours(orderedAt, 72)
                                      : null,
                          },
                      }
                    : undefined,
            },
        });
    }

    for (const r of reviews) {
        await prisma.review.create({
            data: {
                product_id: createdProducts[r.product].product_id,
                customer_id: createdCustomers[r.customer].customer_id,
                rating: r.rating,
                review_text: r.text,
            },
        });
    }

    console.log("Seed виконано");
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
