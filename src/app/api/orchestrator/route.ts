
import { db } from "@/db";
import { drafts, logs, signals, settings } from "@/db/schema";
import { NextRequest, NextResponse } from "next/server";
import { generateDraft } from "@/lib/ai";
import { workflowPlan } from "@/lib/workflow";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Allow local development only.
  const host = req.headers.get("host") || "";

  const allowedHost =
    /^(127\.0\.0\.1|localhost):(?:3000|3001|3002|3003)$/.test(host);

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false" ||
    !allowedHost
  ) {
    return NextResponse.json(
      { error: "Local development only; publishing must be disabled" },
      { status: 403 }
    );
  }

  // Require the browser Origin to match the local host.
  const origin = req.headers.get("origin");

  if (origin !== `http://${host}`) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;

  try {
    const parsed: unknown = await req.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid input" },
      { status: 400 }
    );
  }

  const event = String(body.event || "Content opportunity").slice(0, 300);
  const requestedDepartment = String(body.department || "");
  const plan = workflowPlan(event, requestedDepartment);
  const department = plan.department;
  const detail = String(body.detail || "").slice(0, 3000);
  const channel = String(body.channel || "Instagram").slice(0, 60);

  if (!detail.trim()) {
    return NextResponse.json(
      { error: "Provide a signal or topic" },
      { status: 400 }
    );
  }

  const settingRows = await db.select().from(settings);
  const values = Object.fromEntries(
    settingRows.map((s) => [s.key, s.value])
  );

  let generated;

  try {
    generated = await generateDraft({
      event,
      department,
      detail,
      channel,
      voice: values.brand_voice || "Clear, concise, truthful",
      positioning: values.positioning || "Brand",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI generation failed",
      },
      { status: 502 }
    );
  }

  const [signal] = await db
    .insert(signals)
    .values({
      source: "Owner-provided signal (not independently verified)",
      title: event,
      description: detail,
      score: 50,
      status: "Drafted",
    })
    .returning();

  const slug =
    `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.md`;

  const [draft] = await db
    .insert(drafts)
    .values({
      slug,
      title: generated.title,
      department,
      channel,
      content: generated.content,
      hook: generated.hook,
      status: "Pending",
      voiceScore: null,
      budgetImpact: 0,
    })
    .returning();

  await db.insert(logs).values({
    type: "ai_agent",
    message:
      `${department} generated ${draft.slug} with ${generated.model}; ` +
      `risk notes: ${generated.riskNotes}. ` +
      "Human fact-check and approval required. " +
      "No scheduling or publishing performed.",
  });

  return NextResponse.json({
    signal,
    draft,
    model: generated.model,
    riskNotes: generated.riskNotes,
    pipeline: plan.stages.map((s) => s.name),
    plan,
    live: true,
    requiresOwnerReview: true,
    automaticallyPublished: false,
  });
}
