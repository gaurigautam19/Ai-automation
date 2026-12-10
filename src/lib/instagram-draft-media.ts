import "server-only";

import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { lstat, realpath, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { uploadPublishingImage } from "./cloudinary-media";

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function prepareInstagramDraftMedia(
    draftId: number
): Promise<{
    imageUrl: string;
    caption: string;
}> {

    if (
        process.env.NODE_ENV !== "production" ||
        process.env.PUBLISHING_ENABLED !== "true" ||
        process.env.OWNER_AUTH_ENABLED !== "true"
    ) {
        throw new Error("Instagram media preparation is disabled.");
    }

    if (
        !Number.isSafeInteger(draftId) ||
        draftId <= 0
    ) {
        throw new Error("Invalid draft ID.");
    }

    const [draft] = await db
        .select()
        .from(drafts)
        .where(eq(drafts.id, draftId))
        .limit(1);

    if (
        !draft ||
        draft.status !== "Approved" ||
        !draft.reviewedBy ||
        !draft.decisionAt
    ) {
        throw new Error("An owner-approved draft is required.");
    }

    if ((draft.budgetImpact ?? 0) > 0) {
        throw new Error("Paid campaigns are not supported.");
    }

    const lines = draft.content.split(/\r?\n/);

    // Remove legacy image metadata from the caption.
    // Never rewrite the approved marketing content.

    if (lines[0]?.trim().startsWith("IMAGE_URL: ")) {
        lines.shift();
    }

    const caption = lines.join("\n").trim();

    if (!caption || caption.length > 2200) {
        throw new Error("Invalid approved Instagram caption.");
    }

    const [attachment] = await db
        .select({
            imageId: draftImages.imageId
        })
        .from(draftImages)
        .where(eq(draftImages.draftId, draftId))
        .limit(1);

    if (
        !attachment ||
        typeof attachment.imageId !== "string" ||
        !UUID_PATTERN.test(attachment.imageId)
    ) {
        throw new Error(
            "Approved draft has no valid attached image."
        );
    }

    const root = await realpath(
        path.join(
            process.cwd(),
            ".local-media",
            "images"
        )
    );

    let image: Buffer | undefined;

    for (const extension of ["jpg", "png", "webp"]) {

        const candidate = path.join(
            root,
            attachment.imageId + "." + extension
        );

        const stats = await lstat(candidate).catch(error => {
            if (error?.code === "ENOENT") return null;
            throw error;
        });

        if (!stats) continue;

        if (
            !stats.isFile() ||
            stats.isSymbolicLink() ||
            stats.size <= 0 ||
            stats.size > 20000000
        ) {
            throw new Error("Invalid attached media file.");
        }

        const resolved = await realpath(candidate);

        if (path.dirname(resolved) !== root) {
            throw new Error("Invalid media storage location.");
        }

        if (image) {
            throw new Error("Ambiguous attached image.");
        }

        image = await readFile(resolved);
    }

    if (!image) {
        throw new Error("Approved image file not found.");
    }

    const metadata = await sharp(image, {
        limitInputPixels: 25000000
    }).metadata();

    if (
        !metadata.width ||
        !metadata.height ||
        !["jpeg", "png", "webp"].includes(metadata.format ?? "") ||
        (metadata.pages ?? 1) !== 1
    ) {
        throw new Error("Invalid approved image format.");
    }

    const uploaded = await uploadPublishingImage(
        image,
        draftId
    );

    if (
        uploaded.format !== "jpg" &&
        uploaded.format !== "jpeg"
    ) {
        throw new Error("Unexpected uploaded image format.");
    }

    const response = await fetch(uploaded.secureUrl, {
        method: "GET",
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(20000)
    });

    if (
        !response.ok ||
        !response.headers
            .get("content-type")
            ?.toLowerCase()
            .startsWith("image/jpeg")
    ) {
        await response.body?.cancel();
        throw new Error("Public image delivery verification failed.");
    }

    // Read only the JPEG header for delivery verification.

    const reader = response.body?.getReader();

    if (!reader) {
        throw new Error("Empty public image response.");
    }

    const header: number[] = [];

    try {
        while (header.length < 3) {
            const chunk = await reader.read();

            if (chunk.done) break;

            for (const byte of chunk.value) {
                header.push(byte);
                if (header.length === 3) break;
            }
        }
    } finally {
        await reader.cancel().catch(() => {});
    }

    if (
        header[0] !== 255 ||
        header[1] !== 216 ||
        header[2] !== 255
    ) {
        throw new Error("Invalid public JPEG response.");
    }

    console.log("[INSTAGRAM MEDIA] Approved draft:", draftId);
    console.log("[INSTAGRAM MEDIA] Cloudinary upload verified.");
    console.log("[INSTAGRAM MEDIA] Public JPEG delivery verified.");
    console.log("[INSTAGRAM MEDIA] Approved caption retained.");

    return {
        imageUrl: uploaded.secureUrl,
        caption
    };
}