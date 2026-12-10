import { NextResponse } from 'next/server';
export const dynamic='force-dynamic';
export async function GET() {
  return NextResponse.json({
  
    ai: {
      configured: Boolean(
        process.env.OPENROUTER_API_KEY?.trim() ||
        process.env.OPENAI_API_KEY?.trim()
      ),
      verified: false
    },

    incomingSignalWebhook:{configured:Boolean(process.env.SIGNAL_WEBHOOK_SECRET),active:Boolean(process.env.SIGNAL_WEBHOOK_SECRET)},
    publishing:{enabled:process.env.PUBLISHING_ENABLED==='true',requiresOwnerApproval:true},
    wordpress:{configured:Boolean(process.env.WORDPRESS_SITE_URL&&process.env.WORDPRESS_USER&&process.env.WORDPRESS_APP_PASSWORD)},
    linkedin:{configured:Boolean(process.env.LINKEDIN_ACCESS_TOKEN&&process.env.LINKEDIN_AUTHOR_URN)},
    outboundWebhook:{configured:Boolean(process.env.PUBLISH_WEBHOOK_URL&&process.env.PUBLISH_WEBHOOK_SECRET)},
    notBuiltIn:['Semrush','Brand24','GA4','Google Search Console','Meta','Instagram','TikTok','Metricool','HubSpot'],
    note:'Configured does not mean credentials were tested. No background polling or automatic publishing.'
  });
}
