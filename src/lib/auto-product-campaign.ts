import "server-only";

import type {
  CatalogProduct,
} from "@/lib/connectors/dailus-retail";

export function createAutoProductCampaign(
  product: CatalogProduct
): string {
  if (
    !product ||
    typeof product.title !== "string" ||
    !product.title.trim()
  ) {
    throw new Error("A valid selected product is required");
  }

  return [
    "Create an Instagram marketing campaign using the selected product information.",
    `Product: ${product.title.slice(0, 180)}`,
    "The user provided only the product name.",
    "The eight AI departments must automatically develop the campaign.",
    "Search Visibility: suggest relevant search keywords and hashtags.",
    "Market Radar: develop audience and positioning hypotheses.",
    "Content Engine: write Instagram captions, hooks, and a Reel script.",
    "Creative Studio: write a detailed image prompt and a separate animated Reel prompt.",
    "Publishing & Social: prepare Instagram post and Reel descriptions.",
    "Reviews & Reputation: identify unverified claims and review risks.",
    "Leads & Conversations: create appropriate calls to action.",
    "Results & ROI: recommend campaign performance metrics.",
    "Use the supplied selected product information. It has not been independently re-verified.",
    "Do not invent ingredients, benefits, prices, reviews, or certifications.",
    "Do not claim an AI image or video has been generated unless it actually has.",
    "Do not publish or approve anything automatically.",
  ].join("\n");
}