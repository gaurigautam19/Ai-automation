import { listPinterestBoardPins } from "./pinterest-research";

async function main() {

    const response = await fetchBoards();

    const watch = response.items.find(
        (board: { name: string }) =>
            board.name.toLowerCase() === "watch"
    );

    if (!watch) {
        throw new Error("Watch board not found");
    }

    const pins = await listPinterestBoardPins(watch.id);

    console.log("\n=== PINTEREST MEDIA FORMATS ===");

    for (const pin of pins) {

        console.log(JSON.stringify({
            id: pin.id,
            title: pin.title,
            media: pin.media
        }, null, 2));
    }
}

async function fetchBoards() {

    const { pinterestRead } =
        await import("./pinterest-client");

    return pinterestRead("boards");
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
