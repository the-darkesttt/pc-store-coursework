import { execSync } from "node:child_process";

export default function setup() {
    if (!process.env.DATABASE_URL?.includes("pc_store_test")) {
        throw new Error(
            "Тести мають працювати тільки з тестовою базою pc_store_test",
        );
    }
    execSync("npx prisma migrate reset --force --skip-seed", {
        stdio: "inherit",
    });
}
