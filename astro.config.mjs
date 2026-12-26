// @ts-check
import { defineConfig } from "astro/config";

// GitHub Pages serves project sites under /<repo>/; CI sets BASE_PATH and SITE.
export default defineConfig({
  site: process.env.SITE ?? "http://localhost:4321",
  base: process.env.BASE_PATH ?? "/",
  trailingSlash: "always",
  build: { format: "directory" },
});
