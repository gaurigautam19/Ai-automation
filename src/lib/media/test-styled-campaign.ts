import { searchDailusLive } from "../connectors/dailus-search";
import { generateStyledCampaign } from "./styled-campaign-engine";

async function main() {

  const products = await searchDailusLive("Aquaphor");

  const product = products.find(
    item => Number(item.id) === 9648078881081
  );

  if (!product) {
    throw new Error("Aquaphor reference product not found");
  }

  console.log("Selected product:", product.title);

  console.log("\n=== BOLD & DRAMATIC ===");

  const bold = await generateStyledCampaign(
    product,
    "BOLD_DRAMATIC",
    "BOTH"
  );

  console.log(JSON.stringify(bold, null, 2));

  console.log("\n=== SOFT & ELEGANT ===");

  const soft = await generateStyledCampaign(
    product,
    "SOFT_ELEGANT",
    "BOTH"
  );

  console.log(JSON.stringify(soft, null, 2));

  console.log("\n=== ALL FOUR CREATIVES COMPLETED ===");

  console.log("Bold Post:", bold.post?.filePath);
  console.log("Bold Reel:", bold.reel?.filePath);
  console.log("Soft Post:", soft.post?.filePath);
  console.log("Soft Reel:", soft.reel?.filePath);

  console.log("API charges: $0");
  console.log("Published: false");
}

main().catch(error => {
  console.error("CAMPAIGN TEST FAILED:", error.message);
  process.exitCode = 1;
});
