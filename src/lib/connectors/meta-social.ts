
export type FacebookPageResult = {
  source: "Facebook";
  pageId: string;
  name: string;
  followers: number | null;
  fans: number | null;
};

export type InstagramAccountResult = {
  source: "Instagram";
  accountId: string;
  username: string;
  followers: number | null;
  mediaCount: number | null;
};

const GRAPH_VERSION = "v27.0";

async function fetchMetaGraph(
  accessToken: string,
  accountId: string,
  fields: string
): Promise<Record<string, unknown>> {
  if (!accessToken.trim()) {
    throw new Error("Meta access token is missing.");
  }

  if (!/^[0-9]{1,30}$/.test(accountId)) {
    throw new Error("Invalid Meta account ID.");
  }

  const url = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/${accountId}`
  );

  url.searchParams.set("fields", fields);

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Meta Graph API request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid Meta Graph API response.");
  }

  return data as Record<string, unknown>;
}

function optionalCount(value: unknown): number | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error("Invalid Meta account metric.");
  }

  return value;
}

export async function fetchFacebookPage(options: {
  accessToken: string;
  pageId: string;
}): Promise<FacebookPageResult> {
  const data = await fetchMetaGraph(
    options.accessToken,
    options.pageId,
    "id,name,followers_count,fan_count"
  );

  if (
    data.id !== options.pageId ||
    typeof data.name !== "string" ||
    !data.name.trim()
  ) {
    throw new Error("Invalid Facebook Page data.");
  }

  return {
    source: "Facebook",
    pageId: options.pageId,
    name: data.name,
    followers: optionalCount(data.followers_count),
    fans: optionalCount(data.fan_count),
  };
}

export async function fetchInstagramAccount(options: {
  accessToken: string;
  accountId: string;
}): Promise<InstagramAccountResult> {
  const data = await fetchMetaGraph(
    options.accessToken,
    options.accountId,
    "id,username,followers_count,media_count"
  );

  if (
    data.id !== options.accountId ||
    typeof data.username !== "string" ||
    !data.username.trim()
  ) {
    throw new Error("Invalid Instagram account data.");
  }

  return {
    source: "Instagram",
    accountId: options.accountId,
    username: data.username,
    followers: optionalCount(data.followers_count),
    mediaCount: optionalCount(data.media_count),
  };
}

// Advanced Instagram Media and Insights Connector

export type InstagramMediaResult = {
  id: string;
  caption: string;
  mediaType: string;
  permalink: string;
  timestamp: string;
  likes: number | null;
  comments: number | null;
};

export type InstagramMediaInsights = {
  mediaId: string;
  reach: number | null;
  saved: number | null;
  shares: number | null;
  totalInteractions: number | null;
};

async function fetchInstagramEdge(
  accessToken: string,
  accountId: string,
  edge: "media" | "insights",
  params: Record<string, string>
): Promise<Record<string, unknown>> {
  if (!accessToken.trim()) {
    throw new Error("Instagram access token is missing.");
  }

  if (!/^[0-9]{1,30}$/.test(accountId)) {
    throw new Error("Invalid Instagram object ID.");
  }

  const url = new URL(
    `https://graph.facebook.com/${GRAPH_VERSION}/${accountId}/${edge}`
  );

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken.trim()}`,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(
      `Instagram ${edge} request failed (${response.status}).`
    );
  }

  const data: unknown = await response.json();

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid Instagram API response.");
  }

  return data as Record<string, unknown>;
}

export async function fetchInstagramMedia(options: {
  accessToken: string;
  accountId: string;
  limit?: number;
}): Promise<InstagramMediaResult[]> {
  const requestedLimit = options.limit ?? 10;

  if (!Number.isSafeInteger(requestedLimit)) {
    throw new Error("Invalid media limit.");
  }

  const limit = Math.min(25, Math.max(1, requestedLimit));

  const result = await fetchInstagramEdge(
    options.accessToken,
    options.accountId,
    "media",
    {
      fields:
        "id,caption,media_type,permalink,timestamp,like_count,comments_count",
      limit: String(limit),
    }
  );

  if (!Array.isArray(result.data)) {
    throw new Error("Invalid Instagram media response.");
  }

  return result.data.map((item: Record<string, unknown>) => {
    if (
      typeof item.id !== "string" ||
      !/^[0-9]{1,30}$/.test(item.id)
    ) {
      throw new Error("Invalid Instagram media ID.");
    }

    return {
      id: item.id,
      caption: typeof item.caption === "string" ? item.caption : "",
      mediaType: String(item.media_type ?? "Unknown"),
      permalink: String(item.permalink ?? ""),
      timestamp: String(item.timestamp ?? ""),
      likes: optionalCount(item.like_count),
      comments: optionalCount(item.comments_count),
    };
  });
}

export async function fetchInstagramMediaInsights(options: {
  accessToken: string;
  mediaId: string;
}): Promise<InstagramMediaInsights> {
  const result = await fetchInstagramEdge(
    options.accessToken,
    options.mediaId,
    "insights",
    {
      metric: "reach,saved,shares,total_interactions",
    }
  );

  if (!Array.isArray(result.data)) {
    throw new Error("Invalid Instagram insights response.");
  }

  const metrics = new Map<string, number | null>();

  for (const item of result.data) {
    if (typeof item.name === "string") {
      const value = item.values?.[0]?.value;

      metrics.set(item.name, optionalCount(value));
    }
  }

  return {
    mediaId: options.mediaId,
    reach: metrics.get("reach") ?? null,
    saved: metrics.get("saved") ?? null,
    shares: metrics.get("shares") ?? null,
    totalInteractions: metrics.get("total_interactions") ?? null,
  };
}
