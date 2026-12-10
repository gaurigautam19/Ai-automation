import "server-only";

import { searchDailusLive } from "./dailus-search";
import type { CatalogProduct } from "./dailus-retail";

export type ProductSelection = {
  id: number;
  title: string;
  productUrl: string;
};

export async function verifyDailusProduct(
  selection: unknown
): Promise<CatalogProduct> {
  if (
    !selection ||
    typeof selection !== "object" ||
    Array.isArray(selection)
  ) {
    throw new Error("Invalid product selection");
  }

  const input = selection as Record<string, unknown>;

  if (
    typeof input.id !== "number" ||
    !Number.isSafeInteger(input.id) ||
    input.id <= 0 ||
    typeof input.title !== "string" ||
    input.title.trim().length < 2 ||
    input.title.length > 300 ||
    typeof input.productUrl !== "string"
  ) {
    throw new Error("Invalid product information");
  }

  let selectedUrl: URL;

  try {
    selectedUrl = new URL(input.productUrl);

    if (
      selectedUrl.origin !== "https://dailusretail.com" ||
      !/^\/products\/[a-zA-Z0-9-]+\/?$/.test(
        selectedUrl.pathname
      )
    ) {
      throw new Error("Invalid product source");
    }
  } catch {
    throw new Error("Invalid product URL");
  }

  // Search using bounded terms because predictive search only
  // accepts 100 characters and returns a limited result set.
  const handle = selectedUrl.pathname.split("/")[2] || "";

  const queries = Array.from(new Set([
    input.title.trim().slice(0, 90),
    handle.replace(/-/g, " ").slice(0, 90),
  ])).filter((query) => query.length >= 2);

  let verified: CatalogProduct | undefined;

  for (const query of queries) {
    const products = await searchDailusLive(query);

    verified = products.find((product) => {
      try {
        const sourceUrl = new URL(product.productUrl);

        return (
          product.id === input.id &&
          sourceUrl.origin === selectedUrl.origin &&
          sourceUrl.pathname.replace(/\/$/, "") ===
            selectedUrl.pathname.replace(/\/$/, "")
        );
      } catch {
        return false;
      }
    });

    if (verified) break;
  }

  if (!verified) {
    throw new Error(
      "Product ID and URL could not be matched against live Dailus search results"
    );
  }

  return verified;
}
