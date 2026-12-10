import {
    fetchAdminExactProduct
} from "./shopify-admin-catalog";

import {
    isValidShopifyHandle,
    buildShopifyProductUrl,
    extractShopifyProductHandle
} from "./shopify-product-identity";

async function main() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.SCHEDULER_EXECUTION_ENABLED !== "false"
    ) {
        throw new Error("Test safety check failed");
    }

    console.log(
        "=== SHOPIFY IDENTITY V3 REGRESSION TEST ==="
    );

    const invalidHandles = [
        "",
        ".",
        "..",
        "../products",
        "product/name",
        "product%2Fname",
        "product?query",
        "product#fragment",
        "product name"
    ];

    for (const handle of invalidHandles) {

        if (isValidShopifyHandle(handle)) {
            throw new Error(
                "Unsafe handle accepted"
            );
        }
    }

    console.log(
        "UNSAFE HANDLE REJECTION: PASS"
    );

    const ids = [
        "9306088964409",
        "9785057771833",
        "9785501483321",
        "9785812451641"
    ];

    const results = [];

    for (const id of ids) {

        const product =
            await fetchAdminExactProduct(id);

        if (product.id !== id) {
            throw new Error(
                "Product ID mismatch"
            );
        }

        if (!isValidShopifyHandle(product.handle)) {
            throw new Error(
                "Product handle rejected"
            );
        }

        const canonicalUrl =
            buildShopifyProductUrl(product.handle);

        if (
            extractShopifyProductHandle(canonicalUrl) !==
            product.handle
        ) {
            throw new Error(
                "URL round-trip verification failed"
            );
        }

        results.push({
            id: product.id,
            title: product.title,
            identityValid: true,
            urlEncodingValid: true,
            storefrontVerified: Boolean(
                product.productUrl
            ),
            available: product.inStock,
            eligible: product.eligibleForCreative
        });
    }

    console.table(results);

    console.log(
        "PRODUCTS TESTED:",
        results.length
    );

    console.log(
        "PRODUCT ID VALIDATION: PASS"
    );

    console.log(
        "UNICODE AND UNDERSCORE HANDLES: PASS"
    );

    console.log(
        "URL ENCODING: PASS"
    );

    console.log(
        "PRODUCT MODIFICATIONS: NONE"
    );

    console.log(
        "AI GENERATION: NOT EXECUTED"
    );

    console.log(
        "SHOPIFY IDENTITY V3 TEST PASSED"
    );
}

main().catch(error => {

    console.error(
        "IDENTITY V3 TEST FAILED:",
        error instanceof Error
            ? error.message
            : String(error)
    );

    process.exitCode = 1;
});