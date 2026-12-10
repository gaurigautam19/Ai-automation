import "server-only";

// SHOPIFY_ADMIN_AUTH_V1

type TokenCache = {
    accessToken: string;
    expiresAt: number;
};

let cachedToken: TokenCache | null = null;

let pendingToken: Promise<string> | null = null;

const RENEWAL_BUFFER_MS = 5 * 60 * 1000;

export function getShopifyAdminConfig() {

    const shop = process.env.SHOPIFY_SHOP?.trim();

    const clientId =
        process.env.SHOPIFY_CLIENT_ID?.trim();

    const clientSecret =
        process.env.SHOPIFY_CLIENT_SECRET?.trim();

    const apiVersion =
        process.env.SHOPIFY_API_VERSION?.trim();

    if (
        !shop ||
        !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)
    ) {
        throw new Error("Invalid Shopify Admin domain");
    }

    if (
        !clientId ||
        !clientSecret ||
        clientId === "your-client-id" ||
        clientSecret === "your-client-secret"
    ) {
        throw new Error("Shopify Admin credentials missing");
    }

    if (
        !apiVersion ||
        !/^\d{4}-(01|04|07|10)$/.test(apiVersion)
    ) {
        throw new Error("Invalid Shopify Admin API version");
    }

    return {
        shop,
        clientId,
        clientSecret,
        apiVersion
    };
}

async function requestAccessToken(): Promise<string> {

    const config = getShopifyAdminConfig();

    const requestedAt = Date.now();

    const response = await fetch(
        `https://${config.shop}/admin/oauth/access_token`,
        {
            method: "POST",
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(30000),

            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded",
                Accept: "application/json"
            },

            body: new URLSearchParams({
                grant_type: "client_credentials",
                client_id: config.clientId,
                client_secret: config.clientSecret
            })
        }
    );

    if (!response.ok) {

        await response.body?.cancel();

        throw new Error(
            `Shopify Admin authentication HTTP ${response.status}`
        );
    }

    const data = await response.json() as {
        access_token?: string;
        scope?: string;
        expires_in?: number;
    };

    if (
        typeof data.access_token !== "string" ||
        !data.access_token ||
        typeof data.expires_in !== "number" ||
        !Number.isFinite(data.expires_in) ||
        data.expires_in <= 300
    ) {
        throw new Error(
            "Invalid Shopify Admin authentication response"
        );
    }

    const scopes = (data.scope || "")
        .split(",")
        .map(scope => scope.trim());

    if (!scopes.includes("read_products")) {
        throw new Error(
            "Shopify read_products permission missing"
        );
    }

    cachedToken = {
        accessToken: data.access_token,
        expiresAt:
            requestedAt + data.expires_in * 1000
    };

    console.log(
        "[SHOPIFY ADMIN AUTH V1] Authentication successful"
    );

    console.log(
        "[SHOPIFY ADMIN AUTH V1] Token cached securely"
    );

    console.log(
        "[SHOPIFY ADMIN AUTH V1] Product read scope verified"
    );

    return cachedToken.accessToken;
}

export async function getShopifyAdminAccessToken():
    Promise<string> {

    if (
        cachedToken &&
        cachedToken.expiresAt >
            Date.now() + RENEWAL_BUFFER_MS
    ) {

        console.log(
            "[SHOPIFY ADMIN AUTH V1] Cached token reused"
        );

        return cachedToken.accessToken;
    }

    if (pendingToken) {
        return pendingToken;
    }

    pendingToken = requestAccessToken();

    try {
        return await pendingToken;
    } finally {
        pendingToken = null;
    }
}

export function invalidateShopifyAdminToken() {

    cachedToken = null;

    console.log(
        "[SHOPIFY ADMIN AUTH V1] Token cache invalidated"
    );
}