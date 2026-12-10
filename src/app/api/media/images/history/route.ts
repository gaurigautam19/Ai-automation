
import { NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IMAGE_PATTERN =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|png|webp)$/i;

export async function GET() {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const directory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  try {
    const entries = await readdir(directory, {
      withFileTypes: true,
    });

    const validFiles = entries
      .filter(
        (entry) =>
          entry.isFile() && IMAGE_PATTERN.test(entry.name)
      )
      .slice(0, 500);

    const images = await Promise.all(
      validFiles.map(async (entry) => {
        const match = entry.name.match(IMAGE_PATTERN);
        if (!match) return null;

        const file = await stat(
          path.join(directory, entry.name)
        );

        return {
          id: match[1],
          url: `/api/media/images/${match[1]}`,
          createdAt: file.birthtime.toISOString(),
          size: file.size,
        };
      })
    );

    const sortedImages = images
      .filter((image) => image !== null)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      )
      .slice(0, 50);

    return NextResponse.json(
      { images: sortedImages },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT"
    ) {
      return NextResponse.json({ images: [] });
    }

    return NextResponse.json(
      { error: "Unable to load image history" },
      { status: 500 }
    );
  }
}
