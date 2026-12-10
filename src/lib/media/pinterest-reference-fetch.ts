import "server-only";

import {
    listPinterestBoardPins
} from "./pinterest-research";

type ReferenceImage = {
    pinId: string;
    title: string;
    imageUrl: string;
    sourceUrl: string;
    width: number;
    height: number;
};

type PinterestImage = {
    url?: string;
    width?: number;
    height?: number;
};

export async function discoverPinterestReferenceImages(
    boardId: string,
    matchedPinIds: string[]
): Promise<ReferenceImage[]> {

    if (process.env.PINTEREST_ENABLED !== "true") {
        return [];
    }

    const pins = await listPinterestBoardPins(boardId);

    const references: ReferenceImage[] = [];

    for (const pin of pins) {

        if (!matchedPinIds.includes(pin.id)) {
            continue;
        }

        const media = pin.media as {
            media_type?: string;
            images?: Record<string, PinterestImage>;
        } | undefined;

        if (
            !(media?.media_type === "image" || media?.media_type === "video") ||
            !media.images
        ) {
            continue;
        }

        const images = Object.values(media.images)
            .filter(image => {

                if (!image.url) return false;

                try {

                    const url = new URL(image.url);

                    return (
                        url.protocol === "https:" &&
                        url.hostname === "i.pinimg.com"
                    );

                } catch {
                    return false;
                }
            })
            .sort((a, b) =>
                (b.width || 0) - (a.width || 0)
            );

        const image = images[0];

        if (!image?.url) continue;

        references.push({
            pinId: pin.id,
            title: pin.title || "Untitled",
            imageUrl: image.url,
            sourceUrl:
                "https://www.pinterest.com/pin/" +
                pin.id + "/",
            width: image.width || 0,
            height: image.height || 0
        });
    }

    console.log(
        "[PINTEREST REFERENCES] Available image URLs:",
        references.length
    );

    return references.slice(0, 4);
}
