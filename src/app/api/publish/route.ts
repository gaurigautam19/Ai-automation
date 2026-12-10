
import { verifyOwnerSession } from "@/lib/owner-session";
import { db } from '@/db';
import { drafts, logs, publications } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { NextRequest,NextResponse } from 'next/server';
import { publishApproved, destinations, type Destination } from '@/lib/publish';

// Each publication requires a separate explicit owner command. Approval alone NEVER publishes.
export async function POST(req:NextRequest) {

  // PUBLISHING_SAFETY_V2

  // Require an authenticated owner for every request.

  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      {
        error: "Unauthorized. Owner login required."
      },
      { status: 401 }
    );
  }

  // Preserve strict production-mode publishing safety.

  if (
    process.env.NODE_ENV !== "production" ||
    process.env.PUBLISHING_ENABLED !== "true" ||
    process.env.OWNER_AUTH_ENABLED !== "true"
  ) {
    return NextResponse.json(
      {
        error: "Publishing is disabled"
      },
      { status: 403 }
    );
  }

  const origin = req.headers.get("origin");

if (!origin || origin !== req.nextUrl.origin) {
  return NextResponse.json(
    { error: "Invalid request origin" },
    { status: 403 }
  );
}
  let input:Record<string,unknown>; try{input=await req.json();}catch{return NextResponse.json({error:'Invalid JSON'},{status:400});}
  if(input.confirm!=='PUBLISH') return NextResponse.json({error:'Type PUBLISH to authorize an external action'},{status:400});
  const id=Number(input.draftId); const destination=input.destination;
  if(!Number.isSafeInteger(id)||id<=0||!destinations.includes(destination as Destination)) return NextResponse.json({error:'Invalid draft or destination'},{status:400});
  const [draft]=await db.select().from(drafts).where(eq(drafts.id,id));
  if(!draft) return NextResponse.json({error:'Draft not found'},{status:404});
  if(draft.status!=='Approved'||!draft.reviewedBy||!draft.decisionAt) return NextResponse.json({error:'Owner approval required before publishing'},{status:409});
 if ((draft.budgetImpact ?? 0) > 0) {
  return NextResponse.json(
    { error: "Paid campaigns are not supported by this publisher" },
    { status: 409 }
  );
}
  if(process.env.PUBLISHING_ENABLED!=='true') return NextResponse.json({error:'Publishing is disabled. Configure credentials and explicitly set PUBLISHING_ENABLED=true'},{status:403});
  // Unique draftId guarantees at most one attempt, even if two browser requests race.
  const [claim]=await db.insert(publications).values({draftId:id,destination:destination as string,status:'Sending'}).onConflictDoNothing().returning();
  if(!claim) return NextResponse.json({error:'This draft already has a publication attempt. Check its status before doing anything else; automatic retries are disabled.'},{status:409});
  try{
    const externalId=await publishApproved(draft,destination as Destination);
    await db.update(publications).set({status:'Published',externalId,finishedAt:new Date()}).where(eq(publications.id,claim.id));
    await db.insert(logs).values({type:'publish',message:`Draft ${draft.slug} published to ${destination}: ${externalId}`});
    return NextResponse.json({ok:true,destination,externalId});
  }catch(error){
 const reason = "Publication attempt failed. Check server logs.";
    await db.update(publications).set({status:'Failed',error:reason.slice(0,500),finishedAt:new Date()}).where(eq(publications.id,claim.id));
    await db.insert(logs).values({type:'publish_error',message:`Draft ${draft.slug} ${destination} send outcome requires manual review: ${reason.slice(0,250)}`});
    return NextResponse.json({error:'Publish attempt failed or outcome uncertain. Check the destination before trying another post.',detail:reason.slice(0,300)},{status:502});
  }
}

export async function GET() {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized. Owner login required." },
      { status: 401 }
    );
  }

  const rows = await db.select().from(publications);

  return NextResponse.json(rows);
}

