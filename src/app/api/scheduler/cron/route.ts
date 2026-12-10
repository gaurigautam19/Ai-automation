
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { executeScheduledRun } from "@/lib/scheduler/execute-run";

export const runtime = "nodejs";

let isCronRunning = false;

function validToken(provided: string): boolean {
  const expected = process.env.SCHEDULER_MANUAL_TOKEN;

  if (
    !expected ||
    !/^[a-f0-9]{64}$/i.test(expected) ||
    !/^[a-f0-9]{64}$/i.test(provided)
  ) {
    return false;
  }

  const a = Buffer.from(provided, "hex");
  const b = Buffer.from(expected, "hex");

  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  // Local testing only. Do not enable publishing.
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    return NextResponse.json(
      {
        error:
          "Local development only; publishing must be disabled",
      },
      { status: 403 }
    );
  }

  // Require a valid scheduler token.
  const authorization = req.headers.get("authorization") ?? "";
  const authHeader = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  const customHeader = req.headers.get("x-scheduler-token") ?? "";
  const token = authHeader || customHeader;

  if (!validToken(token)) {
    return NextResponse.json(
      { error: "Unauthorized cron trigger" },
      { status: 401 }
    );
  }

  if (process.env.SCHEDULER_EXECUTION_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Scheduler execution is disabled" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const frequency = searchParams.get("frequency") || "daily";

  if (frequency !== "daily" && frequency !== "weekly") {
    return NextResponse.json(
      { error: "Invalid frequency. Use daily or weekly." },
      { status: 400 }
    );
  }

  if (isCronRunning) {
    return NextResponse.json(
      { error: "Cron execution already in progress" },
      { status: 409 }
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const runKey = `cron-${frequency}-${today}`;
  const scenario =
    `Automated ${frequency.toUpperCase()} scheduled ` +
    `content generation run for ${today}`;

  isCronRunning = true;

  try {
    // Wait for the actual scheduler execution.
    // No Promise.race timeout that releases locks early.
    const result = await executeScheduledRun(
      runKey,
      `${frequency}-cron-workflow`,
      new Date(),
      scenario
    );

    return NextResponse.json({
      ...(result as object),
      trigger: frequency,
      runKey,
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown error";

    console.error("[CRON EXECUTION FAILURE]", message);

    return NextResponse.json(
      {
        error: "Cron execution failed",
        runKey,
      },
      { status: 500 }
    );
  } finally {
    // Always release the in-memory lock after execution finishes.
    isCronRunning = false;
  }
}

export async function GET() {
  return NextResponse.json({
    status: "configured",
    supportedFrequencies: ["daily", "weekly"],
    executionEnabled:
      process.env.SCHEDULER_EXECUTION_ENABLED === "true",
    automaticPublishing: false,
  });
}
