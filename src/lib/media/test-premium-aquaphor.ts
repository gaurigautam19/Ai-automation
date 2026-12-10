import { searchDailusLive } from "@/lib/connectors/dailus-search";
import { generateProductCreative } from "@/lib/media/automatic-product-creative";

async function main() {
  if (
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.NODE_ENV !== "development"
  ) {
    throw new Error("Unsafe configuration");
  }

  console.log("[DAILUS] Searching live website for Aquaphor");

  const products = await searchDailusLive("Aquaphor");

  console.log("Products found:", products.length);

  console.log(
    products.map(p => ({
      id: p.id,
      title: p.title,
      productUrl: p.productUrl
    }))
  );

  const product = products.find(p =>
    /aquaphor/i.test(p.title) &&
    /diaper/i.test(p.title) &&
    /99\s*g/i.test(p.title)
  );

  if (!product) {
    throw new Error("Requested Aquaphor product not found");
  }

  if (!product.images.length) {
    throw new Error("Original product photograph unavailable");
  }

  console.log("Selected product:", product.title);
  console.log("Generating premium Instagram creative...");

  const result = await generateProductCreative(product);

  console.log(JSON.stringify(result, null, 2));

  console.log(
    "View image: http://localhost:3000" + result.imageUrl
  );

  process.exit(0);
}

main().catch(error => {
  console.error(
    error instanceof Error
      ? error.message
      : "Premium creative generation failed"
  );

  process.exit(1);
});
