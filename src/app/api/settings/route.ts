import { db } from "@/db";
import { settings } from "@/db/schema";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const rows = await db.select().from(settings);
  const obj: Record<string, string> = {};
  rows.forEach(r => obj[r.key] = r.value);
  return NextResponse.json(obj);
}
export async function PUT(req: NextRequest) {
  const body = await req.json();
  for (const [key, value] of Object.entries(body)) {
    await db.insert(settings).values({ key, value: String(value) }).onConflictDoUpdate({ target: settings.key, set: { value: String(value), updatedAt: new Date() } });
  }
  const rows = await db.select().from(settings);
  const obj: Record<string, string> = {};
  rows.forEach(r => obj[r.key] = r.value);
  return NextResponse.json(obj);
}
