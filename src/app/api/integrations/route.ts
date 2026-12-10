import {NextResponse} from 'next/server';
export async function GET(){
return NextResponse.json({
ai: Boolean(
  process.env.OPENROUTER_API_KEY?.trim() ||
  process.env.OPENAI_API_KEY?.trim()
),
 publishingEnabled:process.env.PUBLISHING_ENABLED==='true',
 wordpress:Boolean(process.env.WORDPRESS_SITE_URL&&process.env.WORDPRESS_USER&&process.env.WORDPRESS_APP_PASSWORD),
 linkedin:Boolean(process.env.LINKEDIN_ACCESS_TOKEN&&process.env.LINKEDIN_AUTHOR_URN),
 webhook:Boolean(process.env.PUBLISH_WEBHOOK_URL&&process.env.PUBLISH_WEBHOOK_SECRET)
});
}
