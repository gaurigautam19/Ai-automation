import { pinterestRead } from "./pinterest-client";

async function main() {

    console.log("\n=== PINTEREST API TEST ===\n");

    const account = await pinterestRead("user_account");

    console.log("Connected account:", account.username);
    console.log("Account type:", account.account_type);

    const boards = await pinterestRead("boards");

    console.log("\n=== AVAILABLE BOARDS ===");

    const boardItems = boards.items || [];

    console.log("Boards on first page:", boardItems.length);

    for (const board of boardItems) {
        console.log(JSON.stringify({
            id: board.id,
            name: board.name,
            pinCount: board.pin_count
        }));
    }

    const pins = await pinterestRead("pins");

    console.log("\n=== AVAILABLE PINS ===");

    const pinItems = pins.items || [];

    console.log("Pins on first page:", pinItems.length);

    for (const pin of pinItems.slice(0, 10)) {
        console.log(JSON.stringify({
            id: pin.id,
            title: pin.title,
            boardId: pin.board_id,
            hasMedia: Boolean(pin.media)
        }));
    }

    console.log("\nPINTEREST RESEARCH TEST SUCCESSFUL");
}

main().catch(error => {
    console.error("PINTEREST ERROR:", error.message);
    process.exitCode = 1;
});
