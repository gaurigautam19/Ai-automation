import { addAdvertisingTypography } from "./advertising-typography";
import { selectCreativeDirection } from "./creative-direction";
﻿import { generateImageWithFallback } from "./image-router";
import { composeProductAdvertisement } from "./product-ad-composer";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { CatalogProduct } from "@/lib/connectors/dailus-retail";
import path from "node:path";

export async function generateProductCreative(
  product: CatalogProduct
) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    throw new Error("Unsafe creative generation configuration");
  }

  const imageUrl = new URL(product.images[0]);

  if (
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== "cdn.shopify.com"
  ) {
    throw new Error("Invalid product image source");
  }

  console.log("[PRODUCT CREATIVE] Product:", product.title);

  const response = await fetch(imageUrl.href, {
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error(
      `Product image HTTP ${response.status}`
    );
  }

  const maxBytes = 20 * 1024 * 1024;

  if (
    Number(response.headers.get("content-length")) >
    maxBytes
  ) {
    throw new Error("Product image too large");
  }

  if (!response.body) {
    throw new Error("Product image response empty");
  }

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      total += value.byteLength;

      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Product image too large");
      }

      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  const original = Buffer.concat(chunks);

  if (!original.length) {
    throw new Error("Product image empty");
  }

  console.log(
    "[PRODUCT CREATIVE] Original photograph downloaded"
  );


  const direction =
    selectCreativeDirection(product.title);

  const prompt = [
    direction.scene,
    "High-end global brand advertising photography",
    "Visually captivating commercial art direction",
    "Realistic material textures and lighting",
    "Strong foreground and background depth",
    "Clear central area reserved for the product",
    "Balanced vertical social media composition",
    "Background environment only",
    "No product packaging, text or logos"
  ].join(". ");

  console.log("[CREATIVE STYLE]", direction.style);
  console.log("[CREATIVE CONCEPT]", direction.scene);

  const background = await generateImageWithFallback(prompt);

  console.log(
    "[PRODUCT CREATIVE] AI background generated"
  );

  const finalImage = await composeProductAdvertisement(
    original,
    Buffer.from(background.base64, "base64"),
    direction.rotation
  );

  const id = randomUUID();

  const directory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  await mkdir(directory, { recursive: true });

  await writeFile(
    path.join(directory, `${id}.jpg`),
    await addAdvertisingTypography(finalImage, product.title),
    { flag: "wx" }
  );

  console.log(
    "[PRODUCT CREATIVE] Original product advertisement created"
  );

  return {
    success: true,
    id,
    productId: product.id,
    productTitle: product.title,
    originalImageUrl: imageUrl.href,
    imageUrl: `/api/media/images/${id}`,
    provider: background.provider,
    model: background.model,
    width: 1080,
    height: 1350,
    published: false
  };
}
