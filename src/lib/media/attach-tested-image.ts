import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { eq } from "drizzle-orm";
import { access } from "node:fs/promises";
import path from "node:path";

async function main() {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    throw new Error("Unsafe configuration.");
  }

  const draftId = 114;
  const imageId = "ce3c4367-2900-4fd8-824f-cdf5fc82ae8b";

  await access(
    path.join(
      process.cwd(),
      ".local-media",
      "images",
      `${imageId}.jpg`
    )
  );

  await db.transaction(async (tx) => {
    const [draft] = await tx
      .select()
      .from(drafts)
      .where(eq(drafts.id, draftId))
      .for("update");

    if (
      !draft ||
      draft.status !== "Pending" ||
      draft.department !== "Content Engine" ||
      draft.scheduledRunId !== 40
    ) {
      throw new Error("Expected pending draft not found.");
    }

    const [existing] = await tx
      .select()
      .from(draftImages)
      .where(eq(draftImages.draftId, draftId));

    if (existing) {
      if (existing.imageId === imageId) {
        return;
      }

      throw new Error("Draft already has a different image.");
    }

    await tx.insert(draftImages).values({
      draftId,
      imageId
    });
  });

  console.log(JSON.stringify({
    success: true,
    draftId,
    imageId,
    status: "Pending",
    imageAttached: true,
    published: false
  }, null, 2));

  process.exit(0);
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Attachment failed"
  );
  process.exit(1);
});
