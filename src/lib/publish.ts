import { prepareInstagramDraftMedia } from "./instagram-draft-media";
import { prepareInstagramReelMedia } from "./instagram-reel-media";
import { publishInstagramReel } from "./meta-publish";
import { db } from "@/db";
import { draftVideos, draftImages } from "@/db/schema";
import { eq } from "drizzle-orm";

// INSTAGRAM_DRAFT_MEDIA_V1

import {
  publishFacebookPost,
  publishInstagramImage,
} from "./meta-publish";
import type { drafts } from '@/db/schema';
type Draft=typeof drafts.$inferSelect;
function required(name:string) {const v=process.env[name]; if(!v) throw new Error(`${name} is not configured`); return v;}
async function request(url:string,init:RequestInit) {
  const controller=new AbortController(); const timeout=setTimeout(()=>controller.abort(),20000);
  try { const res=await fetch(url,{...init,signal:controller.signal,redirect:'error'}); const body=await res.text();
    if(!res.ok) throw new Error(`Publisher returned ${res.status}: ${body.slice(0,400)}`);
    return {body,headers:res.headers};
  } finally {clearTimeout(timeout);}
}
export const destinations = [
  "wordpress",
  "linkedin",
  "webhook",
  "facebook",
  "instagram",
] as const;
export type Destination=typeof destinations[number];
export async function publishApproved(draft: Draft, destination: Destination) {

  if (destination === "facebook") {
    return publishFacebookPost(draft.content);
  }

if (destination === "instagram") {

    const [video] = await db
        .select()
        .from(draftVideos)
        .where(eq(draftVideos.draftId, draft.id))
        .limit(1);

    const [image] = await db
        .select()
        .from(draftImages)
        .where(eq(draftImages.draftId, draft.id))
        .limit(1);

    if (video && image) {
        throw new Error("Ambiguous Instagram media attachments.");
    }

    if (video) {

        console.log("[PUBLISH] Instagram Reel detected");

        const media = await prepareInstagramReelMedia(
            draft.id
        );

        return publishInstagramReel(
            media.videoUrl,
            media.caption
        );
    }

    if (image) {

        console.log("[PUBLISH] Instagram image detected");

        const media = await prepareInstagramDraftMedia(
            draft.id
        );

        return publishInstagramImage(
            media.imageUrl,
            media.caption
        );
    }

    throw new Error("No approved Instagram media attached.");
}

  
  if(destination==='wordpress') {
    const site=required('WORDPRESS_SITE_URL');
    const url=new URL(site); if(url.protocol!=='https:' && url.hostname!=='127.0.0.1' && url.hostname!=='localhost') throw new Error('WordPress requires HTTPS');
    const endpoint=new URL('/wp-json/wp/v2/posts',url);
    const user=required('WORDPRESS_USER'); const password=required('WORDPRESS_APP_PASSWORD');
    const auth=Buffer.from(`${user}:${password}`).toString('base64');
    const {body}=await request(endpoint.toString(),{method:'POST',headers:{Authorization:`Basic ${auth}`,'Content-Type':'application/json'},body:JSON.stringify({title:draft.title,content:draft.content,status:'publish'})});
    const output=JSON.parse(body); if(!output.id) throw new Error('WordPress did not return a post ID');
    return String(output.link||output.id);
  }
  if(destination==='linkedin') {
    const token=required('LINKEDIN_ACCESS_TOKEN'); const author=required('LINKEDIN_AUTHOR_URN');
    if(!/^urn:li:(person|organization):[A-Za-z0-9_-]+$/.test(author)) throw new Error('Invalid LinkedIn author URN');
    const {headers}=await request('https://api.linkedin.com/rest/posts',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Linkedin-Version':process.env.LINKEDIN_API_VERSION||'202510','X-Restli-Protocol-Version':'2.0.0','Content-Type':'application/json'},body:JSON.stringify({author,commentary:draft.content,visibility:'PUBLIC',distribution:{feedDistribution:'MAIN_FEED',targetEntities:[],thirdPartyDistributionChannels:[]},lifecycleState:'PUBLISHED',isReshareDisabled:false})});
    return headers.get('x-restli-id')||'LinkedIn accepted post';
  }
  if(destination==='webhook') {
    const target=new URL(required('PUBLISH_WEBHOOK_URL'));
    if(target.protocol!=='https:') throw new Error('Webhook requires HTTPS');
    // Webhook target is an explicit, trusted owner-configured integration endpoint (e.g. Make).
    const {body}=await request(target.toString(),{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${required('PUBLISH_WEBHOOK_SECRET')}`},body:JSON.stringify({event:'owner_authorized_publish',draft:{id:draft.id,slug:draft.slug,title:draft.title,channel:draft.channel,content:draft.content},approvedBy:draft.reviewedBy,approvedAt:draft.decisionAt?.toISOString()})});
    return body.slice(0,250)||'Webhook accepted';
  }
  throw new Error('Unsupported destination');
}
