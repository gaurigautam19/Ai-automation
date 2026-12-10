import { verifyOwnerSession } from "@/lib/owner-session";
import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
    pinterestRead
} from "@/lib/media/pinterest-client";

import {
    listPinterestBoardPins,
    searchPinterestBoardPins
} from "@/lib/media/pinterest-research";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {

    if (!(await verifyOwnerSession())) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    const host = request.headers.get("host") || "";
    const origin = request.headers.get("origin");

    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) {
        return NextResponse.json(
            { error: "Local access only" },
            { status: 403 }
        );
    }

    if (
        (origin && origin !== `http://${host}`) ||
        request.headers.get("sec-fetch-site") === "cross-site"
    ) {
        return NextResponse.json(
            { error: "Invalid request origin" },
            { status: 403 }
        );
    }


    if (
        process.env.NODE_ENV !== "development" ||
        process.env.PUBLISHING_ENABLED !== "false" ||
        process.env.PINTEREST_ENABLED !== "true"
    ) {
        return NextResponse.json(
            { error: "Pinterest research disabled" },
            { status: 403 }
        );
    }

    try {

        const url = new URL(request.url);

        const boardId =
            url.searchParams.get("boardId");

        const query =
            url.searchParams.get("query")?.trim() || "";

        if (query.length > 200) {
            return NextResponse.json(
                { error: "Search query too long" },
                { status: 400 }
            );
        }

        const result = await pinterestRead("boards");

        const boards = (result.items || []).map(
            (board: {
                id: string;
                name: string;
                pin_count?: number;
            }) => ({
                id: board.id,
                name: board.name,
                pinCount: board.pin_count
            })
        );

        if (!boardId) {
            return NextResponse.json({
                success: true,
                boards
            }, {
                headers: { "Cache-Control": "no-store" }
            });
        }

        if (!boards.some(
            (board: { id: string }) => board.id === boardId
        )) {
            return NextResponse.json(
                { error: "Board not available" },
                { status: 403 }
            );
        }

        const pins = await listPinterestBoardPins(boardId);

        const matches = query
            ? searchPinterestBoardPins(pins, query)
            : pins.slice(0, 25).map(pin => ({
                id: pin.id,
                title: pin.title,
                url: `https://www.pinterest.com/pin/${pin.id}/`
            }));

        return NextResponse.json({
            success: true,
            boards,
            totalPins: pins.length,
            matches
        }, {
            headers: { "Cache-Control": "no-store" }
        });

    } catch (error) {

        console.error(
            "[PINTEREST RESEARCH]",
            error instanceof Error
                ? error.message
                : "Unknown error"
        );

        return NextResponse.json(
            { error: "Pinterest research failed" },
            { status: 502 }
        );
    }
}
