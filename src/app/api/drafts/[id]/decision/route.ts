import { db } from "@/db";
import { drafts, logs } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const decision = body.decision; // Approved | Rejected
  const confirm = body.confirm;
  const reviewedBy = body.reviewedBy || "Owner";

  if (confirm !== "CONFIRM") {
    return NextResponse.json({ error: "Confirmation required: type CONFIRM" }, { status: 400 });
  }
  if (!["Approved", "Rejected"].includes(decision)) {
    return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  }

  const [existing] = await db.select().from(drafts).where(eq(drafts.id, Number(id)));
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.status !== "Pending") {
    return NextResponse.json({ error: "Already decided — cannot change Approved/Rejected records" }, { status: 409 });
  }

  const [updated] = await db.update(drafts).set({
    status: decision,
    reviewedBy,
    decisionAt: new Date(),
  }).where(and(eq(drafts.id, Number(id)),eq(drafts.status,"Pending"))).returning();
  if (!updated) return NextResponse.json({ error: "Already decided" }, { status: 409 });

  await db.insert(logs).values({
    type: "decision",
    message: `${existing.slug} → ${decision} by ${reviewedBy} (CONFIRM verified)`,
  });

  return NextResponse.json(updated);
}
