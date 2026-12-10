import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { drafts, logs } from "@/db/schema";
import { randomUUID } from "node:crypto";
import { verifyOwnerSession } from "@/lib/owner-session";

export const runtime = "nodejs";

const allowedDepartments = [
  "Market Radar",
  "Content Engine",
  "Creative Studio",
];

export async function POST(req: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    return NextResponse.json(
      { error: "Local development only; publishing must be disabled" },
      { status: 403 }
    );
  }

  const host = req.headers.get("host") || "";
  const origin = req.headers.get("origin");

  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) {
    return NextResponse.json(
      { error: "Invalid local host" },
      { status: 403 }
    );
  }

  if (origin !== `http://${host}`) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;

  if (payload.confirm !== "SAVE_SELECTED_PENDING_DRAFTS") {
    return NextResponse.json(
      { error: "Manual confirmation required" },
      { status: 403 }
    );
  }

  if (
    !Array.isArray(payload.results) ||
    payload.results.length < 1 ||
    payload.results.length > 3
  ) {
    return NextResponse.json(
      { error: "Select between 1 and 3 results" },
      { status: 400 }
    );
  }

  const selected: Array<{
    department: string;
    title: string;
    content: string;
    hook: string;
    riskNotes: string;
  }> = [];

  for (const item of payload.results) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return NextResponse.json(
        { error: "Invalid draft result" },
        { status: 400 }
      );
    }

    const result = item as Record<string, unknown>;

    if (
      typeof result.department !== "string" ||
      !allowedDepartments.includes(result.department) ||
      typeof result.title !== "string" ||
      !result.title.trim() ||
      result.title.length > 300 ||
      typeof result.content !== "string" ||
      !result.content.trim() ||
      result.content.length > 20000 ||
      (result.hook !== undefined &&
        (typeof result.hook !== "string" ||
          result.hook.length > 2000)) ||
      (result.riskNotes !== undefined &&
        (typeof result.riskNotes !== "string" ||
          result.riskNotes.length > 5000))
    ) {
      return NextResponse.json(
        { error: "Invalid result fields" },
        { status: 400 }
      );
    }

    selected.push({
      department: result.department,
      title: result.title,
      content: result.content,
      hook: typeof result.hook === "string" ? result.hook : "",
      riskNotes:
        typeof result.riskNotes === "string"
          ? result.riskNotes
          : "",
    });
  }

  try {
    const saved = await db.transaction(async (tx) => {
      const created = [];

      for (const result of selected) {
        const content = result.riskNotes
          ? `${result.content}\n\nUNVERIFIED REVIEW NOTES:\n${result.riskNotes}`
          : result.content;

        const [row] = await tx.insert(drafts).values({
          slug: `multi-agent-${randomUUID()}.md`,
          title: result.title,
          department: result.department,
          channel: "Instagram",
          content,
          hook: result.hook,
          status: "Pending",
        }).returning();

        await tx.insert(logs).values({
          type: "draft_created",
          message: `Multi-agent draft ${row.id} saved as Pending`,
        });

        created.push({
          id: row.id,
          title: row.title,
          department: row.department,
          status: row.status,
        });
      }

      return created;
    });

    return NextResponse.json({
      success: true,
      savedCount: saved.length,
      drafts: saved,
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to save selected drafts" },
      { status: 500 }
    );
  }
}

