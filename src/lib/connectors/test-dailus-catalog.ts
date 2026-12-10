import {
  collectDailusCatalog
} from "@/lib/connectors/dailus-auto-catalog";

async function main() {
  const products = await collectDailusCatalog();

  console.log(JSON.stringify({
    success: true,
    totalProducts: products.length,
    categories: [
      ...new Set(
        products.map(p => p.productType).filter(Boolean)
      )
    ],
    sampleProducts: products.slice(0, 10).map(p => ({
      id: p.id,
      title: p.title,
      category: p.productType,
      productUrl: p.productUrl,
      imageUrl: p.images[0],
      price: p.variants[0]?.price,
      inStock: p.inStock
    })),
    published: false
  }, null, 2));

  process.exit(0);
}

main().catch(error => {
  console.error(
    error instanceof Error
      ? error.message
      : "Catalog collection failed"
  );

  process.exit(1);
});
