import {
    discoverProductResearch
} from "./pinterest-product-research";

import {
    discoverPinterestReferenceImages
} from "./pinterest-reference-fetch";

async function main() {

    const research = await discoverProductResearch({
        title: "TIMEX Expedition Brown Leather Band Watch",
        vendor: "Timex",
        productType: "Watch"
    });

    if (!research.board) {
        throw new Error("No matching board found.");
    }

    const images =
        await discoverPinterestReferenceImages(
            research.board.id,
            research.matches.map(pin => pin.id)
        );

    console.log("\n=== PINTEREST VISUAL REFERENCES ===");

    console.log("Board:", research.board.name);
    console.log("Images discovered:", images.length);

    for (const image of images) {

        console.log({
            title: image.title,
            width: image.width,
            height: image.height,
            imageUrlAvailable: Boolean(image.imageUrl)
        });
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
