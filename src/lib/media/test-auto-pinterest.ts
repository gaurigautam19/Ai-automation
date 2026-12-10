import { discoverProductResearch } from "./pinterest-product-research";

async function main() {

    const result = await discoverProductResearch({
        title: "Timex Men's Weekender Watch",
        vendor: "Timex",
        description: "Premium wristwatch with black strap",
        productType: "Watch"
    });

    console.log("\n=== AUTOMATIC PINTEREST RESEARCH ===");
    console.log("Selected board:", result.board?.name);
    console.log("Accessible Pins:", result.totalPins);
    console.log("Relevant references:", result.matches.length);

    console.log(JSON.stringify(result.matches, null, 2));
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
