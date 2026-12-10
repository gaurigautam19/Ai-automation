
const GRAPH_VERSION = "v27.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

function checkPublishingEnabled(): void {
  if (
    process.env.PUBLISHING_ENABLED !== "true" ||
    process.env.NODE_ENV !== "production" ||
    process.env.OWNER_AUTH_ENABLED !== "true"
  ) {
    throw new Error("Meta publishing is disabled");
  }
}

function validId(value: string): string {
  if (!/^\d+$/.test(value)) {
    throw new Error("Invalid Meta account ID");
  }
  return value;
}

async function graphPost(
  path: string,
  token: string,
  fields: Record<string, string>
): Promise<Record<string, unknown>> {
  const body = new URLSearchParams(fields);

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    20000
  );

  try {
    const response = await fetch(`${GRAPH_BASE}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(
        `Meta publishing request failed (${response.status})`
      );
    }

    const result: unknown = await response.json();

    if (
      !result ||
      typeof result !== "object" ||
      Array.isArray(result)
    ) {
      throw new Error("Invalid Meta response");
    }

    return result as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

export async function publishFacebookPost(
  message: string
): Promise<string> {
  checkPublishingEnabled();

  const content = message.trim();
  if (!content) {
    throw new Error("Facebook post content is empty");
  }

  const pageId = validId(required("META_PAGE_ID"));
  const token = required("META_PAGE_ACCESS_TOKEN");

  const result = await graphPost(
    `/${pageId}/feed`,
    token,
    { message: content }
  );

  if (typeof result.id !== "string" || !result.id) {
    throw new Error("Facebook did not return a post ID");
  }

  return result.id;
}

export async function publishInstagramImage(
  imageUrl: string,
  caption: string
): Promise<string> {
  checkPublishingEnabled();

  const accountId = validId(
    required("INSTAGRAM_ACCOUNT_ID")
  );
  const token = required("INSTAGRAM_ACCESS_TOKEN");

  let image: URL;
  try {
    image = new URL(imageUrl);
  } catch {
    throw new Error("Invalid Instagram image URL");
  }

  if (
    image.protocol !== "https:" ||
    image.username ||
    image.password
  ) {
    throw new Error(
      "Instagram requires a public HTTPS image URL"
    );
  }

  if (!caption.trim()) {
    throw new Error("Instagram caption is empty");
  }

  if (caption.length > 2200) {
    throw new Error("Instagram caption exceeds 2200 characters");
  }

  // Step 1: Create an Instagram media container.
  const container = await graphPost(
    `/${accountId}/media`,
    token,
    {
      image_url: image.toString(),
      caption: caption.trim(),
    }
  );

  if (
    typeof container.id !== "string" ||
    !container.id
  ) {
    throw new Error(
      "Instagram did not return a media container ID"
    );
  }

  // Step 2: Publish the container.
  // Never retry automatically if the outcome is uncertain.
  await waitForInstagramContainer(String(container.id), token);
  const published = await graphPost(
    `/${accountId}/media_publish`,
    token,
    { creation_id: container.id }
  );

  if (
    typeof published.id !== "string" ||
    !published.id
  ) {
    throw new Error(
      "Instagram publication outcome is uncertain"
    );
  }

  return published.id;
}


// INSTAGRAM_CONTAINER_READINESS_V1

async function waitForInstagramContainer(
    containerId: string,
    token: string
): Promise<void> {

    if (!/^\d+$/.test(containerId)) {
        throw new Error("Invalid container ID.");
    }

    const deadline = Date.now() + 300000;

    console.log("[INSTAGRAM] Container ID:", containerId);

    for (let attempt = 1; attempt <= 5; attempt++) {

        checkPublishingEnabled();

        const remaining = deadline - Date.now();

        if (remaining <= 0) break;

        const response = await fetch(
            `https://graph.facebook.com/${GRAPH_VERSION}/${containerId}?fields=status_code`,
            {
                headers: {
                    Authorization: `Bearer ${token}`
                },
                redirect: "error",
                cache: "no-store",
                signal: AbortSignal.timeout(
                    Math.min(20000, remaining)
                )
            }
        );

        if (!response.ok) {
            throw new Error(
                "Instagram status check failed: HTTP " +
                response.status
            );
        }

        const result = await response.json();
        const status = String(
            result.status_code ?? "UNKNOWN"
        ).toUpperCase();

        console.log(
            "[INSTAGRAM] Readiness check:",
            attempt,
            status
        );

        if (status === "FINISHED") {
            return;
        }

        if (status !== "IN_PROGRESS") {
            throw new Error(
                "Container not publishable: " + status
            );
        }

        if (
            attempt < 5 &&
            Date.now() + 60000 < deadline
        ) {
            await new Promise<void>(
                resolve => setTimeout(resolve, 60000)
            );
        } else {
            break;
        }
    }

    throw new Error(
        "Container readiness timeout. Manual review required."
    );
}
// INSTAGRAM_REEL_PUBLISHING_V1

export async function publishInstagramReel(
    videoUrl: string,
    caption: string
): Promise<string> {

    checkPublishingEnabled();

    const accountId = validId(
        required("INSTAGRAM_ACCOUNT_ID")
    );

    const token = required("INSTAGRAM_ACCESS_TOKEN");

    const video = new URL(videoUrl);

    if (
        video.protocol !== "https:" ||
        video.username ||
        video.password ||
        video.hostname !== "res.cloudinary.com"
    ) {
        throw new Error("Invalid public Reel video URL.");
    }

    if (!caption.trim() || caption.length > 2200) {
        throw new Error("Invalid Instagram Reel caption.");
    }

    console.log("[INSTAGRAM REEL] Creating video container");

    const container = await graphPost(
        `/${accountId}/media`,
        token,
        {
            media_type: "REELS",
            video_url: video.toString(),
            caption: caption.trim(),
            share_to_feed: "true"
        }
    );

    if (
        typeof container.id !== "string" ||
        !/^\d+$/.test(container.id)
    ) {
        throw new Error("Invalid Reel container ID.");
    }

    await waitForInstagramContainer(
        container.id,
        token
    );

    console.log("[INSTAGRAM REEL] Publishing approved video");

    const published = await graphPost(
        `/${accountId}/media_publish`,
        token,
        {
            creation_id: container.id
        }
    );

    if (
        typeof published.id !== "string" ||
        !published.id
    ) {
        throw new Error(
            "Reel publication outcome is uncertain."
        );
    }

    console.log("[INSTAGRAM REEL] Published:", published.id);

    return published.id;
}