import { selectMarketProduct } from "@/lib/market-product-selector";

async function main() {
  const result = await selectMarketProduct();

  console.log(JSON.stringify({
    success: true,
    selectedProduct: {
      id: result.product.id,
      title: result.product.title,
      productUrl: result.product.productUrl,
      imageUrl: result.product.images[0],
      inStock: result.product.inStock
    },
    marketResearch: result.evidence,
    campaignBrief: result.scenario,
    published: false
  }, null, 2));

  process.exit(0);
}

main().catch(error => {
  console.error(
    error instanceof Error ? error.message : "Selection failed"
  );
  process.exit(1);
});
