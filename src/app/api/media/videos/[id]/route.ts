import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {

    if (!(await verifyOwnerSession())) {
        return new NextResponse("Unauthorized", {
            status: 401
        });
    }

    const { id } = await context.params;

    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) {
        return new NextResponse("Invalid video ID", {
            status: 400
        });
    }

    const file = path.join(
        process.cwd(),
        ".local-media",
        "videos",
        id + ".mp4"
    );

    try {

        const video = await readFile(file);

        return new NextResponse(new Uint8Array(video), {
            headers: {
                "Content-Type": "video/mp4",
                "Content-Length": String(video.length),
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff"
            }
        });

    } catch {

        return new NextResponse("Video not found", {
            status: 404
        });

    }
}
