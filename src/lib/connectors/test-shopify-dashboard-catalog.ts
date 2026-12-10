import {
    searchDashboardCatalog,
    verifyDashboardCatalogProduct
} from "./shopify-dashboard-catalog";

async function main() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.SCHEDULER_EXECUTION_ENABLED !== "false" ||
        process.env.SHOPIFY_ADMIN_ENABLED !== "true"
    ) {
        throw new Error(
            "Dashboard catalog test safety check failed"
        );
    }

    console.log(
        "=== SHOPIFY DASHBOARD CATALOG V1 TEST ==="
    );

    const query = process.argv
        .slice(2)
        .join(" ")
        .trim();

    if (query.length < 2) {
        throw new Error(
            "Supply a product search term"
        );
    }

    const first =
        await searchDashboardCatalog(
            query,
            1,
            10
        );

    console.log("SEARCH:", query);

    console.log(
        "TOTAL MATCHES:",
        first.totalMatches
    );

    console.log(
        "TOTAL PAGES:",
        first.totalPages
    );

    console.table(
        first.products.map(product => ({

            id: product.id,

            title: product.title,

            vendor: product.vendor,

            images: product.images.length
        }))
    );

    if (!first.products.length) {

        throw new Error(
            "No eligible products matched search"
        );
    }

    if (first.totalPages > 1) {

        const second =
            await searchDashboardCatalog(
                query,
                2,
                10
            );

        const ids = new Set(
            first.products.map(p => p.id)
        );

        if (
            !second.products.length ||
            second.products.some(
                p => ids.has(p.id)
            )
        ) {
            throw new Error(
                "Dashboard pagination failed"
            );
        }

        console.log(
            "DASHBOARD PAGINATION: PASS"
        );
    }

    const selected = first.products[0];

    console.log(
        "=== AUTHENTICATED PRODUCT VERIFICATION ==="
    );

    console.log(
        "SELECTED PRODUCT:",
        selected.title
    );

    console.log(
        "SELECTED PRODUCT ID:",
        selected.id
    );

    const verified =
        await verifyDashboardCatalogProduct(
            selected
        );

    if (
        verified.id !== selected.id ||
        verified.productUrl !== selected.productUrl ||
        !verified.images.length
    ) {
        throw new Error(
            "Dashboard product verification failed"
        );
    }

    console.log(
        "EXACT PRODUCT ID MATCH: PASS"
    );

    console.log(
        "ORIGINAL PRODUCT IMAGE REFERENCES: PASS"
    );

    let invalidRejected = false;

    try {

        await verifyDashboardCatalogProduct({

            ...selected,

            id: -1
        });

    } catch {

        invalidRejected = true;
    }

    if (!invalidRejected) {
        throw new Error(
            "Invalid product selection was accepted"
        );
    }

    let mismatchRejected = false;

    try {

        await verifyDashboardCatalogProduct({

            ...selected,

            productUrl:
                selected.productUrl.replace(
                    /\/$/,
                    ""
                ) + "-invalid-test"
        });

    } catch {

        mismatchRejected = true;
    }

    if (!mismatchRejected) {
        throw new Error(
            "Mismatched product URL was accepted"
        );
    }

    console.log(
        "INVALID PRODUCT REJECTION: PASS"
    );

    console.log(
        "MISMATCHED PRODUCT URL REJECTION: PASS"
    );

    console.log(
        "PUBLIC STOREFRONT REQUESTS: NONE"
    );

    console.log(
        "AI GENERATION: NOT EXECUTED"
    );

    console.log(
        "DATABASE WRITES: NONE"
    );

    console.log(
        "AUTOMATIC PUBLISHING: NOT EXECUTED"
    );

    console.log(
        "SHOPIFY DASHBOARD CATALOG V1 TEST PASSED"
    );
}

main().catch(error => {

    console.error(
        "DASHBOARD CATALOG TEST FAILED:",
        error instanceof Error
            ? error.message
            : "Unknown error"
    );

    process.exitCode = 1;
});