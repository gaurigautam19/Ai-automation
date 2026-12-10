
export type GA4PageRow = {
  pagePath: string;
  activeUsers: number;
  sessions: number;
  screenPageViews: number;
};

export type GA4Result = {
  source: "Google Analytics 4";
  propertyId: string;
  startDate: string;
  endDate: string;
  rows: GA4PageRow[];
};

export async function fetchGA4Data(options: {
  accessToken: string;
  propertyId: string;
  startDate: string;
  endDate: string;
}): Promise<GA4Result> {
  const { accessToken, propertyId, startDate, endDate } = options;

  if (!accessToken.trim()) {
    throw new Error("GA4 access token is missing.");
  }

  if (!/^\d+$/.test(propertyId)) {
    throw new Error("Invalid GA4 property ID.");
  }

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (
    !datePattern.test(startDate) ||
    !datePattern.test(endDate) ||
    startDate > endDate
  ) {
    throw new Error("Invalid GA4 date range.");
  }

  const endpoint =
    `https://analyticsdata.googleapis.com/v1beta/` +
    `properties/${propertyId}:runReport`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: "pagePath" }],
      metrics: [
        { name: "activeUsers" },
        { name: "sessions" },
        { name: "screenPageViews" },
      ],
      limit: "100",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `GA4 API request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid GA4 response.");
  }

  const rawRows = (data as { rows?: unknown }).rows;

  if (rawRows !== undefined && !Array.isArray(rawRows)) {
    throw new Error("Invalid GA4 report rows.");
  }

  const rows: GA4PageRow[] = [];

  for (const item of rawRows ?? []) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item)
    ) {
      throw new Error("Invalid GA4 report row.");
    }

    const row = item as Record<string, unknown>;
    const dimensions = row.dimensionValues;
    const metrics = row.metricValues;

    if (
      !Array.isArray(dimensions) ||
      !Array.isArray(metrics) ||
      dimensions.length < 1 ||
      metrics.length < 3
    ) {
      throw new Error("Invalid GA4 metrics.");
    }

    const pagePath = dimensions[0]?.value;

    const values = metrics
      .slice(0, 3)
      .map((metric) => Number(metric?.value));

    if (
      typeof pagePath !== "string" ||
      values.some(
        (value) =>
          !Number.isFinite(value) || value < 0
      )
    ) {
      throw new Error("Invalid GA4 metric values.");
    }

    rows.push({
      pagePath,
      activeUsers: values[0],
      sessions: values[1],
      screenPageViews: values[2],
    });
  }

  return {
    source: "Google Analytics 4",
    propertyId,
    startDate,
    endDate,
    rows,
  };
}
