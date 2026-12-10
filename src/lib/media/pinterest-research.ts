import "server-only";

import {
    getPinterestAccessToken
} from "./pinterest-client";

type PinterestPin = {
    id: string;
    title?: string;
    description?: string;
    board_id?: string;
    media?: unknown;
};

type PinterestPage = {
    items: PinterestPin[];
    bookmark?: string | null;
};

export async function listPinterestBoardPins(
    boardId: string
): Promise<PinterestPin[]> {

    if (!/^\d{1,18}$/.test(boardId)) {
        throw new Error("Invalid Pinterest board ID");
    }

    const pins = new Map<string, PinterestPin>();
    const bookmarks = new Set<string>();

    let bookmark: string | null = null;

    for (let page = 1; page <= 20; page++) {

        const url = new URL(
            `https://api.pinterest.com/v5/boards/${boardId}/pins`
        );

        url.searchParams.set("page_size", "100");

        if (bookmark) {
            url.searchParams.set("bookmark", bookmark);
        }

        const token = await getPinterestAccessToken();

        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${token}`
            },
            cache: "no-store",
            signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
            throw new Error(
                `Pinterest board retrieval failed: HTTP ${response.status}`
            );
        }

        const data = await response.json() as PinterestPage;

        for (const pin of data.items || []) {
            if (pin.id) pins.set(pin.id, pin);
        }

        console.log(
            `[PINTEREST] Page ${page}: ${data.items?.length || 0} Pins`
        );

        bookmark = data.bookmark || null;

        if (!bookmark) {
            return [...pins.values()];
        }

        if (bookmarks.has(bookmark)) {
            throw new Error("Repeated Pinterest pagination cursor");
        }

        bookmarks.add(bookmark);
    }

    throw new Error("Pinterest pagination safety limit reached");
}

export function searchPinterestBoardPins(
    pins: PinterestPin[],
    query: string
) {

    const keywords = query
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean);

    return pins.map(pin => {

        const content = [
            pin.title || "",
            pin.description || ""
        ].join(" ").toLowerCase();

        const score = keywords.reduce(
            (total, keyword) =>
                total + (content.includes(keyword) ? 1 : 0),
            0
        );

        return { pin, score };

    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map(item => ({
        id: item.pin.id,
        title: item.pin.title,
        url: `https://www.pinterest.com/pin/${item.pin.id}/`
    }));
}
