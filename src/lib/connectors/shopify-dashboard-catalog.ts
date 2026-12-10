import "server-only";

import type {
    CatalogProduct
} from "./dailus-retail";

import {
    type AdminCatalogProduct,
    fetchAdminExactProduct
} from "./shopify-admin-catalog";

import {
    searchLocalShopifyCatalog,
    findLocalShopifyProduct
} from "./shopify-local-catalog";

import {
    extractShopifyProductHandle
} from "./shopify-product-identity";

// SHOPIFY_DASHBOARD_CATALOG_V1
// SHOPIFY_VERIFIED_PRODUCT_CACHE_V1

const VERIFIED_PRODUCT_CACHE_TTL_MS = 30_000;
const VERIFIED_PRODUCT_CACHE_MAX_ENTRIES = 100;

const verifiedProductCache = new Map<
    string,
    {
        handle: string;
        expiresAt: number;
        product: AdminCatalogProduct;
    }
>();

const inFlightProductFetches = new Map<
    string,
    Promise<AdminCatalogProduct>
>();


export function isShopifyAdminEnabled(): boolean {

    return process.env.SHOPIFY_ADMIN_ENABLED === "true";
}

function requireAdminEnabled() {

    if (!isShopifyAdminEnabled()) {
        throw new Error(
            "Shopify Admin catalog integration is disabled"
        );
    }
}

function approvedImage(value: string): boolean {

    try {

        const url = new URL(value);

        return (
            value.length <= 2048 &&
            url.protocol === "https:" &&
            url.hostname === "cdn.shopify.com" &&
            !url.username &&
            !url.password &&
            !url.port
        );

    } catch {

        return false;
    }
}

export function adaptAdminCatalogProduct(
    product: AdminCatalogProduct
): CatalogProduct {

    const numericId = Number(product.id);

    if (
        !Number.isSafeInteger(numericId) ||
        numericId <= 0 ||
        String(numericId) !== product.id
    ) {
        throw new Error(
            "Product ID cannot be represented safely"
        );
    }

    if (
        !product.productUrl ||
        extractShopifyProductHandle(
            product.productUrl
        ) !== product.handle
    ) {
        throw new Error(
            "Invalid product storefront URL"
        );
    }

    const images = product.images
        .filter(approvedImage)
        .slice(0, 10);

    if (!images.length) {
        throw new Error(
            "Product has no approved image references"
        );
    }

    return {

        id: numericId,

        title: product.title.trim().slice(0, 300),

        vendor: product.vendor.slice(0, 200),

        description:
            product.description.slice(0, 1500),

        productUrl: product.productUrl,

        images,

        variants: product.variants
            .slice(0, 20)
            .map(variant => ({

                title: variant.title.slice(0, 200),

                // Prevent currency-unit mismatch
                // with legacy storefront pricing.

                price: null
            }))
    };
}

function relevanceScore(
    product: AdminCatalogProduct,
    query: string
): number {

    const term = query.trim().toLowerCase();

    const title = product.title.toLowerCase();

    const vendor = product.vendor.toLowerCase();

    const type = product.productType.toLowerCase();

    const tags = product.tags
        .join(" ")
        .toLowerCase();

    let score = 0;

    if (product.id === term) score += 1000;

    if (title === term) score += 500;

    if (title.startsWith(term)) score += 150;

    if (title.includes(term)) score += 100;

    if (vendor === term) score += 80;

    if (vendor.includes(term)) score += 30;

    if (type.includes(term)) score += 10;

    if (tags.includes(term)) score += 5;

    for (const word of term.split(/\s+/)) {

        if (title.includes(word)) score += 25;

        if (vendor.includes(word)) score += 10;
    }

    return score;
}

