import "server-only";

import sharp from "sharp";

import {
    discoverPinterestReferenceImages
} from "./pinterest-reference-fetch";

export type PinterestVisualReference = {
    pinId: string;
    title: string;
    buffer: Buffer;
    mimeType: "image/jpeg";
};

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export async function loadPinterestVisualReferences(
    boardId: string,
    matchedPinIds: string[]
): Promise<PinterestVisualReference[]> {

    if (
        process.env.PINTEREST_ENABLED !== "true" ||
        process.env.PINTEREST_AI_REFERENCE_ENABLED !== "true"
    ) {

        console.log(
            "[PINTEREST VISION] Reference transfer disabled"
        );

        return [];
    }

    const references =
        await discoverPinterestReferenceImages(
            boardId,
            matchedPinIds
        );

    const results: PinterestVisualReference[] = [];

    for (const reference of references.slice(0, 3)) {

        try {

            const url = new URL(reference.imageUrl);

            if (
                url.protocol !== "https:" ||
                url.hostname !== "i.pinimg.com" ||
                url.port ||
                url.username ||
                url.password
            ) {
                continue;
            }

            const response = await fetch(url, {

                cache: "no-store",

                redirect: "error",

                signal: AbortSignal.timeout(20000)

            });

            if (!response.ok) {
                continue;
            }

            const contentType =
                response.headers.get("content-type") || "";

            if (!contentType.startsWith("image/")) {
                continue;
            }

            const declaredSize = Number(
                response.headers.get("content-length") || 0
            );

            if (declaredSize > MAX_IMAGE_BYTES) {

                await response.body?.cancel();

                continue;
            }

            const reader = response.body?.getReader();

            if (!reader) continue;

            const chunks: Buffer[] = [];

            let totalBytes = 0;

            try {

                while (true) {

                    const { done, value } =
                        await reader.read();

                    if (done) break;

                    totalBytes += value.byteLength;

                    if (totalBytes > MAX_IMAGE_BYTES) {

                        await reader.cancel();

                        throw new Error(
                            "Reference image exceeds size limit"
                        );
                    }

                    chunks.push(Buffer.from(value));
                }

            } finally {

                reader.releaseLock();
            }

            const original = Buffer.concat(chunks);

            const processed = await sharp(original, {
                limitInputPixels: 20000000
            })
            .rotate()
            .resize(1000, 1000, {
                fit: "inside",
                withoutEnlargement: true
            })
            .flatten({ background: "#ffffff" })
            .jpeg({ quality: 88 })
            .toBuffer();

            results.push({

                pinId: reference.pinId,

                title: reference.title,

                buffer: processed,

                mimeType: "image/jpeg"

            });

            console.log(
                "[PINTEREST VISION] Reference prepared:",
                reference.pinId
            );

        } catch {

            console.warn(
                "[PINTEREST VISION] Reference skipped:",
                reference.pinId
            );
        }
    }

    console.log(
        "[PINTEREST VISION] Images prepared:",
        results.length
    );

    return results;
}
