import { searchDailusLive } from "../connectors/dailus-search";
import { generateStyledCampaign } from "./styled-campaign-engine";
import { writeFile, mkdir } from "node:fs/promises";

async function main() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Creative test safety check failed.");
    }

    const query = process.argv[2]?.trim();

    if (!query || query.length < 2 || query.length > 100) {
        throw new Error("Provide a valid product search term.");
    }

    console.log("=== AUTONOMOUS PRODUCT TEST ===");
    console.log("SEARCH QUERY:", query);

    const products = await searchDailusLive(query);

    const candidates = products.filter(
        p => p.images.length > 0
    );

    if (!candidates.length) {
        throw new Error("No matching products with images found.");
    }

    console.log("=== AVAILABLE PRODUCTS ===");

    candidates.forEach((product, index) => {
        console.log(
            (index + 1) + ". " + product.title
        );
    });

    const selection = Number(process.argv[3]);

    if (!Number.isInteger(selection) ||
        selection < 1 ||
        selection > candidates.length) {

        console.log(
            "Search completed. Specify a product number to generate."
        );

        return;
    }

    const product = candidates[selection - 1];

    console.log("SELECTED PRODUCT:", product.title);
    console.log("PRODUCT ID:", product.id);
    console.log("CREATIVE STYLE: AUTO");
    console.log("CONTENT TYPE: POST");
    console.log("TEST MODE: CREATIVE ONLY");

    console.log(
        "Product sourced from Shopify search results. " +
        "Current pricing and inventory are not verified."
    );

    const result = await generateStyledCampaign(
        product,
        "AUTO",
        "POST"
    );

    if (!result.post) {
        throw new Error("No post was generated.");
    }

    await mkdir(".local-media", {
        recursive: true
    });

    const report = {
        ...result.post,
        testMode: "CREATIVE_ONLY",
        searchQuery: query,
        productId: product.id,
        productTitle: product.title,
        productUrl: product.productUrl,
        fullCatalogVerification: false,
        generatedAt: new Date().toISOString()
    };

    await writeFile(
        ".local-media/last-autonomous-test.json",
        JSON.stringify(report, null, 2),
        "utf8"
    );

    console.log("=== GENERATION RESULT ===");
    console.log(JSON.stringify(report, null, 2));
    console.log("AUTONOMOUS PRODUCT TEST SUCCESSFUL");
}

main().catch(error => {
    console.error(
        "PRODUCT TEST FAILED:",
        error instanceof Error
            ? error.message
            : String(error)
    );

    process.exitCode = 1;
});