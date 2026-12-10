
export type SearchConsoleRow = {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type SearchConsoleResult = {
  source: "Google Search Console";
  siteUrl: string;
  startDate: string;
  endDate: string;
  rows: SearchConsoleRow[];
};

export async function fetchSearchConsoleData(options: {
  accessToken: string;
  siteUrl: string;
  startDate: string;
  endDate: string;
}): Promise<SearchConsoleResult> {
  const { accessToken, siteUrl, startDate, endDate } = options;

  if (!accessToken.trim() || !siteUrl.trim()) {
    throw new Error("Search Console credentials are missing.");
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    !datePattern.test(startDate) ||
    !datePattern.test(endDate) ||
    startDate > endDate
  ) {
    throw new Error("Invalid Search Console date range.");
  }

  const endpoint =
    "https://www.googleapis.com/webmasters/v3/sites/" +
    encodeURIComponent(siteUrl) +
    "/searchAnalytics/query";

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions: ["query"],
      rowLimit: 100,
      dataState: "final",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Search Console API request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid Search Console response.");
  }

  const rawRows = (data as { rows?: unknown }).rows;

  if (rawRows !== undefined && !Array.isArray(rawRows)) {
    throw new Error("Invalid Search Console rows.");
  }

  const rows: SearchConsoleRow[] = (rawRows ?? []).map(
    (item: unknown) => {
      if (!item || typeof item !== "object") {
        throw new Error("Invalid Search Console row.");
      }

      const row = item as Record<string, unknown>;

      if (
        !Array.isArray(row.keys) ||
        !row.keys.every((key) => typeof key === "string") ||
        !["clicks", "impressions", "ctr", "position"].every(
          (field) =>
            typeof row[field] === "number" &&
            Number.isFinite(row[field])
        )
      ) {
        throw new Error("Invalid Search Console metrics.");
      }

      return {
        keys: row.keys as string[],
        clicks: row.clicks as number,
        impressions: row.impressions as number,
        ctr: row.ctr as number,
        position: row.position as number,
      };
    }
  );

  return {
    source: "Google Search Console",
    siteUrl,
    startDate,
    endDate,
    rows,
  };
}

