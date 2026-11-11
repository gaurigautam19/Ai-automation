
import { NextRequest, NextResponse } from "next/server";
import {
  AGENT_DEPARTMENTS,
  AgentWorkflowError,
  runThreeAgents,
} from "@/lib/run-three-agents";
import { getWorkflowStatus } from "@/lib/workflow-status";

export const runtime = "nodejs";

const departments = [...AGENT_DEPARTMENTS];

export async function GET() {
  return NextResponse.json({
    name: "Multi-Agent Coordinator",
    status: "ready-for-manual-testing",
    departments,
    executionOrder: departments.map((department, index) => ({
      step: index + 1,
      department,
    })),
    requiresOwnerApproval: true,
    automaticPublishing: false,
    automaticExecution: false,
    databaseWrites: false,
  });
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Local development only" },
      { status: 403 }
    );
  }

  if (req.headers.get("host") !== "127.0.0.1:3002") {
    return NextResponse.json(
      { error: "Use the local 127.0.0.1 address" },
      { status: 403 }
    );
  }

  if (process.env.PUBLISHING_ENABLED !== "false") {
    return NextResponse.json(
      { error: "Publishing must be explicitly disabled" },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400 }
    );
  }

  if (body.confirm !== "RUN_LOCAL_MULTI_AGENT_TEST") {
    return NextResponse.json(
      { error: "Explicit test confirmation required" },
      { status: 403 }
    );
  }

  if (
    typeof body.detail !== "string" ||
    !body.detail.trim() ||
    body.detail.length > 1200
  ) {
    return NextResponse.json(
      { error: "Provide a scenario of 1 to 1200 characters" },
      { status: 400 }
    );
  }

  try {
    const results = await runThreeAgents(body.detail);

    return NextResponse.json({
      success: true,
      completedDepartments: results.length,
      results,
      workflowStatus: getWorkflowStatus(
        departments,
        results
      ),
      databaseWrites: false,
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });
  } catch (error) {
    const workflowError =
      error instanceof AgentWorkflowError ? error : null;

    const results = workflowError?.results ?? [];
    const failedDepartment =
      workflowError?.failedDepartment ?? "Not started";

    return NextResponse.json(
      {
        success: false,
        completedDepartments: results.length,
        results,
        failedDepartment,
        workflowStatus: getWorkflowStatus(
          departments,
          results,
          failedDepartment
        ),
        error: workflowError?.message ??
          "Multi-agent execution failed",
        databaseWrites: false,
        automaticPublishing: false,
      },
      { status: 502 }
    );
  }
}
