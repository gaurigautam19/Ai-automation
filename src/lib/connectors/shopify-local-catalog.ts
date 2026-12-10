import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
    type AdminCatalogProduct
} from "./shopify-admin-catalog";

import {
    getShopifyAdminConfig
} from "./shopify-admin-auth";

import {
    isValidShopifyHandle,
    verifyShopifyProductUrl
} from "./shopify-product-identity";

// SHOPIFY_LOCAL_CATALOG_V1

const CATALOG_FILE = path.resolve(
    ".local-media",
    "shopify-catalog",
    "products.json"
);

type Snapshot = {
    version: string;
    source: string;
    shop: string;
    paginationComplete: boolean;
    startedAt: string;
    completedAt: string;
    summary: {
        totalProducts: number;
        eligibleProducts: number;
    };
    products: AdminCatalogProduct[];
};

type SearchOptions = {
    query?: string;
    category?: string;
    vendor?: string;
    eligibleOnly?: boolean;
    page?: number;
    pageSize?: number;
};

let cachedSnapshot: Snapshot | null = null;

let cachedModifiedAt = 0;

let cachedSize = 0;

let productIndex = new Map<
    string,
    AdminCatalogProduct
>();

export async function loadLocalShopifyCatalog() {

    const information = await stat(CATALOG_FILE);

    const config = getShopifyAdminConfig();

    if (
        cachedSnapshot &&
        cachedSnapshot.shop === config.shop &&
        cachedModifiedAt === information.mtimeMs &&
        cachedSize === information.size
    ) {
        return cachedSnapshot;
    }

    const snapshot = JSON.parse(
        await readFile(CATALOG_FILE, "utf8")
    ) as Snapshot;

    if (
        snapshot.version !==
            "SHOPIFY_ADMIN_RESUMABLE_SYNC_V2" ||
        snapshot.source !==
            "SHOPIFY_ADMIN_GRAPHQL" ||
        snapshot.shop !== config.shop ||
        snapshot.paginationComplete !== true ||
        !Array.isArray(snapshot.products) ||
        snapshot.products.length === 0 ||
        snapshot.summary?.totalProducts !==
            snapshot.products.length ||
        !Number.isFinite(
            Date.parse(snapshot.completedAt)
        )
    ) {
        throw new Error(
            "Invalid or incomplete Shopify catalog snapshot"
        );
    }

    const index = new Map<
        string,
        AdminCatalogProduct
    >();

    for (const product of snapshot.products) {

        if (
            !/^[1-9]\d*$/.test(product.id) ||
            product.shopifyGid !==
                `gid://shopify/Product/${product.id}` ||
            !product.title?.trim() ||
            !isValidShopifyHandle(product.handle) ||
            index.has(product.id)
        ) {
            throw new Error(
                "Local catalog product identity validation failed"
            );
        }

        if (
            product.productUrl &&
            !verifyShopifyProductUrl(
                product.productUrl,
                product.handle
            )
        ) {
            throw new Error(
                "Local catalog product URL validation failed"
            );
        }

        index.set(product.id, product);
    }

    cachedSnapshot = snapshot;

    cachedModifiedAt = information.mtimeMs;

    cachedSize = information.size;

    productIndex = index;

    console.log(
        "[LOCAL SHOPIFY CATALOG V1] Products loaded:",
        index.size
    );

    return snapshot;
}

export async function searchLocalShopifyCatalog(
    options: SearchOptions = {}
) {

    const snapshot =
        await loadLocalShopifyCatalog();

    const query =
        (options.query || "").trim().toLowerCase();

    const category =
        (options.category || "").trim().toLowerCase();

    const vendor =
        (options.vendor || "").trim().toLowerCase();

    const eligibleOnly =
        options.eligibleOnly ?? true;

    const page =
        options.page ?? 1;

    const pageSize =
        options.pageSize ?? 30;

    if (
        query.length > 100 ||
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100
    ) {
        throw new Error(
            "Invalid catalog search parameters"
        );
    }

    const words = query
        .split(/\s+/)
        .filter(Boolean);

    const matches = snapshot.products.filter(
        product => {

            if (
                eligibleOnly &&
                !product.eligibleForCreative
            ) {
                return false;
            }

            if (
                category &&
                (product.productType || "Uncategorized")
                    .toLowerCase() !== category
            ) {
                return false;
            }

            if (
                vendor &&
                product.vendor.toLowerCase() !== vendor
            ) {
                return false;
            }

            const searchable = [
                product.id,
                product.title,
                product.vendor,
                product.handle,
                product.productType,
                ...product.tags
            ]
                .join(" ")
                .toLowerCase();

            return words.every(
                word => searchable.includes(word)
            );
        }
    );

    const offset =
        (page - 1) * pageSize;

    return {
        source: "LOCAL_SHOPIFY_CATALOG",
        catalogCompletedAt: snapshot.completedAt,

        catalogAgeMinutes: Math.max(
            0,
            Math.floor(
                (Date.now() -
                    Date.parse(snapshot.completedAt)) /
                    60000
            )
        ),

        totalCatalogProducts:
            snapshot.products.length,

        eligibleCatalogProducts:
            snapshot.summary.eligibleProducts,

        query,
        page,
        pageSize,

        totalMatches: matches.length,

        totalPages: Math.ceil(
            matches.length / pageSize
        ),

        products: matches.slice(
            offset,
            offset + pageSize
        )
    };
}

export async function findLocalShopifyProduct(
    id: string
): Promise<AdminCatalogProduct | null> {

    if (!/^[1-9]\d*$/.test(id)) {
        throw new Error(
            "Invalid Shopify product ID"
        );
    }

    await loadLocalShopifyCatalog();

    return productIndex.get(id) || null;
}