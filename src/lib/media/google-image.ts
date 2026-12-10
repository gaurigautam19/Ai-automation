export type GeneratedImage = {
  base64: string;
  mimeType: string;
  model: string;
  cost?: number;
};

export async function generateGoogleImage(
  prompt: string
): Promise<GeneratedImage> {
  if (!prompt.trim() || prompt.length > 4000) {
    throw new Error("Image prompt must contain 1-4000 characters");
  }

  const key = process.env.GOOGLE_API_KEY;
  if (!key || key.startsWith("your_")) {
    throw new Error("Google API key is not configured");
  }

  const model =
    process.env.GOOGLE_IMAGE_MODEL ||
    "gemini-2.5-flash-image";

  if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
    throw new Error("Invalid Google image model name");
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    120000
  );

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: controller.signal,
        headers: {
          "x-goog-api-key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt.trim() }],
            },
          ],
          generationConfig: {
            responseModalities: ["IMAGE"],
          },
        }),
      }
    );

    if (!response.ok) {
      const body = await response.json().catch(() => null);

      const message =
        body?.error?.message ||
        body?.error?.status ||
        "Request failed";

      throw new Error(
        `Google image API HTTP ${response.status}: ${String(message).slice(0, 600)}`
      );
    }

    const result = await response.json();

    const parts = result.candidates?.[0]?.content?.parts;
    const image = Array.isArray(parts)
      ? parts.find(
          (part: {
            inlineData?: { data?: string };
          }) => Boolean(part.inlineData?.data)
        )
      : undefined;

    if (!image?.inlineData?.data) {
      throw new Error(
        "Google returned no image. Check model access or safety feedback."
      );
    }

    return {
      base64: image.inlineData.data,
      mimeType: image.inlineData.mimeType || "image/png",
      model,
    };
  } finally {
    clearTimeout(timeout);
  }
}

