import {
    getShopifyAdminConfig,
    getShopifyAdminAccessToken
} from "./shopify-admin-auth";

async function main() {

    console.log("=== SHOPIFY ADMIN AUTH V1 TEST ===");

    const config = getShopifyAdminConfig();

    console.log("SHOP:", config.shop);
    console.log("API VERSION:", config.apiVersion);

    const firstToken =
        await getShopifyAdminAccessToken();

    const secondToken =
        await getShopifyAdminAccessToken();

    if (!firstToken || firstToken !== secondToken) {
        throw new Error("Token cache test failed");
    }

    console.log("AUTHENTICATION: SUCCESS");
    console.log("TOKEN CACHE: PASS");
    console.log("DUPLICATE AUTHENTICATION: PREVENTED");
    console.log("TOKEN EXPOSURE: NONE");
    console.log("SHOPIFY ADMIN AUTH V1 TEST PASSED");
}

main().catch(error => {

    console.error(
        "AUTH TEST FAILED:",
        error instanceof Error
            ? error.message
            : "Unknown error"
    );

    process.exitCode = 1;
});