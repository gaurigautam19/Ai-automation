import { XMLParser } from "fast-xml-parser";

export type MarketTrend = {
  title: string;
  traffic: string;
  publishedAt: string;
  source: string;
};

export async function collectMarketTrends():
  Promise<MarketTrend[]> {

  const geo = process.env.MARKET_REGION || "US";

  if (!/^[A-Z]{2}$/.test(geo)) {
    throw new Error("Invalid market region");
  }

  const source =
    `https://trends.google.com/trending/rss?geo=${geo}`;

  const response = await fetch(source, {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
    headers: {
      Accept: "application/rss+xml, application/xml"
    }
  });

  if (!response.ok) {
    throw new Error(`Market trends HTTP ${response.status}`);
  }

  const xml = await response.text();

  const parser = new XMLParser({
    ignoreAttributes: true,
    processEntities: false
  });

  const data = parser.parse(xml);
  const raw = data?.rss?.channel?.item;

  const items = Array.isArray(raw)
    ? raw
    : raw ? [raw] : [];

  const trends: MarketTrend[] = items
    .filter(item =>
      typeof item.title === "string" &&
      item.title.trim()
    )
    .slice(0, 50)
    .map(item => ({
      title: String(item.title).slice(0, 200),
      traffic: String(item["ht:approx_traffic"] || "Unknown"),
      publishedAt: String(item.pubDate || ""),
      source
    }));

  if (!trends.length) {
    throw new Error("No live market trends returned");
  }

  console.log(
    "[MARKET RESEARCH] Trends collected:",
    trends.length
  );

  return trends;
}
