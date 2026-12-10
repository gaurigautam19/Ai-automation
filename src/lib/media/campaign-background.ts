import "server-only";
import sharp from "sharp";
import { generateImageWithFallback } from "./image-router";
import type { CreativePlan } from "./gemini-creative-planner";

export async function generateCampaignBackground(
  plan: CreativePlan,
  width: number,
  height: number
): Promise<Buffer | null> {

  if (process.env.NVIDIA_IMAGE_ENABLED !== "true") {
    return null;
  }

  try {

    const prompt = [
      "Premium ecommerce commercial photography backdrop.",
      plan.backgroundPrompt,
      "Empty product staging area.",
      "Realistic studio lighting and cohesive perspective.",
      "No products, no text, no logos, no people."
    ].join(" ");

    console.log(
      "[CREATIVE BACKGROUND] Generating:",
      plan.concept
    );

    const image = await generateImageWithFallback(prompt);

    return await sharp(
      Buffer.from(image.base64, "base64")
    )
      .resize(width, height, {
        fit: "cover"
      })
      .png()
      .toBuffer();

  } catch {

    console.warn(
      "[CREATIVE BACKGROUND] AI unavailable. Using local design."
    );

    return null;
  }
}
