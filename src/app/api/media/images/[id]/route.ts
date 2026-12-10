
import { NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: RouteContext
) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { id } = await context.params;

  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json(
      { error: "Invalid image ID" },
      { status: 400 }
    );
  }

  const directory = path.join(
    process.cwd(),
    ".local-media",
    "images"
  );

  for (const [extension, mimeType] of [
    ["jpg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
  ]) {
    const filename = path.join(
      directory,
      `${id}.${extension}`
    );

    try {
      const image = await readFile(filename);

      return new NextResponse(image, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException).code === "ENOENT"
      ) {
        continue;
      }

      return NextResponse.json(
        { error: "Unable to load image" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(
    { error: "Image not found" },
    { status: 404 }
  );
}
