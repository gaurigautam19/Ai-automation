import "server-only";

// SHOPIFY_COMPATIBLE_PRODUCT_IDENTITY_V3

const STORE = "https://dailusretail.com";

export function isValidShopifyHandle(
    handle: unknown
): handle is string {

    if (
        typeof handle !== "string" ||
        !handle.length ||
        handle.length > 1024
    ) {
        return false;
    }

    return /^[\p{L}\p{N}\p{M}_®™-]+$/u.test(handle);
}

export function buildShopifyProductUrl(
    handle: string
): string {

    if (!isValidShopifyHandle(handle)) {
        throw new Error("Invalid Shopify product handle");
    }

    return `${STORE}/products/${encodeURIComponent(handle)}`;
}

export function extractShopifyProductHandle(
    value: string
): string | null {

    try {

        const url = new URL(value);

        if (
            url.origin !== STORE ||
            url.username ||
            url.password ||
            url.port
        ) {
            return null;
        }

        const match = url.pathname.match(
            /^\/products\/([^/]+)\/?$/
        );

        if (!match) {
            return null;
        }

        const handle = decodeURIComponent(
            match[1]
        );

        return isValidShopifyHandle(handle)
            ? handle
            : null;

    } catch {

        return null;
    }
}

export function verifyShopifyProductUrl(
    value: string | null,
    expectedHandle: string
): string | null {

    if (
        !value ||
        !isValidShopifyHandle(expectedHandle)
    ) {
        return null;
    }

    const actualHandle =
        extractShopifyProductHandle(value);

    if (actualHandle !== expectedHandle) {
        return null;
    }

    return buildShopifyProductUrl(
        expectedHandle
    );
}