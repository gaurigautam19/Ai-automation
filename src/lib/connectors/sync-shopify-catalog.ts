import {
    synchronizeShopifyCatalog
} from "./shopify-admin-sync";

async function main() {

    await synchronizeShopifyCatalog();
}

main().catch(error => {

    console.error(
        "CATALOG SYNC FAILED:",
        error instanceof Error
            ? error.message
            : "Unknown error"
    );

    process.exitCode = 1;
});