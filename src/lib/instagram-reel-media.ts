import "server-only";

import { db } from "@/db";
import { drafts, draftVideos } from "@/db/schema";
import { eq } from "drizzle-orm";
import { lstat, realpath, readFile } from "node:fs/promises";
import path from "node:path";
import { uploadPublishingVideo } from "./cloudinary-media";

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function prepareInstagramReelMedia(
    draftId: number
): Promise<{
    videoUrl: string;
    caption: string;
}> {

    if (
        process.env.NODE_ENV !== "production" ||
        process.env.PUBLISHING_ENABLED !== "true" ||
        process.env.OWNER_AUTH_ENABLED !== "true"
    ) {
        throw new Error("Instagram Reel preparation is disabled.");
    }

    if (!Number.isSafeInteger(draftId) || draftId <= 0) {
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
        draft.reviewedBy !== "Owner" ||
        !draft.decisionAt ||
        draft.channel !== "Instagram"
    ) {
        throw new Error("Owner-approved Instagram draft required.");
    }

    if ((draft.budgetImpact ?? 0) !== 0) {
        throw new Error("Paid Reel publishing is not supported.");
    }

    const caption = draft.content.trim();

    if (!caption || caption.length > 2200) {
        throw new Error("Invalid approved Reel caption.");
    }

    const [attachment] = await db
        .select()
        .from(draftVideos)
        .where(eq(draftVideos.draftId, draftId))
        .limit(1);

    if (
        !attachment ||
        !UUID_PATTERN.test(attachment.videoId)
    ) {
        throw new Error("Approved Reel attachment missing.");
    }

    const root = await realpath(
        path.join(
            process.cwd(),
            ".local-media",
            "videos"
        )
    );

    const candidate = path.join(
        root,
        attachment.videoId + ".mp4"
    );

    const stats = await lstat(candidate);

    if (
        !stats.isFile() ||
        stats.isSymbolicLink() ||
        stats.size <= 12 ||
        stats.size > 50000000
    ) {
        throw new Error("Invalid Reel video file.");
    }

    const resolved = await realpath(candidate);

    if (path.dirname(resolved) !== root) {
        throw new Error("Invalid Reel storage location.");
    }

    const video = await readFile(resolved);

    if (video.toString("ascii", 4, 8) !== "ftyp") {
        throw new Error("Invalid MP4 video header.");
    }

    const uploaded = await uploadPublishingVideo(
        video,
        draftId
    );

    const response = await fetch(uploaded.secureUrl, {
        method: "GET",
        headers: {
            Range: "bytes=0-15"
        },
        redirect: "error",
        signal: AbortSignal.timeout(20000)
    });

    const validDelivery =
        response.ok &&
        response.headers
            .get("content-type")
            ?.toLowerCase()
            .startsWith("video/mp4");

    await response.body?.cancel();

    if (!validDelivery) {
        throw new Error("Public MP4 delivery verification failed.");
    }

    console.log("[INSTAGRAM REEL MEDIA] Approved draft:", draftId);
    console.log("[INSTAGRAM REEL MEDIA] Cloudinary upload verified.");
    console.log("[INSTAGRAM REEL MEDIA] Approved caption retained.");

    return {
        videoUrl: uploaded.secureUrl,
        caption
    };
}