
export type TikTokAccountResult = {
  source: "TikTok";
  openId: string;
  displayName: string;
  followerCount: number | null;
  followingCount: number | null;
  videoCount: number | null;
  likesCount: number | null;
};

function readCount(value: unknown): number | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error("Invalid TikTok account metric.");
  }

  return value;
}

export async function fetchTikTokAccount(options: {
  accessToken: string;
  includeStats?: boolean;
}): Promise<TikTokAccountResult> {
  const { accessToken, includeStats = false } = options;

  if (!accessToken.trim()) {
    throw new Error("TikTok access token is missing.");
  }

  const fields = ["open_id", "display_name"];

  if (includeStats) {
    fields.push(
      "follower_count",
      "following_count",
      "video_count",
      "likes_count"
    );
  }

  const url = new URL(
    "https://open.tiktokapis.com/v2/user/info/"
  );

  url.searchParams.set("fields", fields.join(","));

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
      `TikTok API request failed (${response.status}).`
    );
  }

  const payload: unknown = await response.json();

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    throw new Error("Invalid TikTok API response.");
  }

  const result = payload as Record<string, unknown>;

  const error = result.error;

  if (
    error &&
    typeof error === "object" &&
    !Array.isArray(error)
  ) {
    const details = error as Record<string, unknown>;

    if (details.code !== "ok") {
      throw new Error("TikTok API returned an error.");
    }
  }

  const data = result.data;

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Invalid TikTok account data.");
  }

  const user = (data as Record<string, unknown>).user;

  if (
    !user ||
    typeof user !== "object" ||
    Array.isArray(user)
  ) {
    throw new Error("TikTok user information is missing.");
  }

  const account = user as Record<string, unknown>;

  if (
    typeof account.open_id !== "string" ||
    !account.open_id.trim() ||
    typeof account.display_name !== "string"
  ) {
    throw new Error("Invalid TikTok user fields.");
  }

  return {
    source: "TikTok",
    openId: account.open_id,
    displayName: account.display_name,
    followerCount: readCount(account.follower_count),
    followingCount: readCount(account.following_count),
    videoCount: readCount(account.video_count),
    likesCount: readCount(account.likes_count),
  };
}
