export type ZhipuImageResult = {
  url: string;
  model: string;
  provider: "zhipu";
};

export async function generateZhipuImage(
  prompt: string
): Promise<ZhipuImageResult> {
  const key = process.env.ZHIPU_API_KEY;
  const model =
    process.env.ZHIPU_IMAGE_MODEL || "cogview-4";

  if (!key || key.startsWith("your_")) {
    throw new Error("Zhipu API key is not configured");
  }

  if (!prompt.trim() || prompt.length > 4000) {
    throw new Error("Invalid image prompt");
  }

  const response = await fetch(
    "https://api.z.ai/api/paas/v4/images/generations",
    {
      method: "POST",
      signal: AbortSignal.timeout(120000),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        prompt: prompt.trim(),
      }),
    }
  );

  if (!response.ok) {
    let errorMessage = "Request failed";

    try {
      const body = await response.json();
      errorMessage =
        body?.error?.message ||
        body?.msg ||
        errorMessage;
    } catch {
      // Keep the generic error message.
    }

    throw new Error(
      `Zhipu image API HTTP ${response.status}: ${String(errorMessage).slice(0, 300)}`
    );
  }

  const result = await response.json();
  const imageUrl = result.data?.[0]?.url;

  if (typeof imageUrl !== "string") {
    throw new Error("Zhipu returned no image URL");
  }

  const url = new URL(imageUrl);

  if (url.protocol !== "https:") {
    throw new Error("Invalid image URL protocol");
  }

  return {
    url: imageUrl,
    model,
    provider: "zhipu",
  };
}

