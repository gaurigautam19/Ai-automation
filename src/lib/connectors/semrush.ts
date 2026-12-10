
export type SemrushKeyword = {
  keyword: string;
  position: number;
  volume: number;
  traffic: number;
  keywordDifficulty: number | null;
};

export type SemrushResult = {
  source: "Semrush";
  domain: string;
  country: string;
  rows: SemrushKeyword[];
};

export async function fetchSemrushData(options: {
  apiKey: string;
  domain: string;
  country: string;
}): Promise<SemrushResult> {
  const { apiKey, domain, country } = options;

  if (!apiKey.trim()) {
    throw new Error("Semrush API key is missing.");
  }

  if (
    !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domain) ||
    domain.length > 253
  ) {
    throw new Error("Invalid Semrush domain.");
  }

  if (!/^[a-z]{2}$/i.test(country)) {
    throw new Error("Invalid Semrush country code.");
  }

  const url = new URL(
    "https://api.semrush.com/apis/v4/domain-analytics/v1/organic-search/keywords/monthly"
  );

  url.searchParams.set("url", domain);
  url.searchParams.set("scope", "ROOT_DOMAIN");
  url.searchParams.set("country", country.toUpperCase());
  url.searchParams.set("device_type", "DESKTOP");
  url.searchParams.set("position_type", "ORGANIC");
  url.searchParams.set("limit", "10");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Apikey ${apiKey}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Semrush API request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid Semrush response.");
  }

  const payload = data as Record<string, unknown>;

  if (
    !Array.isArray(payload.data) ||
    (payload.meta &&
      typeof payload.meta === "object" &&
      (payload.meta as Record<string, unknown>).success === false)
  ) {
    throw new Error("Invalid Semrush report data.");
  }

  const rows: SemrushKeyword[] = payload.data.map(
    (item: unknown) => {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        throw new Error("Invalid Semrush keyword row.");
      }

      const row = item as Record<string, unknown>;

      if (
        typeof row.keyword !== "string" ||
        !row.keyword.trim() ||
        typeof row.position !== "number" ||
        typeof row.volume !== "number" ||
        typeof row.traffic !== "number" ||
        ![row.position, row.volume, row.traffic].every(
          (value) => Number.isFinite(value) && value >= 0
        ) ||
        (row.keyword_difficulty !== undefined &&
          (typeof row.keyword_difficulty !== "number" ||
            !Number.isFinite(row.keyword_difficulty)))
      ) {
        throw new Error("Invalid Semrush keyword metrics.");
      }

      return {
        keyword: row.keyword,
        position: row.position,
        volume: row.volume,
        traffic: row.traffic,
        keywordDifficulty:
          typeof row.keyword_difficulty === "number"
            ? row.keyword_difficulty
            : null,
      };
    }
  );

  return {
    source: "Semrush",
    domain,
    country: country.toUpperCase(),
    rows,
  };
}
