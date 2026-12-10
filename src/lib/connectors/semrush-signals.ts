
import type { SemrushResult } from "./semrush";
import type { ConnectorSignal } from "./search-console-signals";

export function convertSemrushToSignals(
  data: SemrushResult
): ConnectorSignal[] {
  const rows = [...data.rows]
    .filter(
      (row) =>
        row.keyword.trim().length > 0 &&
        row.volume >= 10 &&
        row.position > 3 &&
        row.position <= 30
    )
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 20);

  return rows.map((row) => {
    const score = Math.min(
      100,
      Math.max(
        0,
        Math.round(
          Math.min(row.volume / 100, 50) +
          (row.position > 10 ? 25 : 15) +
          (row.keywordDifficulty !== null &&
          row.keywordDifficulty < 40 ? 15 : 0)
        )
      )
    );

    return {
      source: "Semrush",
      title: `SEO keyword opportunity: ${row.keyword}`
        .slice(0, 250),
      description: [
        `Keyword: ${row.keyword}`,
        `Domain: ${data.domain}`,
        `Country: ${data.country}`,
        `Organic position: ${row.position}`,
        `Search volume: ${row.volume}`,
        `Estimated traffic: ${row.traffic}`,
        `Keyword difficulty: ${
          row.keywordDifficulty ?? "Unavailable"
        }`,
        "Suggested action: Review the ranking page, " +
          "search intent, and competing content before " +
          "deciding whether optimization is worthwhile."
      ].join("\n").slice(0, 3000),
      score,
      status: "New",
    };
  });
}
