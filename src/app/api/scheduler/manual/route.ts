import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { executeScheduledRun } from "@/lib/scheduler/execute-run";

export const runtime = "nodejs";

const activeRuns = new Map<string, number>();
let isSchedulerBusy = false;

function validToken(provided: string): boolean {
  const expected = process.env.SCHEDULER_MANUAL_TOKEN;

  if (
    !expected ||
    expected.length !== 64 ||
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
  if (
    process.env.NODE_ENV !== "development" ||
    req.headers.get("host") !== "127.0.0.1:3002" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    return NextResponse.json(
      { error: "Local development only; publishing must be disabled" },
      { status: 403 }
    );
  }

  const origin = req.headers.get("origin");

  if (origin && origin !== "http://127.0.0.1:3002") {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  const token = req.headers.get("x-scheduler-token") ?? "";

  if (!validToken(token)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  if (process.env.SCHEDULER_EXECUTION_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Scheduler execution is disabled" },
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

  if (payload.confirm !== "RUN_AUTHORIZED_LOCAL_SCHEDULER") {
    return NextResponse.json(
      { error: "Explicit confirmation required" },
      { status: 403 }
    );
  }

  if (
    typeof payload.runKey !== "string" ||
    !/^[a-zA-Z0-9_-]{8,120}$/.test(payload.runKey) ||
    typeof payload.scenario !== "string" ||
    !payload.scenario.trim() ||
    payload.scenario.length > 1200
  ) {
    return NextResponse.json(
      { error: "Invalid run key or scenario" },
      { status: 400 }
    );
  }

  const runKey = payload.runKey;

  const now = Date.now();
  for (const [key, timestamp] of activeRuns.entries()) {
    if (now - timestamp > 120000) {
      activeRuns.delete(key);
    }
  }

  if (isSchedulerBusy || activeRuns.has(runKey)) {
    return NextResponse.json(
      { error: "Duplicate execution detected: Scheduler is already running.", runKey },
      { status: 409 }
    );
  }

  isSchedulerBusy = true;
  activeRuns.set(runKey, now);

  try {
    const TIMEOUT_MS = 60000;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Scheduler execution timed out after 60s")), TIMEOUT_MS)
    );

    const executionPromise = executeScheduledRun(
      runKey,
      "manual-content-workflow",
      new Date(),
      payload.scenario
    );

    const result = await Promise.race([executionPromise, timeoutPromise]);

    isSchedulerBusy = false;
    activeRuns.delete(runKey);

    return NextResponse.json({
      ...(result as object),
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });

  } catch (error: any) {
    isSchedulerBusy = false;
    activeRuns.delete(runKey);

    console.error(`[SCHEDULER FAILURE RECOVERY] RunKey '${runKey}' failed:`, error?.message || error);

    return NextResponse.json(
      {
        error: "Scheduler execution failed",
        details: error?.message || "Internal error occurred",
        runKey,
      },
      { status: 500 }
    );
  }
}
