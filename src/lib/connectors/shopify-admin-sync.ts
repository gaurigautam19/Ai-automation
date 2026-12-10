import "server-only";

import {
    fetchAdminCatalogPage,
    type AdminCatalogProduct
} from "./shopify-admin-catalog";

import {
    getShopifyAdminConfig
} from "./shopify-admin-auth";

import {
    mkdir,
    writeFile,
    readFile,
    rename,
    unlink,
    readdir,
    open
} from "node:fs/promises";

import path from "node:path";
import { randomUUID } from "node:crypto";

// SHOPIFY_ADMIN_RESUMABLE_SYNC_V2

const PAGE_SIZE = 10;
const PAGINATION_LIMIT = 25000;

const DIRECTORY = path.resolve(
    ".local-media",
    "shopify-catalog"
);

const CHECKPOINT_DIRECTORY = path.join(
    DIRECTORY,
    "checkpoints-v2"
);

const OUTPUT = path.join(
    DIRECTORY,
    "products.json"
);

const LOCK = path.join(
    DIRECTORY,
    "sync-v2.lock"
);

type Checkpoint = {
    version: string;
    shop: string;
    apiVersion: string;
    pageNumber: number;
    startedAt: string;
    savedAt: string;
    inputCursor: string | null;
    nextCursor: string | null;
    hasNextPage: boolean;
    products: AdminCatalogProduct[];
};

async function atomicWrite(
    destination: string,
    value: unknown
) {

    const temporary =
        destination + "." + randomUUID() + ".tmp";

    try {

        await writeFile(
            temporary,
            JSON.stringify(value, null, 2),
            {
                encoding: "utf8",
                flag: "wx"
            }
        );

        await rename(temporary, destination);

    } catch (error) {

        await unlink(temporary).catch(
            () => undefined
        );

        throw error;
    }
}

function checkpointPath(pageNumber: number) {

    return path.join(
        CHECKPOINT_DIRECTORY,
        `page-${String(pageNumber).padStart(6, "0")}.json`
    );
}

