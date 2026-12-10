export type NvidiaImageResult = {
  base64: string;
  mimeType: "image/jpeg";
  model: string;
};

const sleep = (ms: number) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

export async function generateNvidiaImage(
  prompt: string
): Promise<NvidiaImageResult> {
  const key = process.env.NVIDIA_API_KEY;
  const model = "black-forest-labs/flux_1-schnell";

  if (!key || key.startsWith("your_")) {
    throw new Error("NVIDIA API key is not configured");
  }

  if (process.env.NVIDIA_IMAGE_ENABLED !== "true") {
    throw new Error("NVIDIA image generation is disabled");
  }

  if (!prompt.trim() || prompt.length > 4000) {
    throw new Error("Invalid image prompt");
  }

  const cleanPrompt = prompt.trim();
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let retryable = false;

    try {
      console.log(
        `[NVIDIA IMAGE] Attempt ${attempt}/${maxAttempts}`
      );

      retryable = true;

      const response = await fetch(
        "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-schnell",
        {
          method: "POST",
          signal: AbortSignal.timeout(120000),
          headers: {
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            prompt: cleanPrompt,
            width: 1024,
            height: 1024,
            steps: 4,
            samples: 1,
          }),
        }
      );

      retryable = false;

      console.log(
        "[NVIDIA IMAGE] HTTP status:",
        response.status
      );

      if (!response.ok) {
        retryable = [429, 500, 502, 503, 504]
          .includes(response.status);

        throw new Error(
          `NVIDIA image API HTTP ${response.status}`
        );
      }

      const result = await response.json();
      const artifact = result.artifacts?.[0];

      const rawReason = artifact?.finishReason;

      const finishReason =
        typeof rawReason === "string" &&
        /^[A-Z_]{1,40}$/.test(rawReason)
          ? rawReason
          : "UNKNOWN";

      const hasImage =
        typeof artifact?.base64 === "string" &&
        artifact.base64.length > 0;

      console.log(
        "[NVIDIA IMAGE] Response diagnostics:",
        JSON.stringify({
          artifactCount: Array.isArray(result.artifacts)
            ? result.artifacts.length
            : 0,
          finishReason,
          hasImage,
          promptLength: cleanPrompt.length
        })
      );

      if (/FILTER|SAFETY|BLOCK|MODERATION/i.test(finishReason)) {
        throw new Error(
          `NVIDIA image rejected: ${finishReason}`
        );
      }

      if (finishReason !== "SUCCESS" || !hasImage) {
        throw new Error(
          `NVIDIA unsuccessful image: ${finishReason}; hasImage=${hasImage}`
        );
      }

      const bytes = Buffer.from(artifact.base64, "base64");

      if (
        bytes.length < 3 ||
        bytes.length > 20 * 1024 * 1024 ||
        bytes[0] !== 0xff ||
        bytes[1] !== 0xd8 ||
        bytes[2] !== 0xff
      ) {
        throw new Error("NVIDIA returned invalid JPEG data");
      }

      console.log("[NVIDIA IMAGE] Generation successful.");

      return {
        base64: artifact.base64,
        mimeType: "image/jpeg",
        model,
      };

    } catch (error) {
      const knownMessage =
        error instanceof Error
          ? error.message
          : "";

      const message =
        /^(NVIDIA image API HTTP|NVIDIA image rejected:|NVIDIA unsuccessful image:|NVIDIA returned invalid JPEG)/.test(knownMessage)
          ? knownMessage
          : "NVIDIA request or response processing failed";

      console.warn("[NVIDIA IMAGE]", message);

      if (!retryable || attempt === maxAttempts) {
        throw new Error(message);
      }

      const delay = attempt * 5000;

      console.log(
        `[NVIDIA IMAGE] Retrying after ${delay / 1000}s`
      );

      await sleep(delay);
    }
  }

  throw new Error("NVIDIA image generation failed");
}
