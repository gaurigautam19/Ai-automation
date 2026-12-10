import { shopifyFetch } from "@/lib/connectors/shopify-request-manager";
import { selectProductPerspective } from "./product-perspective-engine";
import { generateDynamicReel } from "./dynamic-reel-renderer";
import { generateGeminiDirectedPost } from "./gemini-directed-post";

import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdir,
  mkdtemp,
  writeFile,
  rm
} from "node:fs/promises";
import { removeProductBackground } from "./remove-product-background";

const execute = promisify(execFile);

export type CreativeStyle =
  | "AUTO"
  | "BOLD_DRAMATIC"
  | "SOFT_ELEGANT";

export type ContentType =
  | "POST"
  | "REEL"
  | "BOTH";

type Product = {
  id: number;
  title: string;
  images: string[];
  productUrl: string;
};

type ResolvedStyle = Exclude<CreativeStyle, "AUTO">;

function chooseStyle(
  product: Product,
  style: CreativeStyle
): ResolvedStyle {

  if (style !== "AUTO") return style;

  return /baby|cream|skin|beauty|lotion|serum/i.test(product.title)
    ? "SOFT_ELEGANT"
    : "BOLD_DRAMATIC";
}

async function downloadProduct(product: Product) {

  if (!product.images?.length) {
    throw new Error("Product photograph unavailable");
  }

  const url = new URL(
    product.images[0].startsWith("//")
      ? "https:" + product.images[0]
      : product.images[0]
  );

  if (
    url.protocol !== "https:" ||
    url.hostname !== "cdn.shopify.com"
  ) {
    throw new Error("Unapproved image source");
  }

  const response = await shopifyFetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error("Product download failed");
  }

  const bytes = Buffer.from(await response.arrayBuffer());

  if (!bytes.length || bytes.length > 20 * 1024 * 1024) {
    throw new Error("Invalid product photograph");
  }

  return bytes;
}

async function buildPost(
        product: Product,
        cutout: Buffer,
        style: CreativeStyle
    ) {
        return generateGeminiDirectedPost(
            product,
            cutout,
            style
        );
    }

async function buildReel(
    product: Product,
    cutout: Buffer,
    style: ResolvedStyle
) {
    return generateDynamicReel(product, cutout, style);
}
export async function generateStyledCampaign(
  product: Product,
  requestedStyle: CreativeStyle = "AUTO",
  contentType: ContentType = "BOTH"
) {

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    throw new Error(
      "Development mode with publishing disabled required"
    );
  }

  if (!["AUTO", "BOLD_DRAMATIC", "SOFT_ELEGANT"]
    .includes(requestedStyle)) {
    throw new Error("Invalid creative style");
  }

  if (!["POST", "REEL", "BOTH"].includes(contentType)) {
    throw new Error("Invalid content type");
  }

  const reelStyle = contentType !== "POST" ? chooseStyle(product, requestedStyle) : null;
  const style = reelStyle ?? requestedStyle;

  console.log("[CAMPAIGN] Product:", product.title);
  // AUTONOMOUS_CAMPAIGN_POST_STYLE_V7
  console.log("[CAMPAIGN] Requested style:", requestedStyle);
  console.log("[CAMPAIGN] Perspective preference:", contentType === "REEL" ? style : requestedStyle);
  if (reelStyle) console.log("[CAMPAIGN] Reel style:", reelStyle);

  if (contentType !== "REEL") {
      console.log(
          "[CAMPAIGN V7] Post creative preference:",
          requestedStyle === "AUTO"
              ? "AUTONOMOUS AI ART DIRECTION"
              : requestedStyle
      );
  }
  console.log("[CAMPAIGN] Content type:", contentType);

  const perspective = await selectProductPerspective(
      product,
      contentType,
      contentType === "REEL" ? style : requestedStyle
  );

  const selectedProduct = {
      ...product,
      images: [
          perspective.url,
          ...product.images.filter(image => {
              try {

                  return new URL(
                      image.startsWith("//")
                          ? "https:" + image
                          : image
                  ).href !== perspective.url;

              } catch {

                  return false;
              }
          })
      ]
  };

  const original = perspective.original;

  const cutout = await removeProductBackground(original);
  
  if (process.env.DEBUG_PRODUCT_CUTOUT === "true") {
    try {
      const directory = path.resolve(".local-media");
      await mkdir(directory, { recursive: true });
      const output = path.join(directory, `debug-product-cutout-${randomUUID()}.png`);
      await writeFile(output, cutout, { flag: "wx" });
      console.log("[DEBUG CUTOUT] Saved:", output);
    } catch (error) {
      console.warn("[DEBUG CUTOUT] Could not save:", error);
    }
  }

  const post =
    contentType !== "REEL"
      ? await buildPost(selectedProduct, cutout, requestedStyle)
      : null;

  const reel =
    reelStyle !== null
      ? await buildReel(selectedProduct, cutout, reelStyle)
      : null;

  return {
    success: true,
    productId: product.id,
    productTitle: product.title,
    style: contentType === "POST" ? requestedStyle : style,
    contentType,
    post,
    reel,
    provider: "local-creative-engine",
    apiCost: 0,
    published: false
  };
}
