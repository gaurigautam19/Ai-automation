import { searchDailusLive } from "../connectors/dailus-search";
import { generateProductReel } from "./automatic-product-reel";

async function main() {

  const products = await searchDailusLive("Aquaphor");

  const product = products.find(
    item =>
      /aquaphor/i.test(item.title) &&
      /diaper/i.test(item.title) &&
      /99\s*g/i.test(item.title)
  );

  if (!product) {
    throw new Error("Aquaphor product not found");
  }

  console.log("Selected product:", product.title);

  const result = await generateProductReel(product);

  console.log(JSON.stringify(result, null, 2));
}

main().catch(error => {
  console.error("REEL TEST FAILED:", error.message);
  process.exitCode = 1;
});
