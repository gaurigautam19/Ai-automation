// SHOPIFY_IDENTITY_AUDIT_V3

import {
    isValidShopifyHandle
} from "./shopify-product-identity";

import {
    shopifyAdminQuery
} from "./shopify-admin-client";

type ProductIdentity = {
    id: string;
    legacyResourceId: string;
    title: string;
    handle: string;
    status: string;
};

type Page = {
    products: {
        nodes: ProductIdentity[];
        pageInfo: {
            hasNextPage: boolean;
            endCursor: string | null;
        };
    };
};

const QUERY = `
query ProductIdentityAudit(
    $first: Int!,
    $after: String
) {
    products(
        first: $first,
        after: $after,
        sortKey: ID
    ) {
        nodes {
            id
            legacyResourceId
            title
            handle
            status
        }

        pageInfo {
            hasNextPage
            endCursor
        }
    }
}
`;

async function main() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.SCHEDULER_EXECUTION_ENABLED !== "false"
    ) {
        throw new Error("Diagnostic safety check failed");
    }

    let cursor: string | null = null;
    let scanned = 0;
    let invalid = 0;

    const seenCursors = new Set<string>();

    console.log(
        "=== SHOPIFY PRODUCT IDENTITY AUDIT ==="
    );

    while (true) {

        const page: Page =
            await shopifyAdminQuery<Page>(
                QUERY,
                {
                    first: 100,
                    after: cursor
                },
                150
            );

        for (const product of page.products.nodes) {

            scanned++;

            const id = String(
                product.legacyResourceId
            );

            const reasons: string[] = [];

            if (!/^[1-9]\d*$/.test(id)) {
                reasons.push("INVALID_LEGACY_ID");
            }

            if (
                product.id !==
                `gid://shopify/Product/${id}`
            ) {
                reasons.push("GRAPHQL_ID_MISMATCH");
            }

            if (!product.title?.trim()) {
                reasons.push("EMPTY_TITLE");
            }

            if (
                !isValidShopifyHandle(product.handle)
            ) {
                reasons.push("INVALID_HANDLE");
            }

            if (reasons.length) {

                invalid++;

                console.log(
                    "=== INVALID PRODUCT RECORD ==="
                );

                console.log(
                    JSON.stringify({
                        position: scanned,
                        ...product,
                        reasons
                    }, null, 2)
                );
            }
        }

        console.log(
            "[IDENTITY AUDIT] Scanned:",
            scanned,
            "| Invalid:",
            invalid
        );

        if (!page.products.pageInfo.hasNextPage) {
            break;
        }

        if (scanned >= 25000) {
            throw new Error(
                "Pagination limit reached; audit incomplete"
            );
        }

        const nextCursor =
            page.products.pageInfo.endCursor;

        if (
            !nextCursor ||
            nextCursor === cursor ||
            seenCursors.has(nextCursor) ||
            !page.products.nodes.length
        ) {
            throw new Error("Pagination cursor error");
        }

        seenCursors.add(nextCursor);

        cursor = nextCursor;
    }

    console.log("=== IDENTITY AUDIT SUMMARY ===");
    console.log("TOTAL PRODUCTS SCANNED:", scanned);
    console.log("INVALID PRODUCT RECORDS:", invalid);
    console.log("VALID PRODUCT RECORDS:", scanned - invalid);
    console.log("PRODUCT MODIFICATIONS: NONE");
    console.log("AI GENERATION: NOT EXECUTED");
    console.log("DATABASE WRITES: NONE");
    console.log("IDENTITY AUDIT COMPLETE");
}

main().catch(error => {

    console.error(
        "IDENTITY AUDIT FAILED:",
        error instanceof Error
            ? error.message
            : String(error)
    );

    process.exitCode = 1;
});