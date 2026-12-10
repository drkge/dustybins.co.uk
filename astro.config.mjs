// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import icon from "astro-icon";
import { readFileSync, readdirSync } from "node:fs";

import { SITE_URL } from "./src/consts";
import { lastChanged } from "./src/lib/git-dates.mjs";

/**
 * Sitemap weight by path. Categories and products share the root, so anything
 * not listed here (every category and product) gets the default.
 * @type {[RegExp, number, string][]}
 */
const PRIORITIES = [
  [/^\/$/, 1.0, "weekly"],
  [/^\/all-products\/$/, 0.9, "weekly"],
  [/^\/contact\/$/, 0.5, "yearly"],
  [/^\/privacy\/$/, 0.2, "yearly"],
];

/**
 * The source files behind each page, so its sitemap <lastmod> is the date its
 * content last changed. A category also changes when a product in it does.
 * @type {Map<string, string[]>}
 */
const SOURCES = new Map([
  ["/", ["src/pages/index.astro"]],
  ["/all-products/", ["src/pages/all-products.astro", "src/content/products"]],
  ["/contact/", ["src/pages/contact.astro"]],
  ["/privacy/", ["src/pages/privacy.astro"]],
]);
{
  /** @type {{ id: string }[]} */
  const categories = JSON.parse(readFileSync("./src/content/categories.json", "utf8"));
  /** @type {[string, string[]][]} */
  const products = readdirSync("./src/content/products")
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const file = `src/content/products/${f}`;
      const block = readFileSync(file, "utf8").match(/^categories:\n((?:- .*\n)+)/m)?.[1] ?? "";
      const listed = block.split("\n").map((l) => l.replace(/^- /, "").trim()).filter(Boolean);
      SOURCES.set(`/${f.slice(0, -3)}/`, [file]);
      return [file, listed];
    });
  for (const { id } of categories) {
    const inside = products
      .filter(([, listed]) => listed.some((c) => c === id || c.startsWith(`${id}/`)))
      .map(([file]) => file);
    SOURCES.set(`/${id}/`, ["src/content/categories.json", ...inside]);
  }
}

// https://astro.build/config
export default defineConfig({
  output: "static",
  site: SITE_URL,
  trailingSlash: "always",
  build: { format: "directory" },
  // Astro 7 defaults to "jsx", which can drop spaces between inline elements.
  compressHTML: true,
  // Category and product URLs match the old BigCommerce shop. Shop-only pages
  // (/cart.php, /login.php) fall through to the 404. Empty categories get no
  // page, so these send their old addresses to the parent category.
  redirects: {
    "/plastic-wheelie-bins/food-waste-container/": "/plastic-wheelie-bins/",
    "/plastic-wheelie-bins/four-wheeled-bins/400-litre-capacity/": "/plastic-wheelie-bins/four-wheeled-bins/",
    "/recycle-hub/external-bins/twinbin/": "/recycle-hub/external-bins/",
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith("/search/"),
      serialize(item) {
        const { pathname } = new URL(item.url);
        const match = PRIORITIES.find(([pattern]) => pattern.test(pathname));
        item.priority = match ? match[1] : 0.7;
        item.changefreq = /** @type {any} */ (match ? match[2] : "monthly");
        const sources = SOURCES.get(pathname);
        const lastmod = sources && lastChanged(sources);
        if (lastmod) item.lastmod = lastmod;
        return item;
      },
    }),
    icon(),
  ],
  vite: {
    // Cast: Tailwind's plugin is typed against a newer Vite than Astro 5 bundles.
    plugins: [/** @type {any} */ (tailwindcss())],
  },
});
