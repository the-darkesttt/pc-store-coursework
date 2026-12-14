# Запити

Прості запити реалізовано через Prisma ORM (`findMany`, `count`), аналітичні — «сирим» SQL через `prisma.$queryRaw`, бо Prisma не підтримує JOIN кількох таблиць з групуванням, CTE і віконні функції. У `$queryRaw` значення з коду передаються як параметри запиту, тому SQL-ін'єкції неможливі.

Продажем в аналітиці вважаються лише замовлення зі статусами `paid`, `shipped`, `delivered` (константа `SOLD_STATUSES` в `src/repositories/analytics.repository.js`).

Приклади виводу отримані на демо-даних з `prisma/seed.js` (`npm run seed`).

---

## Простий запит 1: каталог товарів категорії

**Ендпоінт:** `GET /products?categoryId=2&sort=desc&page=1&limit=10`
**Код:** `getCatalog` (`src/services/product.service.js`), `findByCategory` (`src/repositories/product.repository.js`)

**Бізнес-питання:** які товари є в категорії, від найдешевшого чи від найдорожчого?

Еквівалентний SQL запиту, який виконує Prisma:

```sql
SELECT p.product_id, p.sku, p.name, p.current_price, p.stock_quantity
FROM product p
WHERE p.deleted_at IS NULL
  AND EXISTS (
      SELECT 1 FROM product_category pc
      WHERE pc.product_id = p.product_id AND pc.category_id = $1
  )
ORDER BY p.current_price DESC
LIMIT $2 OFFSET $3;
```

**Пояснення:**
- `deleted_at IS NULL` — м'яко видалені товари в каталог не потрапляють;
- зв'язок з категорією через `product_category` (товар може бути в кількох категоріях);
- сортування за ціною (`asc` або `desc`, перевіряється за списком дозволених значень);
- пагінація: `OFFSET = (page − 1) × limit`, `limit` не більше 50;
- окремим запитом `COUNT(*)` з тим самим фільтром рахується `total` для пагінації;
- неіснуюча категорія → 404, некоректні параметри → 400.

**Приклад виводу** (`categoryId=2` — «Відеокарти», `sort=desc`):

| product_id | sku | name | current_price | stock_quantity |
| --- | --- | --- | --- | --- |
| 5 | GPU-RTX4070S | GeForce RTX 4070 Super 12GB | 27999 | 5 |
| 6 | GPU-RX7800XT | Radeon RX 7800 XT 16GB | 22999 | 6 |
| 4 | GPU-RTX4060 | GeForce RTX 4060 8GB | 13499 | 10 |

`total: 3` — видалений товар GeForce GTX 1660 Super у результат не потрапив.

---

## Простий запит 2: замовлення клієнта

**Ендпоінт:** `GET /customers/1/orders?status=delivered&page=1&limit=10`
**Код:** `getCustomerOrders` (`src/services/customer.service.js`), `findByCustomer` (`src/repositories/order.repository.js`)

**Бізнес-питання:** які замовлення зробив клієнт і в якому вони стані?

Еквівалентний SQL:

```sql
SELECT o.order_id, o.status, o.ordered_at, o.delivery_city,
       p.amount, p.method,
       (SELECT COUNT(*) FROM order_item oi WHERE oi.order_id = o.order_id) AS items
FROM customer_order o
LEFT JOIN payment p ON p.order_id = o.order_id
WHERE o.customer_id = $1
  AND o.status = $2
ORDER BY o.ordered_at DESC
LIMIT $3 OFFSET $4;
```

**Пояснення:**
- `LEFT JOIN payment` — показуються всі замовлення, у неоплачених `payment` дорівнює `null`;
- кількість позицій рахується без завантаження самих позицій (`_count` у Prisma);
- фільтр за статусом необов'язковий і перевіряється за списком допустимих статусів;
- нові замовлення першими, пагінація як у запиті 1;
- використовуються індекси `customer_order(customer_id)` і `customer_order(status, ordered_at)`.

**Приклад виводу** (клієнт 1, без фільтра статусу):

| order_id | status | ordered_at | payment | items |
| --- | --- | --- | --- | --- |
| 31 | delivered | 2026-10 | card | 1 |
| 21 | shipped | 2026-09 | bank_transfer | 3 |
| 11 | new | 2026-08 | null | 2 |
| 1 | delivered | 2026-07 | card | 1 |

`total: 4`. З `status=delivered` залишаються замовлення 31 і 1.

---

## Аналітичний запит 1: щомісячна виручка за категоріями

**Ендпоінт:** `GET /analytics/category-revenue?minRevenue=50000`
**Код:** `categoryRevenueByMonth` (`src/repositories/analytics.repository.js`)

**Бізнес-питання:** скільки щомісяця приносить кожна категорія товарів і які категорії найприбутковіші? Як змінюється виручка категорій від місяця до місяця?

**SQL-запит:**

```sql
SELECT
    c.name AS category,
    TO_CHAR(DATE_TRUNC('month', o.ordered_at), 'YYYY-MM') AS month,
    COUNT(DISTINCT o.order_id)::int AS order_count,
    SUM(oi.quantity)::int AS items_sold,
    SUM(oi.quantity * oi.unit_price) AS revenue
FROM customer_order o
JOIN order_item oi ON oi.order_id = o.order_id
JOIN product_category pc ON pc.product_id = oi.product_id
JOIN category c ON c.category_id = pc.category_id
WHERE o.status IN ('paid', 'shipped', 'delivered')
GROUP BY c.name, DATE_TRUNC('month', o.ordered_at)
HAVING SUM(oi.quantity * oi.unit_price) >= $1
ORDER BY month DESC, revenue DESC;
```

