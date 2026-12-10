import { generateNvidiaImage } from "@/lib/media/nvidia-image";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

async function main() {
  if (
    process.env.PUBLISHING_ENABLED !== "false" ||
    process.env.NODE_ENV !== "development"
  ) {
    throw new Error("Unsafe test configuration.");
  }

  const prompt = "A close-up studio shot of a sunscreen bottle against a bright white backdrop. Natural overhead lighting illuminates the product, highlighting the texture of the packaging. The camera angle is straight-on at eye level, creating a clean, minimalist composition with the bottle positioned slightly off-center. A subtle shadow grounds the object, emphasizing the product's form within the empty white space.";

  console.log("Testing reviewed sunscreen visual concept...");
  console.log("Prompt length:", prompt.length);

  const image = await generateNvidiaImage(prompt);

  const id = randomUUID();

  const directory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  await mkdir(directory, { recursive: true });

  await writeFile(
    path.join(directory, `${id}.jpg`),
    Buffer.from(image.base64, "base64"),
    { flag: "wx" }
  );

  console.log(JSON.stringify({
    success: true,
    id,
    model: image.model,
    imageUrl: `/api/media/images/${id}`,
    published: false
  }, null, 2));

  process.exit(0);
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Image test failed"
  );

  process.exit(1);
});