export async function searchDashboardCatalog(
    query: string,
    page = 1,
    pageSize = 30
) {

    requireAdminEnabled();

    query = query.trim();

    if (
        query.length < 2 ||
        query.length > 100 ||
        !Number.isSafeInteger(page) ||
        page < 1 ||
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100
    ) {
        throw new Error(
            "Invalid dashboard catalog search parameters"
        );
    }

    const first =
        await searchLocalShopifyCatalog({

            query,

            eligibleOnly: true,

            page: 1,

            pageSize: 100
        });

    const matches = [...first.products];

    for (
        let current = 2;
        current <= first.totalPages;
        current++
    ) {

        const next =
            await searchLocalShopifyCatalog({

                query,

                eligibleOnly: true,

                page: current,

                pageSize: 100
            });

        matches.push(...next.products);
    }

    matches.sort((a, b) =>

        relevanceScore(b, query) -
        relevanceScore(a, query) ||

        a.title.localeCompare(b.title) ||

        a.id.localeCompare(b.id)
    );

    const offset = (page - 1) * pageSize;

    const products = matches
        .slice(offset, offset + pageSize)
        .map(adaptAdminCatalogProduct);

    return {

        products,

        totalMatches: matches.length,

        totalPages: Math.ceil(
            matches.length / pageSize
        ),

        page,

        pageSize,

        catalogCompletedAt:
            first.catalogCompletedAt,

        catalogAgeMinutes:
            first.catalogAgeMinutes
    };
}

export async function verifyDashboardCatalogProduct(
    selection: unknown
): Promise<CatalogProduct> {

    requireAdminEnabled();

    if (
        !selection ||
        typeof selection !== "object" ||
        Array.isArray(selection)
    ) {
        throw new Error(
            "Invalid product selection"
        );
    }

    const raw = selection as Record<string, unknown>;

    if (
        typeof raw.id !== "number" ||
        !Number.isSafeInteger(raw.id) ||
        raw.id <= 0 ||
        typeof raw.productUrl !== "string"
    ) {
        throw new Error(
            "Invalid selected product identity"
        );
    }

    const id = String(raw.id);

    const selectedHandle =
        extractShopifyProductHandle(
            raw.productUrl
        );

    if (!selectedHandle) {
        throw new Error(
            "Invalid selected product URL"
        );
    }

    const local =
        await findLocalShopifyProduct(id);

    if (
        !local ||
        local.handle !== selectedHandle
    ) {
        throw new Error(
            "Selected product not found in local catalog"
        );
    }

    let live: AdminCatalogProduct;

    const cached = verifiedProductCache.get(id);

    if (
        cached &&
        cached.expiresAt > Date.now() &&
        cached.handle === selectedHandle
    ) {
        live = cached.product;

        console.log(
            "[SHOPIFY VERIFICATION] Cache hit:",
            id
        );
    } else {
        if (cached) {
            verifiedProductCache.delete(id);
        }

        let pending = inFlightProductFetches.get(id);

        if (!pending) {
            pending = fetchAdminExactProduct(id);
            inFlightProductFetches.set(id, pending);
        } else {
            console.log(
                "[SHOPIFY VERIFICATION] Reusing in-flight request:",
                id
            );
        }

        try {
            live = await pending;
        } finally {
            if (inFlightProductFetches.get(id) === pending) {
                inFlightProductFetches.delete(id);
            }
        }
    }

    if (
        live.id !== local.id ||
        live.shopifyGid !== local.shopifyGid ||
        live.handle !== local.handle
    ) {
        throw new Error(
            "Shopify product identity changed. Refresh catalog."
        );
    }

    if (!live.eligibleForCreative) {
        throw new Error(
            "Product is no longer eligible for creative generation"
        );
    }

    // Cache only successfully verified Shopify products.
    const now = Date.now();

    for (const [cacheId, entry] of verifiedProductCache) {
        if (entry.expiresAt <= now) {
            verifiedProductCache.delete(cacheId);
        }
    }

    if (!verifiedProductCache.has(id) &&
        verifiedProductCache.size >= VERIFIED_PRODUCT_CACHE_MAX_ENTRIES) {
        const oldestKey = verifiedProductCache.keys().next().value;

        if (oldestKey !== undefined) {
            verifiedProductCache.delete(oldestKey);
        }
    }

    verifiedProductCache.set(id, {
        handle: selectedHandle,
        expiresAt: now + VERIFIED_PRODUCT_CACHE_TTL_MS,
        product: live
    });
    console.log(
        "[SHOPIFY DASHBOARD CATALOG V1] Exact product verified:",
        live.id
    );

    return adaptAdminCatalogProduct(live);
}