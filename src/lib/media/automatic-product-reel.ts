import sharp from "sharp";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  mkdir,
  mkdtemp,
  writeFile,
  rm
} from "node:fs/promises";

const execute = promisify(execFile);

type ReelProduct = {
  id: number;
  title: string;
  images: string[];
  productUrl: string;
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text: string, limit = 26): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (current && (current + " " + word).length > limit) {
      lines.push(current);
      current = word;
    } else {
      current = current ? current + " " + word : word;
    }
  }

  if (current) lines.push(current);

  return lines.slice(0, 4);
}

async function createScene(
  product: Buffer,
  headline: string,
  subtitle: string,
  sceneNumber: number
): Promise<Buffer> {

  const colors = [
    ["#E9F4FC", "#B4D5EC"],
    ["#F7F1E8", "#D9EAF5"],
    ["#DDEEF9", "#A9C9E5"]
  ];

  const palette = colors[sceneNumber - 1];

  const headlineLines = wrapText(headline, 24);
  const subtitleLines = wrapText(subtitle, 38);

  const heading = headlineLines.map(
    (line, index) =>
      `<text x="540" y="${310 + index * 82}"
        font-size="64" font-weight="700"
        text-anchor="middle"
        fill="#16344D">${escapeXml(line)}</text>`
  ).join("");

  const supporting = subtitleLines.map(
    (line, index) =>
      `<text x="540" y="${1480 + index * 51}"
        font-size="40"
        text-anchor="middle"
        fill="#284B63">${escapeXml(line)}</text>`
  ).join("");

  const background = `
  <svg width="1080" height="1920"
    xmlns="http://www.w3.org/2000/svg">

    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${palette[0]}"/>
        <stop offset="100%" stop-color="${palette[1]}"/>
      </linearGradient>
      <radialGradient id="glow">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <rect width="1080" height="1920" fill="url(#bg)"/>
    <circle cx="540" cy="980" r="550"
      fill="url(#glow)" opacity="0.7"/>

    <g font-family="Arial, sans-serif">
      <text x="540" y="180" font-size="38"
        font-weight="700" letter-spacing="6"
        text-anchor="middle" fill="#16344D">
        DAILUS RETAIL
      </text>

      ${heading}
      ${supporting}

      <rect x="220" y="1650" width="640" height="105"
        rx="52" fill="#16344D"/>

      <text x="540" y="1717" font-size="36"
        font-weight="700" text-anchor="middle"
        fill="#FFFFFF">SHOP NOW</text>

      <text x="540" y="1815" font-size="27"
        text-anchor="middle" fill="#284B63">
        dailusretail.com
      </text>
    </g>

  </svg>`;

  const photograph = await sharp(product)
    .rotate()
    .resize(790, 790, {
      fit: "contain",
      background: "#FFFFFF"
    })
    .png()
    .toBuffer();

  const card = await sharp({
    create: {
      width: 830,
      height: 830,
      channels: 4,
      background: "#FFFFFF"
    }
  })
    .composite([{ input: photograph, top: 20, left: 20 }])
    .png()
    .toBuffer();

  return sharp(Buffer.from(background))
    .composite([{
      input: card,
      top: 590,
      left: 125
    }])
    .jpeg({ quality: 94 })
    .toBuffer();
}

export async function generateProductReel(
  product: ReelProduct
) {

  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled");
  }

  if (!product.images?.length) {
    throw new Error("No original product photograph");
  }

  const source = new URL(
    product.images[0].startsWith("//")
      ? "https:" + product.images[0]
      : product.images[0]
  );

  if (
    source.protocol !== "https:" ||
    source.hostname !== "cdn.shopify.com"
  ) {
    throw new Error("Unapproved product image source");
  }

  console.log("[REEL] Product:", product.title);
  console.log("[REEL] Downloading original photograph");

  const response = await fetch(source, {
    redirect: "error",
    signal: AbortSignal.timeout(30000)
  });

  if (!response.ok) {
    throw new Error("Product photograph download failed");
  }

  const original = Buffer.from(await response.arrayBuffer());

  if (!original.length || original.length > 20 * 1024 * 1024) {
    throw new Error("Invalid product image size");
  }

  const directory = await mkdtemp(
    path.join(os.tmpdir(), "dailus-reel-")
  );

  const id = randomUUID();

  const outputDir = path.join(
    process.cwd(), ".local-media", "videos"
  );

  await mkdir(outputDir, { recursive: true });

  const output = path.join(outputDir, id + ".mp4");

  const scenes = [
    {
      headline: "CARE FOR LITTLE ONES",
      subtitle: "Discover everyday baby skincare"
    },
    {
      headline: "BABY SKINCARE ESSENTIAL",
      subtitle: product.title
    },
    {
      headline: "YOUR BABY CARE ROUTINE",
      subtitle: "Discover more at Dailus Retail"
    }
  ];

  try {

    const clips: string[] = [];

    for (let i = 0; i < scenes.length; i++) {

      console.log(`[REEL] Creating scene ${i + 1}/3`);

      const scene = await createScene(
        original,
        scenes[i].headline,
        scenes[i].subtitle,
        i + 1
      );

      const imagePath = path.join(directory, `scene-${i}.jpg`);
      const clipPath = path.join(directory, `clip-${i}.mp4`);

      await writeFile(imagePath, scene);

      await execute("ffmpeg", [
        "-hide_banner",
        "-loglevel", "error",
        "-y",
        "-i", imagePath,
        "-vf",
        "scale=2160:3840,zoompan=z='1+0.0003*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=120:s=1080x1920:fps=30,fade=t=in:st=0:d=0.25,fade=t=out:st=3.75:d=0.25",
        "-t", "4",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "22",
        "-threads", "2",
        "-pix_fmt", "yuv420p",
        "-an",
        clipPath
      ], {
        timeout: 600000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true
      });

      clips.push(`file 'clip-${i}.mp4'`);
    }

    const list = path.join(directory, "clips.txt");

    await writeFile(list, clips.join("\n"), "utf8");

    console.log("[REEL] Rendering final Instagram video");

    await execute("ffmpeg", [
      "-hide_banner",
      "-loglevel", "error",
      "-y",
      "-f", "concat",
      "-safe", "1",
      "-i", list,
      "-c", "copy",
      "-movflags", "+faststart",
      output
    ], {
      timeout: 600000,
      windowsHide: true
    });

    const probe = await execute("ffprobe", [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries",
      "stream=width,height,codec_name:format=duration",
      "-of", "json",
      output
    ]);

    const metadata = JSON.parse(probe.stdout);
    const video = metadata.streams?.[0];

    if (
      !video ||
      video.width !== 1080 ||
      video.height !== 1920 ||
      video.codec_name !== "h264"
    ) {
      throw new Error("Generated Reel validation failed");
    }

    console.log("[REEL] Instagram video successfully generated");

    return {
      success: true,
      id,
      productId: product.id,
      productTitle: product.title,
      filePath: output,
      width: video.width,
      height: video.height,
      duration: Number(metadata.format.duration),
      provider: "ffmpeg-local",
      published: false
    };

  } finally {
    await rm(directory, {
      recursive: true,
      force: true
    });
  }
}
