
import type {
  SearchConsoleResult,
} from "./google-search-console";

export type ConnectorSignal = {
  source: string;
  title: string;
  description: string;
  score: number;
  status: "New";
};

export function convertSearchConsoleToSignals(
  data: SearchConsoleResult
): ConnectorSignal[] {
  const rows = [...data.rows]
    .filter(
      (row) =>
        row.impressions >= 10 &&
        row.position > 3 &&
        row.position <= 30
    )
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 20);

  return rows.map((row) => {
    const query = row.keys[0] || "Unknown query";

    const opportunityScore = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          row.impressions / 10 +
          (row.position > 10 ? 20 : 10)
        )
      )
    );

    return {
      source: "Google Search Console",
      title: `SEO opportunity: ${query}`,
      description:
        `Search query: ${query}\n` +
        `Site: ${data.siteUrl}\n` +
        `Period: ${data.startDate} to ${data.endDate}\n` +
        `Clicks: ${row.clicks}\n` +
        `Impressions: ${row.impressions}\n` +
        `CTR: ${(row.ctr * 100).toFixed(2)}%\n` +
        `Average position: ${row.position.toFixed(1)}\n` +
        `Suggested action: Review the relevant page and ` +
        `consider improving content targeting this query.`,
      score: opportunityScore,
      status: "New",
    };
  });
}
