import { NextRequest, NextResponse } from 'next/server';
import { workflowPlan } from '@/lib/workflow';
// A pure read-only endpoint. Does not access the database or AI provider.
export async function GET(req:NextRequest) {
  const event=(req.nextUrl.searchParams.get('event') || 'Content opportunity').slice(0,300);
  const department=req.nextUrl.searchParams.get('department') || undefined;
  return NextResponse.json(workflowPlan(event,department));
}