**Пояснення:**
- JOIN чотирьох таблиць: замовлення → позиції → зв'язок товару з категоріями → категорія;
- `WHERE` залишає лише продажі (до групування);
- `GROUP BY` за категорією і місяцем; `DATE_TRUNC('month', …)` обрізає дату до початку місяця, щоб усі замовлення місяця потрапили в одну групу;
- `COUNT(DISTINCT o.order_id)` — кількість різних замовлень (після JOIN одне замовлення повторюється для кожної позиції, тому без `DISTINCT` воно рахувалося б кілька разів);
- `SUM(quantity × unit_price)` — виручка за цінами продажу з позицій, а не за поточними цінами товарів;
- `HAVING` відкидає групи з виручкою менше порога `minRevenue` (за замовчуванням 0) — фільтр після агрегації;
- `::int` перетворює `bigint` на звичайне ціле, бо `bigint` не серіалізується в JSON;
- сортування: свіжі місяці першими, у межах місяця — найприбутковіші категорії.

Товар, що належить кільком категоріям, враховується в кожній з них, тому сума виручки за всіма категоріями більша за загальну виручку магазину. Категорії без продажів (наприклад, «Монітори») у результат не потрапляють, бо використовується INNER JOIN.

**Приклад виводу** (`minRevenue=50000`, усі 9 рядків; без порога — 37 рядків):

| category | month | order_count | items_sold | revenue |
| --- | --- | --- | --- | --- |
| Для ігрового ПК | 2026-11 | 3 | 4 | 81996 |
| Процесори | 2026-11 | 2 | 3 | 53997 |
| Відеокарти | 2026-11 | 3 | 4 | 51996 |
| Для ігрового ПК | 2026-10 | 4 | 5 | 77195 |
| Відеокарти | 2026-10 | 3 | 5 | 70995 |
| Відеокарти | 2026-09 | 2 | 3 | 63997 |
| Для ігрового ПК | 2026-09 | 1 | 3 | 60197 |
| Для ігрового ПК | 2026-08 | 4 | 8 | 132592 |
| Відеокарти | 2026-08 | 2 | 3 | 83997 |

---

## Аналітичний запит 2: топ товарів у кожній категорії

**Ендпоінт:** `GET /analytics/top-products?limit=3`
**Код:** `topProductsByCategory` (`src/repositories/analytics.repository.js`)

**Бізнес-питання:** які товари найкраще продаються в кожній категорії?

**SQL-запит:**

```sql
WITH product_sales AS (
    SELECT
        c.name AS category,
        p.name AS product,
        SUM(oi.quantity)::int AS units_sold,
        SUM(oi.quantity * oi.unit_price) AS revenue,
        ROW_NUMBER() OVER (
            PARTITION BY c.category_id
            ORDER BY SUM(oi.quantity * oi.unit_price) DESC, p.product_id
        )::int AS rank_in_category
    FROM customer_order o
    JOIN order_item oi ON oi.order_id = o.order_id
    JOIN product p ON p.product_id = oi.product_id
    JOIN product_category pc ON pc.product_id = p.product_id
    JOIN category c ON c.category_id = pc.category_id
    WHERE o.status IN ('paid', 'shipped', 'delivered')
    GROUP BY c.category_id, c.name, p.product_id, p.name
)
SELECT category, rank_in_category, product, units_sold, revenue
FROM product_sales
WHERE rank_in_category <= $1
ORDER BY category, rank_in_category;
```

**Пояснення:**
- **CTE** `product_sales` — іменований підзапит: JOIN п'яти таблиць, лише продажі, групування за категорією і товаром, сума проданих штук і виручки;
- **віконна функція** `ROW_NUMBER() OVER (PARTITION BY … ORDER BY …)` нумерує товари окремо в кожній категорії (`PARTITION BY`) за спаданням виручки. На відміну від GROUP BY, віконна функція не згортає рядки, а додає до кожного рядка його номер у межах категорії;
- `p.product_id` у сортуванні робить порядок передбачуваним, якщо виручка однакова;
- фільтрувати за віконною функцією в `WHERE` того самого запиту не можна (вона обчислюється після `WHERE` і `GROUP BY`), тому номер рахується в CTE, а фільтр `rank_in_category <= limit` — у зовнішньому запиті;
- `limit` від 1 до 10, за замовчуванням 3.

М'яко видалений товар (GeForce GTX 1660 Super) присутній у результаті: він справді продавався, а м'яке видалення ховає товар лише з каталогу, не з історії продажів.

**Приклад виводу** (`limit=3`, фрагмент; усього 19 рядків для 8 категорій з продажами):

| category | rank_in_category | product | units_sold | revenue |
| --- | --- | --- | --- | --- |
| Відеокарти | 1 | GeForce RTX 4070 Super 12GB | 8 | 223992 |
| Відеокарти | 2 | GeForce GTX 1660 Super 6GB | 8 | 63992 |
| Відеокарти | 3 | GeForce RTX 4060 8GB | 2 | 26998 |
| Для ігрового ПК | 1 | GeForce RTX 4070 Super 12GB | 8 | 223992 |
| Для ігрового ПК | 2 | AMD Ryzen 7 7800X3D | 6 | 107994 |
| Для ігрового ПК | 3 | Kingston Fury Beast DDR5 32GB | 7 | 29393 |
| Процесори | 1 | AMD Ryzen 7 7800X3D | 6 | 107994 |
| Процесори | 2 | Intel Core i5-14400F | 4 | 29996 |
| Процесори | 3 | AMD Ryzen 5 7600 | 1 | 8999 |
