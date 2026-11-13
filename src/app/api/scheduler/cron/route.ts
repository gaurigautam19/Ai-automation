import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { executeScheduledRun } from "@/lib/scheduler/execute-run";

export const runtime = "nodejs";

let isCronRunning = false;

function validToken(provided: string): boolean {
  const expected = process.env.SCHEDULER_MANUAL_TOKEN;

  if (!expected || expected.length !== 64 || !/^[a-f0-9]{64}$/i.test(expected) || !/^[a-f0-9]{64}$/i.test(provided)) {
    return false;
  }

  const a = Buffer.from(provided, "hex");
  const b = Buffer.from(expected, "hex");

  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization")?.replace("Bearer ", "") ?? "";
  const customHeader = req.headers.get("x-scheduler-token") ?? "";
  const token = authHeader || customHeader;

  if (!validToken(token)) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  if (process.env.SCHEDULER_EXECUTION_ENABLED !== "true") {
    return NextResponse.json({ error: "Scheduler execution is disabled in environment" }, { status: 403 });
  }

  if (isCronRunning) {
    return NextResponse.json(
      { error: "Cron execution already in progress" },
      { status: 409 }
    );
  }

  const { searchParams } = new URL(req.url);
  const frequency = searchParams.get("frequency") || "daily";
  
  const today = new Date().toISOString().split("T")[0];
  const runKey = `cron-${frequency}-${today}`;
  const scenario = `Automated ${frequency.toUpperCase()} scheduled content generation run for ${today}`;

  isCronRunning = true;

  try {
    const TIMEOUT_MS = 60000;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Cron execution timed out after 60s`)), TIMEOUT_MS)
    );

    const executionPromise = executeScheduledRun(
      runKey,
      `${frequency}-cron-workflow`,
      new Date(),
      scenario
    );

    const result = await Promise.race([executionPromise, timeoutPromise]);

    isCronRunning = false;

    return NextResponse.json({
      success: true,
      trigger: frequency,
      runKey,
      ...(result as object),
      automaticPublishing: false,
      requiresOwnerApproval: true,
    }, { status: 200 });

  } catch (error: any) {
    isCronRunning = false;

    console.error(`[CRON EXECUTION FAILURE] '${runKey}':`, error?.message || error);

    return NextResponse.json({
      error: `Automated ${frequency} cron execution failed`,
      details: error?.message || "Internal error occurred",
      runKey
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    status: "active",
    supportedFrequencies: ["daily", "weekly"],
    executionEnabled: process.env.SCHEDULER_EXECUTION_ENABLED === "true"
  });
}
