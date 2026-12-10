import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";
import "server-only";

import type { CatalogProduct } from "./dailus-retail";

const STORE = "https://dailusretail.com";

type ShopifyDetail = {
  id: number;
  title: string;
  handle: string;
  vendor?: string;
  description?: string;
  images?: string[];
  variants?: {
    title?: string;
    price?: number | string;
  }[];
};

export async function fetchDailusExactProduct(
  productUrl: string,
  expectedId: number
): Promise<CatalogProduct> {
  if (!Number.isSafeInteger(expectedId) || expectedId <= 0) {
    throw new Error("Invalid Shopify product ID");
  }

  const selected = new URL(productUrl);

  if (selected.origin !== STORE) {
    throw new Error("Invalid product source");
  }

  const match = selected.pathname.match(
    /^\/products\/([a-zA-Z0-9-]+)\/?$/
  );

  if (!match) {
    throw new Error("Invalid product path");
  }

  const handle = match[1];

  const detailUrl = new URL(
    `/products/${handle}.js`,
    STORE
  );

  const response = await shopifyFetch(detailUrl, {
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });

  if (response.status === 429) {
    throw new Error("Dailus Retail rate limit reached");
  }

  if (!response.ok) {
    throw new Error(
      `Dailus Retail product HTTP ${response.status}`
    );
  }

  const product = (await response.json()) as ShopifyDetail;

  if (
    product.id !== expectedId ||
    product.handle !== handle
  ) {
    throw new Error("Product identity mismatch");
  }

  const images = (product.images || [])
    .filter((image) => {
      try {
        const url = new URL(image, STORE);
        return (
          url.protocol === "https:" &&
          url.hostname === "cdn.shopify.com"
        );
      } catch {
        return false;
      }
    })
    .slice(0, 10);

  return {
    id: product.id,
    title: product.title,
    vendor: product.vendor || "",
    description: (product.description || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1500),
    productUrl: `${STORE}/products/${handle}`,
    images,
    variants: (product.variants || [])
      .slice(0, 20)
      .map((variant) => ({
        title: variant.title || "Default",
        price:
          variant.price == null
            ? null
            : String(variant.price),
      })),
  };
}