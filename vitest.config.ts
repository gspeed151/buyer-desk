import { defineConfig } from "vitest/config";
export default defineConfig({
  // apps/web keeps jsx "preserve" for Next; tests compile JSX themselves.
  oxc: { jsx: { runtime: "automatic" } },
  test: { include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"], environment: "node" },
});
