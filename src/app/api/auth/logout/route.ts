
import { NextRequest, NextResponse } from "next/server";
import { deleteOwnerSession } from "@/lib/owner-session";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");

  if (!origin || origin !== req.nextUrl.origin) {
    return NextResponse.json(
      { error: "Invalid request origin" },
      { status: 403 }
    );
  }

  await deleteOwnerSession();

  return NextResponse.json({
    success: true,
    message: "Logged out successfully",
  });
}
