
import { generateImage } from "./image-generator";
import { generateGoogleImage } from "./google-image";
import { generateNvidiaImage } from "./nvidia-image";

export type ImageGenerationResult = {
  base64: string;
  mimeType: string;
  model: string;
  cost?: number;
  provider: "nvidia" | "openrouter" | "google";
};

function canFallback(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  const message = error.message.toLowerCase();

  return (
    /http (429|500|502|503|504)\b/.test(message) ||
    (
      /http 403\b/.test(message) &&
      /key limit exceeded|quota exceeded|spending limit/.test(message)
    )
  );
}

export async function generateImageWithFallback(
  prompt: string
): Promise<ImageGenerationResult> {
  if (!prompt.trim() || prompt.length > 4000) {
    throw new Error("Invalid image prompt");
  }

  // Preferred provider: NVIDIA FLUX
  if (
    process.env.NVIDIA_IMAGE_ENABLED === "true" &&
    process.env.NVIDIA_API_KEY
  ) {
    const image = await generateNvidiaImage(prompt);

    return {
      ...image,
      provider: "nvidia",
    };
  }

  // OpenRouter is currently disabled as a fallback
  // until its spending limit is resolved.
  if (
    process.env.OPENROUTER_IMAGE_FALLBACK_ENABLED === "true"
  ) {
    try {
      const image = await generateImage(prompt);

      return {
        ...image,
        provider: "openrouter",
      };
    } catch (error) {
      if (!canFallback(error)) throw error;
    }
  }

  // Google is opt-in because its image quota is zero.
  if (
    process.env.GOOGLE_IMAGE_FALLBACK_ENABLED === "true"
  ) {
    const image = await generateGoogleImage(prompt);

    return {
      ...image,
      provider: "google",
    };
  }

  throw new Error("No available image provider enabled");
}
