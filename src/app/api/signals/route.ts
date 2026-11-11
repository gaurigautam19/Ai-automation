import { db } from "@/db";
import { signals } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const rows = await db.select().from(signals).orderBy(desc(signals.createdAt));
  return NextResponse.json(rows);
}
export async function POST(req: NextRequest) {
  const body = await req.json();
  const [row] = await db.insert(signals).values({
    source: body.source || "Manual",
    title: body.title || "New signal",
    description: body.description || "",
    score: body.score ?? 50,
    status: "New",
  }).returning();
  return NextResponse.json(row, { status: 201 });
}
