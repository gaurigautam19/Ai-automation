import sharp from "sharp";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  access
} from "node:fs/promises";

const execute = promisify(execFile);

export async function removeProductBackground(
  original: Buffer
): Promise<Buffer> {

  if (
    !original.length ||
    original.length > 20 * 1024 * 1024
  ) {
    throw new Error("Invalid product photograph");
  }

  const python = path.join(
    process.cwd(),
    ".venv-creative",
    "Scripts",
    "python.exe"
  );

  const script = path.join(
    process.cwd(),
    "scripts",
    "segment-product.py"
  );

  await access(python);
  await access(script);

  const directory = await mkdtemp(
    path.join(os.tmpdir(), "dailus-product-")
  );

  const input = path.join(directory, "original.png");
  const output = path.join(directory, "cutout.png");

  try {
    const normalized = await sharp(original)
      .rotate()
      .resize(1600, 1600, {
        fit: "inside",
        withoutEnlargement: true
      })
      .png()
      .toBuffer();

    await writeFile(input, normalized);

    console.log(
      "[AI SEGMENTATION] Recognizing complete product boundaries"
    );

    const result = await execute(
      python,
      [script, input, output],
      {
        timeout: 900000,
        maxBuffer: 1024 * 1024,
        windowsHide: true
      }
    );

    console.log(result.stdout.trim());

    const transparent = await readFile(output);

    const metadata = await sharp(transparent).metadata();

    if (
      !metadata.hasAlpha ||
      !metadata.width ||
      !metadata.height
    ) {
      throw new Error("Invalid AI product cutout");
    }

    const stats = await sharp(transparent).stats();
    const alpha = stats.channels[3];

    if (!alpha || alpha.max < 200 || alpha.min > 240) {
      throw new Error("Product segmentation requires review");
    }

    console.log(
      "[AI SEGMENTATION] Transparent product image validated"
    );

    return transparent;

  } finally {
    await rm(directory, {
      recursive: true,
      force: true
    });
  }
}