export async function synchronizeShopifyCatalog() {

    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.SCHEDULER_EXECUTION_ENABLED !== "false"
    ) {
        throw new Error(
            "Catalog synchronization safety check failed"
        );
    }

    const config = getShopifyAdminConfig();

    await mkdir(
        CHECKPOINT_DIRECTORY,
        { recursive: true }
    );

    let lock;

    try {

        lock = await open(LOCK, "wx");

    } catch {

        throw new Error(
            "Catalog synchronization lock unavailable. " +
            "Check whether another sync is running."
        );
    }

    try {

        await lock.writeFile(
            JSON.stringify({
                pid: process.pid,
                startedAt: new Date().toISOString()
            })
        );

        let startedAt = new Date().toISOString();

        const products = new Map<
            string,
            AdminCatalogProduct
        >();

        const seenCursors = new Set<string>();

        let cursor: string | null = null;

        let pageNumber = 0;

        let hasNextPage = true;

        console.log(
            "=== SHOPIFY ADMIN RESUMABLE SYNC V2 ==="
        );

        function addProducts(
            records: AdminCatalogProduct[]
        ) {

            for (const product of records) {

                if (
                    !product.id ||
                    !product.title ||
                    product.shopifyGid !==
                        `gid://shopify/Product/${product.id}`
                ) {
                    throw new Error(
                        "Invalid checkpoint product identity"
                    );
                }

                if (products.has(product.id)) {
                    throw new Error(
                        "Duplicate product detected: " +
                        product.id
                    );
                }

                products.set(
                    product.id,
                    product
                );
            }
        }

        function advanceCursor(
            nextCursor: string | null,
            more: boolean
        ) {

            if (more) {

                if (
                    !nextCursor ||
                    nextCursor === cursor ||
                    seenCursors.has(nextCursor)
                ) {
                    throw new Error(
                        "Catalog pagination cursor error"
                    );
                }

                seenCursors.add(nextCursor);
            }

            cursor = nextCursor;
            hasNextPage = more;
        }

        const files = (
            await readdir(CHECKPOINT_DIRECTORY)
        )
            .filter(name =>
                /^page-\d{6}\.json$/.test(name)
            )
            .sort();

        for (const name of files) {

            const checkpoint = JSON.parse(
                await readFile(
                    path.join(
                        CHECKPOINT_DIRECTORY,
                        name
                    ),
                    "utf8"
                )
            ) as Checkpoint;

            if (
                checkpoint.version !==
                    "SHOPIFY_ADMIN_RESUMABLE_SYNC_V2" ||
                checkpoint.shop !== config.shop ||
                checkpoint.apiVersion !==
                    config.apiVersion ||
                checkpoint.pageNumber !==
                    pageNumber + 1 ||
                checkpoint.inputCursor !== cursor ||
                !hasNextPage ||
                !Array.isArray(checkpoint.products)
            ) {
                throw new Error(
                    "Checkpoint validation failed: " +
                    name
                );
            }

            if (pageNumber === 0) {
                startedAt = checkpoint.startedAt;
            }

            addProducts(checkpoint.products);

            pageNumber++;

            advanceCursor(
                checkpoint.nextCursor,
                checkpoint.hasNextPage
            );
        }

        if (pageNumber > 0) {

            console.log(
                "[CATALOG RESUME] Restored pages:",
                pageNumber
            );

            console.log(
                "[CATALOG RESUME] Restored products:",
                products.size
            );

            console.log(
                "[CATALOG RESUME] Original start:",
                startedAt
            );
        }

        while (hasNextPage) {

            if (
                products.size >= PAGINATION_LIMIT
            ) {
                throw new Error(
                    "Shopify pagination safety limit reached"
                );
            }

            const inputCursor = cursor;

            const page =
                await fetchAdminCatalogPage(
                    cursor,
                    PAGE_SIZE
                );

            addProducts(page.products);

            const more =
                page.pageInfo.hasNextPage;

            const nextCursor =
                page.pageInfo.endCursor;

            if (
                more &&
                page.products.length === 0
            ) {
                throw new Error(
                    "Empty intermediate catalog page"
                );
            }

            advanceCursor(
                nextCursor,
                more
            );

            pageNumber++;

            const checkpoint: Checkpoint = {

                version:
                    "SHOPIFY_ADMIN_RESUMABLE_SYNC_V2",

                shop: config.shop,

                apiVersion: config.apiVersion,

                pageNumber,

                startedAt,

                savedAt:
                    new Date().toISOString(),

                inputCursor,

                nextCursor,

                hasNextPage: more,

                products: page.products
            };

            await atomicWrite(
                checkpointPath(pageNumber),
                checkpoint
            );

            console.log(
                "[CATALOG SYNC V2] Page:",
                pageNumber,
                "| Retrieved:",
                page.products.length,
                "| Total:",
                products.size,
                "| Checkpoint: SAVED"
            );
        }

        if (
            !products.size ||
            products.size > PAGINATION_LIMIT
        ) {
            throw new Error(
                "Invalid final catalog size"
            );
        }

        const records = Array.from(
            products.values()
        );

        const categories: Record<string, number> =
            Object.create(null);

        const brands: Record<string, number> =
            Object.create(null);

        const statuses: Record<string, number> =
            Object.create(null);

        for (const product of records) {

            const category =
                product.productType ||
                "Uncategorized";

            const brand =
                product.vendor || "Unknown";

            categories[category] =
                (categories[category] || 0) + 1;

            brands[brand] =
                (brands[brand] || 0) + 1;

            statuses[product.status] =
                (statuses[product.status] || 0) + 1;
        }

        const summary = {

            totalProducts: records.length,

            activeProducts: records.filter(
                p => p.status === "ACTIVE"
            ).length,

            archivedProducts: records.filter(
                p => p.status === "ARCHIVED"
            ).length,

            draftProducts: records.filter(
                p => p.status === "DRAFT"
            ).length,

            availableProducts: records.filter(
                p => p.inStock === true
            ).length,

            unavailableProducts: records.filter(
                p => p.inStock === false
            ).length,

            unknownAvailability: records.filter(
                p => p.inStock === null
            ).length,

            productsWithImages: records.filter(
                p => p.images.length > 0
            ).length,

            eligibleProducts: records.filter(
                p => p.eligibleForCreative
            ).length,

            incompleteImages: records.filter(
                p => !p.imagesComplete
            ).length,

            incompleteVariants: records.filter(
                p => !p.variantsComplete
            ).length,

            uniqueCategories:
                Object.keys(categories).length,

            uniqueBrands:
                Object.keys(brands).length,

            pagesRetrieved: pageNumber,

            duplicateProducts: 0
        };

        const snapshot = {

            version:
                "SHOPIFY_ADMIN_RESUMABLE_SYNC_V2",

            source:
                "SHOPIFY_ADMIN_GRAPHQL",

            shop: config.shop,

            paginationComplete: true,

            startedAt,

            completedAt:
                new Date().toISOString(),

            summary,

            categories,

            brands,

            statuses,

            products: records
        };

        await atomicWrite(
            OUTPUT,
            snapshot
        );

        console.log(
            "=== COMPLETE CATALOG SUMMARY ==="
        );

        console.table(summary);

        console.log(
            "=== PRODUCT CATEGORIES ==="
        );

        console.table(
            Object.entries(categories)
                .sort((a, b) => b[1] - a[1])
                .map(([category, count]) => ({
                    category,
                    count
                }))
        );

        console.log(
            "=== PRODUCT STATUS DISTRIBUTION ==="
        );

        console.table(statuses);

        console.log(
            "CATALOG FILE:", OUTPUT
        );

        console.log(
            "CHECKPOINTS RETAINED:", pageNumber
        );

        console.log(
            "PUBLIC STOREFRONT REQUESTS: NONE"
        );

        console.log(
            "PRODUCT MODIFICATIONS: NONE"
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
            "SHOPIFY ADMIN RESUMABLE SYNC V2 SUCCESSFUL"
        );

        return summary;

    } finally {

        await lock.close();

        await unlink(LOCK).catch(
            () => undefined
        );
    }
}