import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { db } from "@/db";
import { drafts, draftVideos } from "@/db/schema";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    if (!(await verifyOwnerSession())) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    const { id } = await context.params;
    const draftId = Number(id);

    if (
        !/^[1-9]\d*$/.test(id) ||
        !Number.isSafeInteger(draftId)
    ) {
        return NextResponse.json(
            { error: "Invalid draft ID" },
            { status: 400 }
        );
    }

    try {
        const [draft] = await db
            .select({ id: drafts.id })
            .from(drafts)
            .where(eq(drafts.id, draftId))
            .limit(1);

        if (!draft) {
            return NextResponse.json(
                { error: "Draft not found" },
                { status: 404 }
            );
        }

        const [attachment] = await db
            .select()
            .from(draftVideos)
            .where(eq(draftVideos.draftId, draftId))
            .limit(1);

        return NextResponse.json(
            {
                videoId: attachment?.videoId ?? null,
                videoUrl: attachment
                    ? `/api/media/videos/${attachment.videoId}`
                    : null
            },
            {
                headers: {
                    "Cache-Control": "private, no-store"
                }
            }
        );

    } catch {
        return NextResponse.json(
            { error: "Unable to retrieve draft video" },
            { status: 500 }
        );
    }
}
