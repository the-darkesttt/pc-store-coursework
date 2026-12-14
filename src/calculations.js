export function calculateTotal(items) {
    // ціна приходить з бази як спеціальний об'єкт, тому перетворюємо її на число
    const total = items.reduce(
        (sum, item) => sum + Number(item.unit_price) * item.quantity,
        0,
    );
    // округлюємо до копійок, бо звичайне округлення працює лише до цілого
    return Math.round(total * 100) / 100;
}
