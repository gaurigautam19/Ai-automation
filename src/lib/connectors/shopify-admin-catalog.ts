// SHOPIFY_CATALOG_IDENTITY_V3

import {
    isValidShopifyHandle,
    verifyShopifyProductUrl
} from "./shopify-product-identity";

import "server-only";

import {
    shopifyAdminQuery
} from "./shopify-admin-client";

// SHOPIFY_ADMIN_CATALOG_V1

export type AdminCatalogProduct = {
    id: string;
    shopifyGid: string;
    title: string;
    handle: string;
    vendor: string;
    description: string;
    productType: string;
    tags: string[];
    status: string;
    productUrl: string | null;
    images: string[];
    variants: {
        id: string;
        title: string;
        price: string;
        availableForSale: boolean;
    }[];
    imagesComplete: boolean;
    variantsComplete: boolean;
    inStock: boolean | null;
    updatedAt: string;
    retrievedAt: string;
    eligibleForCreative: boolean;
};

type ProductNode = {
    id: string;
    legacyResourceId: string;
    title: string;
    handle: string;
    vendor: string;
    description: string;
    productType: string;
    tags: string[];
    status: string;
    onlineStoreUrl: string | null;
    updatedAt: string;

    featuredImage: {
        url: string;
    } | null;

    images: {
        nodes: {
            url: string;
        }[];
        pageInfo: {
            hasNextPage: boolean;
        };
    };

    variants: {
        nodes: {
            id: string;
            title: string;
            price: string;
            availableForSale: boolean;
        }[];
        pageInfo: {
            hasNextPage: boolean;
        };
    };
};

type ProductPage = {
    products: {
        nodes: ProductNode[];
        pageInfo: {
            hasNextPage: boolean;
            endCursor: string | null;
        };
    };
};

const PRODUCT_FIELDS = `
    id
    legacyResourceId
    title
    handle
    vendor
    description
    productType
    tags
    status
    onlineStoreUrl
    updatedAt

    featuredImage {
        url
    }

    images(first: 10) {
        nodes {
            url
        }

        pageInfo {
            hasNextPage
        }
    }

    variants(first: 20) {
        nodes {
            id
            title
            price
            availableForSale
        }

        pageInfo {
            hasNextPage
        }
    }
`;

const PAGE_QUERY = `
query AdminCatalogPage(
    $first: Int!,
    $after: String
) {
    products(
        first: $first,
        after: $after,
        sortKey: ID
    ) {
        nodes {
            ${PRODUCT_FIELDS}
        }

        pageInfo {
            hasNextPage
            endCursor
        }
    }
}
`;

const EXACT_PRODUCT_QUERY = `
query AdminExactProduct($id: ID!) {
    product(id: $id) {
        ${PRODUCT_FIELDS}
    }
}
`;

function approvedImage(value: string): string | null {

    try {

        const url = new URL(value);

        if (
            url.protocol !== "https:" ||
            url.hostname !== "cdn.shopify.com" ||
            url.username ||
            url.password ||
            url.port
        ) {
            return null;
        }

        return url.href;

    } catch {

        return null;
    }
}

function approvedProductUrl(
    value: string | null,
    handle: string
): string | null {

    return verifyShopifyProductUrl(
        value,
        handle
    );
}

