import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
    include: ["**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "lib/**/*.ts",
        "hooks/**/*.ts",
        "app/api/**/*.ts",
        "components/expenses/**/*.tsx",
        "components/route/**/*.tsx",
        "components/ui-kit/**/*.tsx",
      ],
      exclude: [
        "**/*.test.{ts,tsx}",
        "lib/supabase/database.types.ts",
        "lib/**/index.ts",
        "hooks/index.ts",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
