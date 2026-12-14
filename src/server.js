import app from "./app.js";

// порт береться зі змінної оточення, а якщо її немає, то 3000
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});
