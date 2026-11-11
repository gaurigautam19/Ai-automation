import { db } from "@/db";
import { logs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
export async function GET() {
  const rows = await db.select().from(logs).orderBy(desc(logs.createdAt)).limit(100);
  return NextResponse.json(rows);
}
