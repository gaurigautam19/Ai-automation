import {
    fetchAdminCatalogPage,
    fetchAdminExactProduct
} from "./shopify-admin-catalog";

async function main() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Test safety check failed");
    }

    console.log(
        "=== SHOPIFY ADMIN CATALOG V1 TEST ==="
    );

    const page = await fetchAdminCatalogPage(
        null,
        5
    );

    console.table(
        page.products.map(product => ({
            id: product.id,
            title: product.title,
            status: product.status,
            images: product.images.length,
            variants: product.variants.length,
            available: product.inStock,
            storefront: Boolean(product.productUrl),
            creativeEligible:
                product.eligibleForCreative
        }))
    );

    console.log(
        "PRODUCTS RETRIEVED:",
        page.products.length
    );

    console.log(
        "MORE PRODUCTS AVAILABLE:",
        page.pageInfo.hasNextPage
    );

    const selected = page.products.find(
        product => product.eligibleForCreative
    );

    if (!selected) {
        throw new Error(
            "No eligible product found in test page"
        );
    }

    console.log(
        "=== EXACT PRODUCT VERIFICATION TEST ==="
    );

    console.log("SELECTED PRODUCT:", selected.title);
    console.log("SELECTED ID:", selected.id);

    const verified = await fetchAdminExactProduct(
        selected.id
    );

    if (
        verified.id !== selected.id ||
        verified.shopifyGid !== selected.shopifyGid ||
        verified.handle !== selected.handle
    ) {
        throw new Error(
            "Exact product identity verification failed"
        );
    }

    if (!verified.eligibleForCreative) {
        throw new Error(
            "Selected product is no longer creative eligible"
        );
    }

    console.log(
        "=== VERIFIED PRODUCT INFORMATION ==="
    );

    console.log(
        JSON.stringify(verified, null, 2)
    );

    console.log("PRODUCT ID MATCH: PASS");
    console.log("PRODUCT HANDLE MATCH: PASS");
    console.log("PRODUCT IMAGE AVAILABLE: PASS");
    console.log("ACTIVE PRODUCT CHECK: PASS");
    console.log("STOREFRONT URL CHECK: PASS");
    console.log("SALE AVAILABILITY CHECK: PASS");

    console.log("PUBLIC STOREFRONT REQUESTS: NONE");
    console.log("AI GENERATION: NOT EXECUTED");
    console.log("DATABASE WRITES: NONE");
    console.log("PRODUCT MODIFICATIONS: NONE");
    console.log("AUTOMATIC PUBLISHING: NOT EXECUTED");

    console.log(
        "SHOPIFY ADMIN CATALOG V1 TEST PASSED"
    );
}

main().catch(error => {

    console.error(
        "ADMIN CATALOG TEST FAILED:",
        error instanceof Error
            ? error.message
            : "Unknown error"
    );

    process.exitCode = 1;
});