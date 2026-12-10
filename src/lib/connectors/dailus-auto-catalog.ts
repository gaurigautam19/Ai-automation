// CENTRALIZED_SHOPIFY_REQUESTS_V2
import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";

import type { CatalogProduct } from "./dailus-retail";

const STORE = "https://dailusretail.com";

export type LiveCatalogProduct = CatalogProduct & {
  productType: string;
  inStock: boolean;
};

type StoreProduct = {
  id: number;
  title: string;
  handle: string;
  vendor?: string;
  body_html?: string;
  product_type?: string;
  images?: { src?: string }[];
  variants?: {
    title?: string;
    price?: string;
    available?: boolean;
  }[];
};

export async function collectDailusCatalog():
  Promise<LiveCatalogProduct[]> {

  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled");
  }

  const response = await shopifyFetch(
    `${STORE}/products.json?limit=250&page=1`,
    {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        Accept: "application/json"
      }
    }
  );

  if (!response.ok) {
    throw new Error(
      `Dailus catalog HTTP ${response.status}`
    );
  }

  const data = await response.json() as {
    products?: StoreProduct[];
  };

  if (!Array.isArray(data.products)) {
    throw new Error("Invalid Dailus catalog response");
  }

  const products: LiveCatalogProduct[] = [];

  for (const item of data.products.slice(0, 250)) {
    if (
      !Number.isSafeInteger(item.id) ||
      item.id <= 0 ||
      typeof item.title !== "string" ||
      !item.title.trim() ||
      typeof item.handle !== "string" ||
      !/^[a-zA-Z0-9-]+$/.test(item.handle)
    ) {
      continue;
    }

    const images: string[] = [];

    for (const image of item.images || []) {
      if (typeof image.src !== "string") continue;

      try {
        const url = new URL(image.src, STORE);

        if (
          url.protocol === "https:" &&
          url.hostname === "cdn.shopify.com"
        ) {
          images.push(url.href);
        }
      } catch {
        continue;
      }
    }

    const variants = item.variants || [];

    const inStock = variants.some(
      variant => variant.available === true
    );

    if (!images.length || !inStock) continue;

    products.push({
      id: item.id,
      title: item.title.trim().slice(0, 300),
      vendor: String(item.vendor || "").slice(0, 200),
      productType: String(item.product_type || ""),
      description: String(item.body_html || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1500),
      productUrl: `${STORE}/products/${item.handle}`,
      images: images.slice(0, 10),
      variants: variants.slice(0, 20).map(variant => ({
        title: variant.title || "Default",
        price: variant.price == null
          ? null
          : String(variant.price)
      })),
      inStock
    });
  }

  if (!products.length) {
    throw new Error(
      "No eligible in-stock products with images found"
    );
  }

  console.log(
    "[DAILUS CATALOG] Products collected:",
    products.length
  );

  return products;
}
