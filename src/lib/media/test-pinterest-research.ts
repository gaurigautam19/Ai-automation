import {
    listPinterestBoardPins,
    searchPinterestBoardPins
} from "./pinterest-research";

async function main() {

    const boardId = process.argv[2];
    const query = process.argv.slice(3).join(" ");

    const pins = await listPinterestBoardPins(boardId);

    console.log("\nTotal accessible Pins:", pins.length);

    const matches = searchPinterestBoardPins(pins, query);

    console.log("\nResearch matches:", matches.length);

    for (const pin of matches) {
        console.log(JSON.stringify(pin));
    }

    console.log("\nPINTEREST BOARD SEARCH SUCCESSFUL");
}

main().catch(error => {
    console.error("PINTEREST ERROR:", error.message);
    process.exitCode = 1;
});
