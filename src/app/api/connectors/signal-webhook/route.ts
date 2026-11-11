import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db } from '@/db';
import { signals } from '@/db/schema';
export const runtime='nodejs';
/** Optional explicit event intake from a trusted user-controlled integration. NO publishing and NO AI call. */
export async function POST(req:NextRequest) {
  const secret=process.env.SIGNAL_WEBHOOK_SECRET;
  if(!secret || secret.length<24) return NextResponse.json({error:'Signal webhook not configured'},{status:503});
  const body=await req.text();
  if(body.length>12000) return NextResponse.json({error:'Payload too large'},{status:413});
  const signature=req.headers.get('x-signal-signature')||'';
  const expected='sha256='+createHmac('sha256',secret).update(body).digest('hex');
  if(signature.length!==expected.length || !timingSafeEqual(Buffer.from(signature),Buffer.from(expected)))
    return NextResponse.json({error:'Invalid signature'},{status:401});
  let input:unknown;
  try {input=JSON.parse(body);} catch {return NextResponse.json({error:'Invalid JSON'},{status:400});}
  if(!input || typeof input!=='object' || Array.isArray(input)) return NextResponse.json({error:'Invalid event'},{status:400});
  const payload=input as Record<string,unknown>;
  const source=typeof payload.source==='string'?payload.source.trim().slice(0,100):'';
  const title=typeof payload.title==='string'?payload.title.trim().slice(0,250):'';
  const description=typeof payload.description==='string'?payload.description.trim().slice(0,3000):'';
  if(!source||!title||!description) return NextResponse.json({error:'source, title, description required'},{status:400});
  const [signal]=await db.insert(signals).values({source:`Webhook: ${source}`,title,description,status:'New',score:null}).returning();
  return NextResponse.json({ok:true,id:signal.id,agentTriggered:false,published:false},{status:201});
}
