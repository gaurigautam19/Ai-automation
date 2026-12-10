import {
    loadLocalShopifyCatalog,
    searchLocalShopifyCatalog,
    findLocalShopifyProduct
} from "./shopify-local-catalog";

async function main() {

    console.log(
        "=== SHOPIFY LOCAL CATALOG V1 TEST ==="
    );

    const snapshot =
        await loadLocalShopifyCatalog();

    console.log(
        "TOTAL CATALOG PRODUCTS:",
        snapshot.products.length
    );

    console.log(
        "ELIGIBLE PRODUCTS:",
        snapshot.summary.eligibleProducts
    );

    const first =
        await searchLocalShopifyCatalog({
            eligibleOnly: false,
            page: 1,
            pageSize: 30
        });

    const second =
        await searchLocalShopifyCatalog({
            eligibleOnly: false,
            page: 2,
            pageSize: 30
        });

    const ids = new Set(
        first.products.map(p => p.id)
    );

    if (
        first.totalMatches !==
            snapshot.products.length ||
        second.products.length === 0 ||
        second.products.some(p => ids.has(p.id))
    ) {
        throw new Error(
            "Local pagination test failed"
        );
    }

    console.log("LOCAL PAGINATION: PASS");

    const queries = [
        "CeraVe",
        "Neutrogena",
        "Aveeno",
        "Maybelline",
        "Lipstick",
        "Perfume",
        "TIMEX"
    ];

    for (const query of queries) {

        const result =
            await searchLocalShopifyCatalog({
                query,
                eligibleOnly: true,
                pageSize: 5
            });

        console.log(
            "\nSEARCH:",
            query,
            "| TOTAL MATCHES:",
            result.totalMatches
        );

        console.table(
            result.products.map(product => ({
                id: product.id,
                title: product.title,
                vendor: product.vendor,
                eligible:
                    product.eligibleForCreative
            }))
        );

        for (const product of result.products) {

            const verified =
                await findLocalShopifyProduct(
                    product.id
                );

            if (
                !verified ||
                verified.id !== product.id ||
                verified.handle !== product.handle ||
                !verified.eligibleForCreative
            ) {
                throw new Error(
                    "Local product identity lookup failed"
                );
            }
        }
    }

    console.log("\nLOCAL PRODUCT ID LOOKUP: PASS");
    console.log("DYNAMIC PRODUCT SEARCH: PASS");
    console.log("SHOPIFY NETWORK REQUESTS: NONE");
    console.log("AI GENERATION: NOT EXECUTED");
    console.log("DATABASE WRITES: NONE");
    console.log("AUTOMATIC PUBLISHING: NOT EXECUTED");

    console.log(
        "SHOPIFY LOCAL CATALOG V1 TEST PASSED"
    );
}

main().catch(error => {

    console.error(
        "LOCAL CATALOG TEST FAILED:",
        error instanceof Error
            ? error.message
            : String(error)
    );

    process.exitCode = 1;
});