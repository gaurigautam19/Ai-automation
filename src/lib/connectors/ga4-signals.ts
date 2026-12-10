
import type { GA4Result } from "./google-analytics";
import type { ConnectorSignal } from "./search-console-signals";

export function convertGA4ToSignals(
  data: GA4Result
): ConnectorSignal[] {
  const rows = [...data.rows]
    .filter(
      (row) =>
        row.sessions >= 10 &&
        row.pagePath.trim().length > 0
    )
    .sort((a, b) => b.sessions - a.sessions)
    .slice(0, 20);

  return rows.map((row) => {
    const viewsPerSession =
      row.sessions > 0
        ? row.screenPageViews / row.sessions
        : 0;

    const score = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          Math.min(row.sessions / 10, 60) +
          (viewsPerSession < 1.5 ? 25 : 10)
        )
      )
    );

    return {
      source: "Google Analytics 4",
      title: `Website performance: ${row.pagePath}`.slice(
        0,
        250
      ),
      description: [
        `Page: ${row.pagePath}`,
        `GA4 Property: ${data.propertyId}`,
        `Period: ${data.startDate} to ${data.endDate}`,
        `Active users: ${row.activeUsers}`,
        `Sessions: ${row.sessions}`,
        `Page views: ${row.screenPageViews}`,
        `Views per session: ${viewsPerSession.toFixed(2)}`,
        "Suggested action: Review this page's performance " +
          "and investigate opportunities to improve its content."
      ].join("\n").slice(0, 3000),
      score,
      status: "New",
    };
  });
}
