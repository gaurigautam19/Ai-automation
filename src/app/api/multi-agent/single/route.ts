
import { NextRequest, NextResponse } from 'next/server';
import { generateDraft } from '@/lib/ai';

export const runtime = 'nodejs';

const allowedDepartments = [
  'Market Radar',
  'Content Engine',
  'Creative Studio',
];

export async function POST(req: NextRequest) {
  // Local development only
  if (process.env.NODE_ENV !== 'development') {
    return NextResponse.json(
      { error: 'Local development only' },
      { status: 403 }
    );
  }

  if (req.headers.get('host') !== '127.0.0.1:3002') {
    return NextResponse.json(
      { error: 'Use the local 127.0.0.1 address' },
      { status: 403 }
    );
  }

  if (process.env.PUBLISHING_ENABLED !== 'false') {
    return NextResponse.json(
      { error: 'Publishing must be disabled' },
      { status: 403 }
    );
  }

  // Validate request
  let body: Record<string, unknown>;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request' },
      { status: 400 }
    );
  }

  if (body.confirm !== 'RUN_LOCAL_SINGLE_AGENT_TEST') {
    return NextResponse.json(
      { error: 'Explicit test confirmation required' },
      { status: 403 }
    );
  }

  const department = body.department;

  if (
    typeof department !== 'string' ||
    !allowedDepartments.includes(department)
  ) {
    return NextResponse.json(
      { error: 'Invalid department' },
      { status: 400 }
    );
  }

  if (
    typeof body.detail !== 'string' ||
    !body.detail.trim() ||
    body.detail.length > 1200
  ) {
    return NextResponse.json(
      { error: 'Provide a scenario of 1 to 1200 characters' },
      { status: 400 }
    );
  }

  try {
    const generated = await generateDraft({
      event: 'Owner-requested single-agent simulation',
      department,
      detail: body.detail,
      channel: 'Instagram',
      voice: 'Clear, helpful, accurate, professional',
      positioning: 'Skincare education',
    });

    return NextResponse.json({
      success: true,
      department,
      result: generated,
      databaseWrites: false,
      automaticPublishing: false,
      requiresOwnerApproval: true,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        department,
        error: error instanceof Error
          ? error.message
          : 'Single-agent execution failed',
        databaseWrites: false,
        automaticPublishing: false,
      },
      { status: 502 }
    );
  }
}
