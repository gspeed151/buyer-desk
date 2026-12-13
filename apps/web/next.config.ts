import type { NextConfig } from "next";
const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  transpilePackages: ["@bd/core", "@bd/db", "@bd/feeds"],
};
export default config;
