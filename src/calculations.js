export function calculateTotal(items) {
    const total = items.reduce(
        (sum, item) => sum + Number(item.unit_price) * item.quantity,
        0,
    );
    return Math.round(total * 100) / 100;
}
