import { db } from "@/db";
import { drafts, logs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const rows = await db.select().from(drafts).orderBy(desc(drafts.createdAt));
  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const slug = body.slug || `post-${Date.now().toString().slice(-4)}.md`;
  const [row] = await db.insert(drafts).values({
    slug,
    title: body.title || "Untitled Draft",
    department: body.department || "Content Engine",
    channel: body.channel || "Instagram",
    content: body.content || "",
    hook: body.hook || "",
    voiceScore: body.voiceScore ?? 85,
    budgetImpact: body.budgetImpact ?? 0,
    status: "Pending",
  }).returning();
  await db.insert(logs).values({ type: "draft_created", message: `Draft ${slug} created by ${row.department}` });
  return NextResponse.json(row, { status: 201 });
}
