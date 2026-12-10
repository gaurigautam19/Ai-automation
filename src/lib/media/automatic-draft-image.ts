import { generateImageWithFallback } from "./image-router";
import { buildVisualPrompt } from "./visual-prompt-builder";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

type DraftImageInput = {
  title: string;
  hook: string;
  content: string;
};

export async function generateAutomaticDraftImage(
  draft: DraftImageInput
) {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  if (process.env.NODE_ENV !== "development") {
    throw new Error("Automatic image generation is restricted to development.");
  }

  console.log("[VISUAL PROMPT] Creating dedicated visual concept...");

  const visual = await buildVisualPrompt(draft);

  const prompt = [
    "Professional photorealistic Instagram image.",
    visual,
    "Natural lighting, balanced composition, high visual quality.",
    "No text, logos or watermarks."
  ].join("\n");

  console.log("[VISUAL PROMPT] Generated successfully.");
  console.log("[VISUAL PROMPT] Length:", prompt.length);
  console.log("[VISUAL PROMPT PREVIEW]", prompt);

  const result = await generateImageWithFallback(prompt);

  const extension =
    result.mimeType === "image/jpeg" ? "jpg" :
    result.mimeType === "image/png" ? "png" :
    result.mimeType === "image/webp" ? "webp" :
    null;

  if (!extension) {
    throw new Error("Unsupported generated image format.");
  }

  const imageBytes = Buffer.from(result.base64, "base64");

  if (
    imageBytes.length === 0 ||
    imageBytes.length > 20 * 1024 * 1024
  ) {
    throw new Error("Invalid generated image size.");
  }

  const id = randomUUID();

  const directory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  await mkdir(directory, { recursive: true });

  await writeFile(
    path.join(directory, `${id}.${extension}`),
    imageBytes,
    { flag: "wx" }
  );

  return {
    success: true,
    id,
    provider: result.provider,
    model: result.model,
    mimeType: result.mimeType,
    cost: result.cost,
    imageUrl: `/api/media/images/${id}`,
    published: false,
  };
}
