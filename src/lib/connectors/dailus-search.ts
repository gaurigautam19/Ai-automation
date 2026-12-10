import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";
import "server-only";
import type { CatalogProduct } from "./dailus-retail";

const STORE = "https://dailusretail.com";
const CACHE_MS = 10 * 60 * 1000;

const cache = new Map<
  string,
  { expires: number; products: CatalogProduct[] }
>();

type Suggestion = {
  id?: number;
  title?: string;
  vendor?: string;
  handle?: string;
  url?: string;
  body?: string;
  image?: string;
  featured_image?: { url?: string } | string;
};

function cleanText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

export async function searchDailusLive(
  query: string
): Promise<CatalogProduct[]> {
  const term = query.trim();

  if (term.length < 2 || term.length > 100) {
    throw new Error("Invalid product search query");
  }

  const key = term.toLowerCase();
  const saved = cache.get(key);

  if (saved && saved.expires > Date.now()) {
    return saved.products;
  }

  const url = new URL("/search/suggest.json", STORE);
  url.searchParams.set("q", term);
  url.searchParams.set("resources[type]", "product");
  url.searchParams.set("resources[limit]", "10");

  const response = await shopifyFetch(url, {
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });

  if (response.status === 429) {
    throw new Error(
      "Dailus Retail rate limit reached. Try again later."
    );
  }

  if (!response.ok) {
    throw new Error(
      `Dailus Retail search HTTP ${response.status}`
    );
  }

  const data = await response.json();

  const suggestions: Suggestion[] =
    data?.resources?.results?.products;

  if (!Array.isArray(suggestions)) {
    throw new Error("Invalid search response");
  }

  const products: CatalogProduct[] = suggestions
    .filter(
      (item) =>
        typeof item.title === "string" &&
        typeof item.id === "number"
    )
    .flatMap((item) => {
      const rawUrl =
        typeof item.url === "string" ? item.url : "";

      const productUrl = new URL(rawUrl, STORE);

      if (
        productUrl.origin !== STORE ||
        !productUrl.pathname.startsWith("/products/")
      ) {
        return [];
      }

      const rawImage =
        typeof item.image === "string"
          ? item.image
          : typeof item.featured_image === "string"
          ? item.featured_image
          : item.featured_image?.url || "";

      const images: string[] = [];

      if (rawImage) {
        try {
          const imageUrl = new URL(rawImage, STORE);
          if (
            imageUrl.protocol === "https:" &&
            imageUrl.hostname === "cdn.shopify.com"
          ) {
            images.push(imageUrl.href);
          }
        } catch {
          // Ignore invalid image URLs.
        }
      }

      return [{
        id: item.id!,
        title: item.title!,
        vendor: item.vendor || "",
        description: cleanText(item.body || "").slice(0, 1500),
        productUrl: productUrl.href,
        images,
        variants: [],
      }];
    });

  cache.set(key, {
    expires: Date.now() + CACHE_MS,
    products,
  });

  return products;
}