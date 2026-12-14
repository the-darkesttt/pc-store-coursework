# PC Store — backend інтернет-магазину комп'ютерних комплектуючих

Курсова робота з дисципліни «Бази даних».

Backend-застосунок невеликого інтернет-магазину, що продає процесори, відеокарти, материнські плати, пам'ять, накопичувачі та інші комплектуючі для ПК. Застосунок зберігає каталог товарів і категорій, клієнтів, замовлення, оплати, доставки й відгуки та надає REST API для оформлення, оплати й видалення замовлень, роботи з каталогом і аналітики продажів.

Схема бази даних розроблена в лабораторних роботах 1–6 і доопрацьована в курсовій.

## Автор

**Мосендз Белла**, група ІМ-о51 (індивідуальна робота).

## Технологічний стек

| Компонент | Технологія |
| --- | --- |
| Мова | JavaScript (Node.js 24, ES-модулі) |
| Вебфреймворк | Express 5 |
| База даних | PostgreSQL 17 |
| ORM | Prisma ORM 6 (міграції, запити, транзакції) |
| Тестування | Vitest 5 |
| Контейнеризація | Docker, Docker Compose |

## Реалізовані сценарії

| Тип | Сценарій | Ендпоінт |
| --- | --- | --- |
| Створення | Оформлення замовлення з позиціями в одній транзакції | `POST /orders` |
| Оновлення | Оплата замовлення з песимістичним блокуванням (`SELECT ... FOR UPDATE`) | `POST /orders/:id/pay` |
| Видалення (жорстке) | Видалення неоплаченого замовлення з каскадним видаленням позицій | `DELETE /orders/:id` |
| Видалення (м'яке) | Зняття товару з продажу через `deleted_at` | `DELETE /products/:id` |
| Простий SELECT №1 | Каталог товарів категорії з сортуванням і пагінацією | `GET /products` |
| Простий SELECT №2 | Замовлення клієнта з фільтром за статусом і пагінацією | `GET /customers/:id/orders` |
| Аналітика №1 | Виручка категорій по місяцях (JOIN 4 таблиць, GROUP BY, HAVING) | `GET /analytics/category-revenue` |
| Аналітика №2 | Топ товарів у кожній категорії (CTE, `ROW_NUMBER`) | `GET /analytics/top-products` |

## Запуск через Docker

Потрібні Docker і Docker Compose. Порти `3000` і `5433` мають бути вільні.

```bash
git clone https://github.com/the-darkesttt/pc-store-coursework.git
cd pc-store-coursework

cp .env.example .env
docker compose up -d --build
docker compose exec app npm run seed
```

- `docker compose up -d --build` збирає образ застосунку і запускає два контейнери: базу (`pc-store-db`) і застосунок (`pc-store-app`). Застосунок стартує лише після того, як база пройде healthcheck, і під час старту сам застосовує міграції (`prisma migrate deploy`).
- `docker compose exec app npm run seed` заповнює базу демо-даними: 9 категорій, 17 товарів, 10 клієнтів, 40 замовлень з оплатами й доставками за липень–листопад 2026, 6 відгуків. Seed можна запускати повторно: він очищає таблиці і заповнює їх заново.

Перевірка:

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

Корисні команди:

| Команда | Що робить |
| --- | --- |
| `docker compose ps` | Статус контейнерів |
| `docker compose logs app` | Логи застосунку |
| `docker compose down` | Зупинити й видалити контейнери (дані зберігаються) |
| `docker compose down -v` | Те саме, але ще й видалити всі дані бази |

## Локальна розробка

```bash
npm install
docker compose up -d db
npm run dev
```

`npm run dev` запускає сервер з автоматичним перезапуском при зміні файлів. Якщо запущено контейнер застосунку, його треба спершу зупинити (`docker compose stop app`), бо обидва використовують порт 3000.

Демо-дані локально: `npm run seed`.

## Запуск тестів

Тестам потрібна запущена база (`docker compose up -d db`). Сервер для тестів не потрібен.

```bash
npm test                                                   # усі тести
npx vitest run test/integration/order-payment.test.js      # один файл
npm run test:coverage                                      # тести із замірюванням покриття
```

Тести працюють з окремою базою `pc_store_test` (`.env.test`). Перед запуском вона автоматично пересоздається міграціями, а перед кожним інтеграційним тестом очищається, тому робочі дані не зачіпаються.

Набір тестів: 9 файлів, 63 тести.

- `test/unit` — модульні тести валідації та розрахунку суми, без бази;
- `test/integration` — інтеграційні тести всіх сценаріїв і запитів зі справжньою базою: успішні випадки, помилки, відкат транзакцій, одночасні оплати, правильність результатів аналітики.

## Підключення до бази через pgAdmin

| Параметр | Значення |
| --- | --- |
| Host | `localhost` |
| Port | `5433` |
| Database | `pc_store` |
| Username / Password | значення з `.env` (за замовчуванням `store_admin` / `store_pass`) |

Порт 5433 обрано, щоб не конфліктувати з локально встановленим PostgreSQL на стандартному 5432.

## Структура проєкту

```
pc-store-coursework/
├── docker-compose.yml      # база і застосунок
├── Dockerfile              # збирання образу застосунку
├── .env.example            # шаблон змінних середовища
├── .env.test               # підключення до тестової бази
├── requests.http           # готові запити до API (VS Code REST Client)
├── vitest.config.js        # налаштування тестів
├── docs/
│   ├── er_diagram.png      # ER-діаграма
│   ├── er_diagram.drawio   # вихідний файл діаграми
│   ├── schema.md           # опис схеми бази даних
│   └── queries.md          # опис запитів
├── prisma/
│   ├── schema.prisma       # опис моделей для Prisma
│   ├── seed.js             # демо-дані
│   └── migrations/         # SQL-міграції (з CHECK-обмеженнями)
├── src/
│   ├── server.js           # запуск сервера
│   ├── app.js              # маршрути і загальний обробник помилок
│   ├── db.js               # спільне підключення Prisma
│   ├── errors.js           # власні класи помилок (400/404/409)
│   ├── validators.js       # валідація вхідних даних
│   ├── calculations.js     # розрахунок суми замовлення
│   ├── routes/             # HTTP-шар: адреси і відповіді
│   ├── services/           # бізнес-логіка і транзакції
│   └── repositories/       # доступ до даних через Prisma
└── test/
    ├── global-setup.js     # підготовка тестової бази
    ├── helpers.js          # допоміжні функції для тестів
    ├── unit/
    └── integration/
```

Код організовано за шарами: `routes` відповідають лише за HTTP, `services` — за бізнес-правила й транзакції, `repositories` — за запити до бази. Бізнес-логіка відокремлена від доступу до даних.

## API

Усі відповіді у форматі JSON. Помилки повертаються як `{ "error": "опис" }` зі статусом:

| Статус | Коли |
| --- | --- |
| 400 | Некоректні дані запиту (валідація, неправильний JSON, порушення зовнішнього ключа) |
| 404 | Об'єкт не знайдено |
| 409 | Конфлікт з поточним станом (недостатньо товару, замовлення вже оплачене, порушення UNIQUE) |
| 500 | Непередбачена помилка сервера |

| Метод і адреса | Параметри | Опис |
| --- | --- | --- |
| `GET /health` | — | Перевірка, що сервер працює |
| `GET /products` | `categoryId` (обов'язковий), `sort=asc\|desc`, `page`, `limit` (≤ 50) | Каталог категорії без видалених товарів |
| `DELETE /products/:id` | — | М'яке видалення товару |
| `POST /orders` | тіло: `customerId`, `deliveryAddress`, `deliveryCity`, `items[{ productId, quantity }]` | Створення замовлення |
| `POST /orders/:id/pay` | тіло: `method` (`card`, `cash`, `bank_transfer`) | Оплата замовлення |
| `DELETE /orders/:id` | — | Видалення неоплаченого замовлення |
| `GET /customers/:id/orders` | `status`, `page`, `limit` (≤ 50) | Замовлення клієнта |
| `GET /analytics/category-revenue` | `minRevenue` (≥ 0) | Виручка категорій по місяцях |
| `GET /analytics/top-products` | `limit` (1–10, за замовчуванням 3) | Топ товарів у кожній категорії |

Усі запити з прикладами (зокрема для кожного варіанта помилки) зібрано у файлі [`requests.http`](requests.http).

### Приклади

Створення замовлення:

```http
POST http://localhost:3000/orders
Content-Type: application/json

{
  "customerId": 1,
  "deliveryAddress": "вул. Хрещатик, 10",
  "deliveryCity": "Київ",
  "items": [
    { "productId": 1, "quantity": 1 },
    { "productId": 4, "quantity": 2 }
  ]
}
```

Відповідь `201 Created` (скорочено):

```json
{
  "order_id": 41,
  "customer_id": 1,
  "status": "new",
  "delivery_city": "Київ",
  "items": [
    { "product_id": 1, "quantity": 1, "unit_price": "8999", "product": { "name": "AMD Ryzen 5 7600", "sku": "CPU-R5-7600" } },
    { "product_id": 4, "quantity": 2, "unit_price": "13499", "product": { "name": "GeForce RTX 4060 8GB", "sku": "GPU-RTX4060" } }
  ],
  "total": 35997
}
```

Оплата замовлення:

```http
POST http://localhost:3000/orders/41/pay
Content-Type: application/json

{ "method": "card" }
```

Відповідь `200 OK`: замовлення зі статусом `paid` і об'єктом `payment`. Залишки товарів зменшуються. Повторна оплата повертає `409`.

Недостатньо товару на складі:

```http
POST http://localhost:3000/orders
Content-Type: application/json

{
  "customerId": 1,
  "deliveryAddress": "вул. Хрещатик, 10",
  "deliveryCity": "Київ",
  "items": [{ "productId": 5, "quantity": 10 }]
}
```

```json
{ "error": "Недостатньо товару \"GeForce RTX 4070 Super 12GB\": на складі 5, замовлено 10" }
```

Аналітика:

```http
GET http://localhost:3000/analytics/top-products?limit=1
```

```json
[
  { "category": "SSD-накопичувачі", "rank_in_category": 1, "product": "Samsung 990 Pro 1TB", "units_sold": 7, "revenue": "32193" },
  { "category": "Відеокарти", "rank_in_category": 1, "product": "GeForce RTX 4070 Super 12GB", "units_sold": 8, "revenue": "223992" }
]
```

(скорочено, повна відповідь містить по рядку для кожної категорії з продажами)

## Документація

- [Схема бази даних](docs/schema.md) — ER-діаграма, опис таблиць, обмежень, індексів і рішень щодо дизайну.
- [Запити](docs/queries.md) — прості та аналітичні запити з поясненнями і прикладами виводу.
