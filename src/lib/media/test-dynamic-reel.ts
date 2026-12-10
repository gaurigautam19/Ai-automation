import { searchDailusLive } from "../connectors/dailus-search";
import { generateStyledCampaign } from "./styled-campaign-engine";
import { writeFile } from "node:fs/promises";

async function main() {

    const products = await searchDailusLive("CeraVe");

    const product = products.find(
        p => /moisturizing|moisturising|lotion|cream/i.test(p.title)
        && p.images.length > 0
    );

    if (!product) {
        throw new Error("Matching skincare product not found.");
    }

    console.log("[TEST] Selected product:", product.title);

    const result = await generateStyledCampaign(
        product,
        "SOFT_ELEGANT",
        "REEL"
    );

    if (!result.reel) {
        throw new Error("No Reel generated.");
    }

    console.log(JSON.stringify(result.reel, null, 2));

    await writeFile(
        ".local-media/last-dynamic-reel.json",
        JSON.stringify(result.reel, null, 2),
        "utf8"
    );

    console.log("DYNAMIC REEL TEST SUCCESSFUL");
}

main().catch(error => {
    console.error("REEL TEST FAILED:", error.message);
    process.exitCode = 1;
});
