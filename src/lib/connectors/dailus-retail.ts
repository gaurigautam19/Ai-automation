import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";
import "server-only";

const STORE_URL = "https://dailusretail.com";
const PAGE_SIZE = 250;
const MAX_PAGES = 5;

type ShopifyProduct = {
  id: number;
  title: string;
  handle: string;
  vendor: string;
  body_html?: string;
  images?: { src: string }[];
  variants?: {
    title?: string;
    price?: string;
  }[];
};

export type CatalogProduct = {
  id: number;
  title: string;
  vendor: string;
  description: string;
  productUrl: string;
  images: string[];
  variants: {
    title: string;
    price: string | null;
  }[];
};

function stripHtml(value: string = ""): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function searchDailusRetail(
  query: string
): Promise<CatalogProduct[]> {
  if (
    typeof query !== "string" ||
    query.trim().length < 2 ||
    query.length > 100
  ) {
    throw new Error("Invalid product search query");
  }

  const searchTerm = query.trim().toLowerCase();
  const products: ShopifyProduct[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = new URL("/products.json", STORE_URL);
    url.searchParams.set("limit", String(PAGE_SIZE));
    url.searchParams.set("page", String(page));

    const response = await shopifyFetch(url, {
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(
        `Dailus Retail catalog HTTP ${response.status}`
      );
    }

    const data: unknown = await response.json();

    if (
      !data ||
      typeof data !== "object" ||
      !("products" in data) ||
      !Array.isArray(data.products)
    ) {
      throw new Error("Invalid product catalog response");
    }

    const pageProducts = data.products as ShopifyProduct[];
    products.push(...pageProducts);

    if (pageProducts.length < PAGE_SIZE) break;
  }

  return products
    .filter((product) =>
      `${product.title} ${product.vendor} ${product.handle}`
        .toLowerCase()
        .includes(searchTerm)
    )
    .slice(0, 20)
    .map((product) => ({
      id: product.id,
      title: product.title,
      vendor: product.vendor,
      description: stripHtml(product.body_html).slice(0, 1500),
      productUrl:
        `${STORE_URL}/products/${encodeURIComponent(product.handle)}`,
      images: (product.images || [])
        .map((image) => image.src)
        .filter((src) => {
          try {
            return new URL(src).protocol === "https:";
          } catch {
            return false;
          }
        })
        .slice(0, 10),
      variants: (product.variants || [])
        .map((variant) => ({
          title: variant.title || "Default",
          price: variant.price || null,
        }))
        .slice(0, 20),
    }));
}