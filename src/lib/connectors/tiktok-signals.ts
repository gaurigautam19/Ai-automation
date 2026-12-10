
import type { TikTokAccountResult } from "./tiktok";
import type { ConnectorSignal } from "./search-console-signals";

export function convertTikTokToSignals(
  data: TikTokAccountResult
): ConnectorSignal[] {
  const displayName = data.displayName.trim();

  if (!displayName || !data.openId.trim()) {
    return [];
  }

  const description = [
    `TikTok Account: ${displayName}`,
    `TikTok Open ID: ${data.openId}`,
    "",
    "Account metrics:",
    `Followers: ${data.followerCount ?? "Unavailable"}`,
    `Following: ${data.followingCount ?? "Unavailable"}`,
    `Videos: ${data.videoCount ?? "Unavailable"}`,
    `Total likes: ${data.likesCount ?? "Unavailable"}`,
    "",
    "Suggested action: Review account performance,",
    "audience growth, and content strategy before",
    "planning future TikTok content.",
  ]
    .join("\n")
    .slice(0, 3000);

  const signal: ConnectorSignal = {
    source: "TikTok",
    title: `TikTok account overview: ${displayName}`.slice(0, 250),
    description,
    score: 50,
    status: "New",
  };

  return [signal];
}
