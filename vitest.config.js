import { defineConfig } from "vitest/config";

process.loadEnvFile(".env.test");

export default defineConfig({
    test: {
        globalSetup: "./test/global-setup.js",
        fileParallelism: false,
        coverage: {
            include: [
                "src/services/**",
                "src/repositories/**",
                "src/validators.js",
                "src/calculations.js",
            ],
        },
    },
});
