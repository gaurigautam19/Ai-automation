type ImageResult = {
  base64: string;
  mimeType: string;
  model: string;
  cost?: number;
};

export async function generateImage(
  prompt: string
): Promise<ImageResult> {
  if (!prompt.trim() || prompt.length > 4000) {
    throw new Error("Image prompt must contain 1-4000 characters");
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_IMAGE_MODEL;

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured");
  }

  if (!model) {
    throw new Error("OPENROUTER_IMAGE_MODEL is not configured");
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    120000
  );

  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/images",
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          prompt: prompt.trim(),
          n: 1,
        }),
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();
      let message = "Request rejected";

      try {
        const parsed = JSON.parse(errorBody);
        message =
          parsed.error?.message ||
          parsed.message ||
          parsed.error?.code ||
          message;
      } catch {
        message = "Provider returned a non-JSON error";
      }

      throw new Error(
        `Image provider HTTP ${response.status}: ${String(message).slice(0, 300)}`
      );
    }

    const result = await response.json();

    const image = result.data?.[0];
    if (
      !image ||
      typeof image.b64_json !== "string" ||
      !image.b64_json
    ) {
      throw new Error("Image provider returned no image");
    }

    return {
      base64: image.b64_json,
      mimeType: image.media_type || "image/png",
      model,
      cost:
        typeof result.usage?.cost === "number"
          ? result.usage.cost
          : undefined,
    };
  } finally {
    clearTimeout(timeout);
  }
}

