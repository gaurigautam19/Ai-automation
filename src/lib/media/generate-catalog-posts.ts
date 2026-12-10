import { generateStyledCampaign } from "./styled-campaign-engine";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const STORE = "https://dailusretail.com";
const OUTPUT = ".local-media/catalog-campaigns";
const CHECKPOINT = `${OUTPUT}/progress.json`;

const BATCH_SIZE = Number(
    process.env.CATALOG_BATCH_SIZE || "3"
);

const sleep = (ms: number) =>
    new Promise(resolve => setTimeout(resolve, ms));

async function fetchAllProducts() {

    const products = [];
    const seen = new Set<number>();

    for (let page = 1; page <= 1000; page++) {

        console.log("[CATALOG] Fetching page:", page);

        const response = await fetch(
            `${STORE}/products.json?limit=250&page=${page}`,
            {
                cache: "no-store",
                signal: AbortSignal.timeout(30000)
            }
        );

        if (!response.ok) {
            throw new Error(
                `Catalog HTTP ${response.status}`
            );
        }

        const data = await response.json();

        if (!Array.isArray(data.products)) {
            throw new Error("Invalid catalog response.");
        }

        const items = data.products;

        if (items.length === 0) break;

        let added = 0;

        for (const item of items) {

            const id = Number(item.id);

            if (seen.has(id)) continue;

            seen.add(id);
            added++;

            products.push({
                id,
                title: String(item.title || ""),
                vendor: String(item.vendor || ""),
                description: String(item.body_html || "")
                    .replace(/<[^>]*>/g, " ")
                    .replace(/\s+/g, " ")
                    .trim(),
                productUrl: `${STORE}/products/${item.handle}`,
                images: (item.images || [])
                    .map((image: any) => image.src)
                    .filter(Boolean)
            });
        }

        console.log(
            "[CATALOG] Products fetched:",
            products.length
        );

        if (added === 0) {
            throw new Error("Catalog pagination repeated.");
        }

        if (items.length < 250) break;

        await sleep(1500);
    }

    return products;
}

async function main() {

    if (process.env.PUBLISHING_ENABLED !== "false") {
        throw new Error("Publishing must remain disabled.");
    }

    if (!Number.isSafeInteger(BATCH_SIZE) || BATCH_SIZE < 1) {
        throw new Error("Invalid batch size.");
    }

    await mkdir(OUTPUT, { recursive: true });

    console.log("=== FETCHING COMPLETE LIVE CATALOG ===");

    const catalog = await fetchAllProducts();

    await writeFile(
        `${OUTPUT}/products.json`,
        JSON.stringify(catalog, null, 2),
        "utf8"
    );

    let progress: Record<string, any> = {};

    try {
        progress = JSON.parse(
            await readFile(CHECKPOINT, "utf8")
        );
    } catch (error: any) {
        if (error.code !== "ENOENT") throw error;
    }

    const eligible = catalog.filter(
        product =>
            product.title &&
            product.images.length > 0
    );

    const remaining = eligible.filter(
        product =>
            progress[product.id]?.status !== "completed"
    );

    console.log("TOTAL PRODUCTS:", catalog.length);
    console.log("ELIGIBLE PRODUCTS:", eligible.length);
    console.log("REMAINING PRODUCTS:", remaining.length);
    console.log("CURRENT BATCH:", BATCH_SIZE);

    let completed = 0;

    for (const product of remaining.slice(0, BATCH_SIZE)) {

        console.log("\n==============================");
        console.log("PRODUCT:", product.title);
        console.log("==============================");

        try {

            const result = await generateStyledCampaign(
                product,
                "AUTO",
                "POST"
            );

            if (!result.post) {
                throw new Error("No post generated.");
            }

            progress[product.id] = {
                status: "completed",
                product: product.title,
                generatedAt: new Date().toISOString(),
                post: result.post
            };

            completed++;

            console.log("POST COMPLETED:", product.title);
            console.log("IMAGE:", result.post.filePath);

        } catch (error: any) {

            progress[product.id] = {
                status: "failed",
                product: product.title,
                error: error.message
            };

            await writeFile(
                CHECKPOINT,
                JSON.stringify(progress, null, 2),
                "utf8"
            );

            console.error(
                "BATCH STOPPED:",
                error.message
            );

            process.exitCode = 1;
            break;
        }

        await writeFile(
            CHECKPOINT,
            JSON.stringify(progress, null, 2),
            "utf8"
        );

        if (
            completed <
            Math.min(BATCH_SIZE, remaining.length)
        ) {
            await sleep(15000);
        }
    }

    console.log("\n=== CATALOG CAMPAIGN SUMMARY ===");
    console.log("TOTAL PRODUCTS:", catalog.length);
    console.log("PRODUCTS WITH IMAGES:", eligible.length);
    console.log("COMPLETED THIS RUN:", completed);
    console.log("STILL REMAINING:", remaining.length - completed);
    console.log("PUBLISHING: DISABLED");
}

main().catch(error => {
    console.error("CATALOG ERROR:", error.message);
    process.exitCode = 1;
});

