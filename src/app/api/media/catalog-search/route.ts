// CENTRALIZED_SHOPIFY_REQUESTS_V2
import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";

import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SHOP_BASE_URL = "https://dailusretail.com";
const PAGE_SIZE = 250;
const MAX_PAGES = 5;

type ShopifyImage = {
  src?: string;
};

type ShopifyVariant = {
  title?: string;
  price?: string;
};

type ShopifyProduct = {
  id: number;
  title: string;
  handle: string;
  vendor: string;
  body_html?: string;
  images?: ShopifyImage[];
  variants?: ShopifyVariant[];
};

function stripHtml(input: string | undefined): string {
  return (input || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function fetchProductsPage(page: number): Promise<ShopifyProduct[]> {
  const response = await shopifyFetch(
    `${SHOP_BASE_URL}/products.json?limit=${PAGE_SIZE}&page=${page}`,
    {
      cache: "no-store",
    }
  );

  if (!response.ok) {
    throw new Error(`Catalog HTTP ${response.status}`);
  }

  const data = await response.json();

  return Array.isArray(data.products) ? data.products : [];
}

export async function GET(request: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const query = (request.nextUrl.searchParams.get("query") || "").trim();

  if (query.length < 2 || query.length > 100) {
    return NextResponse.json(
      { error: "Query must be between 2 and 100 characters" },
      { status: 400 }
    );
  }

  try {
    const allProducts: ShopifyProduct[] = [];

    for (let page = 1; page <= MAX_PAGES; page++) {
      const products = await fetchProductsPage(page);
      allProducts.push(...products);

      if (products.length < PAGE_SIZE) {
        break;
      }
    }

    const matcher = new RegExp(escapeRegex(query), "i");

    const results = allProducts
      .filter((product) => {
        return (
          matcher.test(product.title || "") ||
          matcher.test(product.vendor || "") ||
          matcher.test(product.handle || "")
        );
      })
      .slice(0, 20)
      .map((product) => ({
        id: product.id,
        title: product.title,
        vendor: product.vendor,
        handle: product.handle,
        description: stripHtml(product.body_html).slice(0, 220),
        firstImageUrl: product.images?.[0]?.src || null,
        imageCount: Array.isArray(product.images) ? product.images.length : 0,
        variantCount: Array.isArray(product.variants) ? product.variants.length : 0,
        price: product.variants?.[0]?.price || null,
        productUrl: `${SHOP_BASE_URL}/products/${product.handle}`,
      }));

    return NextResponse.json(
      {
        success: true,
        query,
        totalScanned: allProducts.length,
        count: results.length,
        results,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "Unable to search Dailus Retail catalog",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 }
    );
  }
}