function normalizeProduct(
    product: ProductNode
): AdminCatalogProduct {

    const id = String(product.legacyResourceId);

    if (
        !/^[1-9]\d*$/.test(id) ||
        product.id !== `gid://shopify/Product/${id}` ||
        !product.title?.trim() ||
        !isValidShopifyHandle(product.handle)
    ) {
        // SHOPIFY_PRODUCT_IDENTITY_DIAGNOSTICS_V2

        const reasons: string[] = [];

        if (!/^[1-9]\d*$/.test(id)) {
            reasons.push("INVALID_LEGACY_PRODUCT_ID");
        }

        if (
            product.id !==
            `gid://shopify/Product/${id}`
        ) {
            reasons.push("GRAPHQL_PRODUCT_ID_MISMATCH");
        }

        if (!product.title?.trim()) {
            reasons.push("EMPTY_PRODUCT_TITLE");
        }

        if (
            !isValidShopifyHandle(product.handle)
        ) {
            reasons.push("INVALID_PRODUCT_HANDLE_FORMAT");
        }

        console.error(
            "[SHOPIFY PRODUCT IDENTITY DIAGNOSTICS V2]",
            JSON.stringify({
                legacyResourceId: product.legacyResourceId,
                graphqlId: product.id,
                expectedGraphqlId:
                    `gid://shopify/Product/${id}`,
                title: product.title,
                handle: product.handle,
                status: product.status,
                reasons
            }, null, 2)
        );

        throw new Error(
            "Invalid Shopify Admin product identity: " +
            reasons.join(", ")
        );
    }

    const rawImages = [
        product.featuredImage?.url || "",
        ...product.images.nodes.map(
            image => image.url
        )
    ];

    const images = Array.from(
        new Set(
            rawImages
                .map(approvedImage)
                .filter(
                    (url): url is string => Boolean(url)
                )
        )
    );

    const variants = product.variants.nodes.map(
        variant => ({
            id: variant.id,
            title: variant.title,
            price: variant.price,
            availableForSale:
                variant.availableForSale === true
        })
    );

    const hasAvailableVariant = variants.some(
        variant => variant.availableForSale
    );

    const variantsComplete =
        !product.variants.pageInfo.hasNextPage;

    const inStock = hasAvailableVariant
        ? true
        : variantsComplete
            ? false
            : null;

    const productUrl = approvedProductUrl(
        product.onlineStoreUrl,
        product.handle
    );

    return {
        id,
        shopifyGid: product.id,
        title: product.title,
        handle: product.handle,
        vendor: product.vendor || "",
        description: product.description || "",
        productType: product.productType || "",
        tags: product.tags || [],
        status: product.status,
        productUrl,
        images,
        variants,
        imagesComplete:
            !product.images.pageInfo.hasNextPage,
        variantsComplete,
        inStock,
        updatedAt: product.updatedAt,
        retrievedAt: new Date().toISOString(),

        eligibleForCreative:
            product.status === "ACTIVE" &&
            Boolean(productUrl) &&
            images.length > 0 &&
            inStock === true
    };
}

export async function fetchAdminCatalogPage(
    after: string | null = null,
    first = 10
) {

    if (
        !Number.isInteger(first) ||
        first < 1 ||
        first > 10
    ) {
        throw new Error(
            "Catalog page size must be between 1 and 10"
        );
    }

    const response =
        await shopifyAdminQuery<ProductPage>(
            PAGE_QUERY,
            { first, after },
            900
        );

    const products = response.products.nodes.map(
        normalizeProduct
    );

    const pageInfo = response.products.pageInfo;

    if (
        pageInfo.hasNextPage &&
        (
            !pageInfo.endCursor ||
            pageInfo.endCursor === after ||
            products.length === 0
        )
    ) {
        throw new Error(
            "Shopify catalog pagination did not advance"
        );
    }

    return {
        products,
        pageInfo
    };
}

export async function fetchAdminExactProduct(
    id: string
): Promise<AdminCatalogProduct> {

    if (!/^[1-9]\d*$/.test(id)) {
        throw new Error("Invalid Shopify product ID");
    }

    const result = await shopifyAdminQuery<{
        product: ProductNode | null;
    }>(
        EXACT_PRODUCT_QUERY,
        {
            id: `gid://shopify/Product/${id}`
        },
        100
    );

    if (!result.product) {
        throw new Error(
            "Shopify Admin product not found"
        );
    }

    const product = normalizeProduct(
        result.product
    );

    if (product.id !== id) {
        throw new Error(
            "Shopify Admin product identity mismatch"
        );
    }

    return product;
}