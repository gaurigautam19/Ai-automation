import { shopifyAdminQuery } from "./shopify-admin-client";

type Product = {
    id: string;
    legacyResourceId: string;
    title: string;
    handle: string;
    vendor: string;
    status: string;
    featuredImage: {
        url: string;
    } | null;
};

type CatalogPage = {
    products: {
        nodes: Product[];
        pageInfo: {
            hasNextPage: boolean;
            endCursor: string | null;
        };
    };
};

const QUERY = `
query CatalogPageTest(
    $first: Int!,
    $after: String
) {
    products(
        first: $first,
        after: $after
    ) {
        nodes {
            id
            legacyResourceId
            title
            handle
            vendor
            status
            featuredImage {
                url
            }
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
        process.env.PUBLISHING_ENABLED !== "false"
    ) {
        throw new Error("Test safety check failed");
    }

    console.log("=== SHOPIFY ADMIN CLIENT V1 TEST ===");

    const first = await shopifyAdminQuery<CatalogPage>(
        QUERY,
        {
            first: 10,
            after: null
        },
        100
    );

    console.log("=== FIRST PRODUCT PAGE ===");

    console.table(
        first.products.nodes.map(product => ({
            id: product.legacyResourceId,
            title: product.title,
            status: product.status,
            imageAvailable: Boolean(
                product.featuredImage?.url
            )
        }))
    );

    console.log(
        "FIRST PAGE COUNT:",
        first.products.nodes.length
    );

    if (!first.products.pageInfo.hasNextPage) {
        throw new Error(
            "Additional catalog page unavailable for test"
        );
    }

    const cursor = first.products.pageInfo.endCursor;

    if (!cursor) {
        throw new Error("Missing pagination cursor");
    }

    const second = await shopifyAdminQuery<CatalogPage>(
        QUERY,
        {
            first: 10,
            after: cursor
        },
        100
    );

    console.log("=== SECOND PRODUCT PAGE ===");

    console.table(
        second.products.nodes.map(product => ({
            id: product.legacyResourceId,
            title: product.title,
            status: product.status,
            imageAvailable: Boolean(
                product.featuredImage?.url
            )
        }))
    );

    const combined = [
        ...first.products.nodes,
        ...second.products.nodes
    ];

    const unique = new Set(
        combined.map(product => product.id)
    );

    if (!second.products.nodes.length ||
        unique.size !== combined.length) {
        throw new Error("Product pagination test failed");
    }

    console.log("TOTAL PRODUCTS:", combined.length);
    console.log("UNIQUE PRODUCTS:", unique.size);
    console.log("DUPLICATE PRODUCTS: NONE");
    console.log("CURSOR PAGINATION: PASS");
    console.log("PRODUCT MODIFICATIONS: NONE");
    console.log("AUTOMATIC PUBLISHING: NOT EXECUTED");

    console.log(
        "SHOPIFY ADMIN CLIENT V1 TEST PASSED"
    );
}

main().catch(error => {

    console.error(
        "ADMIN CLIENT TEST FAILED:",
        error instanceof Error
            ? error.message
            : "Unknown error"
    );

    process.exitCode = 1;
});