import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), false);

const POLL_INTERVAL = 5000;

let stopping = false;

process.on("SIGINT", () => {
  stopping = true;
});

process.on("SIGTERM", () => {
  stopping = true;
});

async function main() {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.PUBLISHING_ENABLED !== "true" ||
    process.env.OWNER_AUTH_ENABLED !== "true" ||
    process.env.AUTO_PUBLISH_WORKER_ENABLED !== "true"
  ) {
    throw new Error(
      "Automatic publishing worker is not authorized."
    );
  }

  const { db } = await import("../src/db");

  const {
    drafts,
    draftImages,
    draftVideos,
    publications,
    publishingJobs,
  } = await import("../src/db/schema");

  const { and, eq, lte, asc } =
    await import("drizzle-orm");

  const { publishApproved } =
    await import("../src/lib/publish");

  console.log(
    "[AUTO PUBLISH] Worker started"
  );

  console.log(
    "[AUTO PUBLISH] Waiting for explicitly authorized Instagram jobs"
  );

  async function processNextJob() {
    const [candidate] = await db
      .select()
      .from(publishingJobs)
      .where(
        and(
          eq(publishingJobs.status, "Queued"),
          eq(publishingJobs.destination, "instagram"),
          lte(publishingJobs.scheduledFor, new Date())
        )
      )
      .orderBy(asc(publishingJobs.id))
      .limit(1);

    if (!candidate) return;

    const [job] = await db
      .update(publishingJobs)
      .set({
        status: "Processing",
        startedAt: new Date(),
      })
      .where(
        and(
          eq(publishingJobs.id, candidate.id),
          eq(publishingJobs.status, "Queued")
        )
      )
      .returning();

    if (!job) return;

    let publicationId: number | undefined;

    console.log(
      "[AUTO PUBLISH] Processing draft:",
      job.draftId
    );

    try {
      const [draft] = await db
        .select()
        .from(drafts)
        .where(eq(drafts.id, job.draftId));

      if (
        !draft ||
        draft.status !== "Approved" ||
        draft.reviewedBy !== "Owner" ||
        !draft.decisionAt ||
        draft.channel !== "Instagram" ||
        (draft.budgetImpact ?? 0) !== 0
      ) {
        throw new Error(
          "Draft authorization validation failed"
        );
      }

      const [image] = await db
        .select()
        .from(draftImages)
        .where(
          eq(draftImages.draftId, draft.id)
        );

      const [video] = await db
        .select()
        .from(draftVideos)
        .where(
          eq(draftVideos.draftId, draft.id)
        );

      if (image && video) {
        throw new Error(
          "Ambiguous Instagram media attachments"
        );
      }

      if (!image && !video) {
        throw new Error(
          "Approved Instagram media is missing"
        );
      }

      console.log(
        "[AUTO PUBLISH] Media type:",
        video ? "REEL" : "IMAGE"
      );

      const [publication] = await db
        .insert(publications)
        .values({
          draftId: draft.id,
          destination: "instagram",
          status: "Sending",
        })
        .onConflictDoNothing()
        .returning();

      if (!publication) {
        throw new Error(
          "Publication attempt already exists"
        );
      }

      publicationId = publication.id;

      console.log(
        "[AUTO PUBLISH] Uploading media and publishing"
      );

      const externalId =
        await publishApproved(
          draft,
          "instagram"
        );

      await db.transaction(async (tx) => {
        await tx
          .update(publications)
          .set({
            status: "Published",
            externalId,
            finishedAt: new Date(),
          })
          .where(
            eq(publications.id, publication.id)
          );

        await tx
          .update(publishingJobs)
          .set({
            status: "Published",
            externalId,
            finishedAt: new Date(),
          })
          .where(
            eq(publishingJobs.id, job.id)
          );
      });

      console.log(
        "[AUTO PUBLISH] SUCCESS:",
        draft.id,
        externalId
      );

    } catch {
      const reason =
        "Publication failed or outcome uncertain. Manual review required.";

      if (publicationId !== undefined) {
        await db
          .update(publications)
          .set({
            status: "Failed",
            error: reason,
            finishedAt: new Date(),
          })
          .where(
            and(
              eq(publications.id, publicationId),
              eq(publications.status, "Sending")
            )
          );
      }

      await db
        .update(publishingJobs)
        .set({
          status: "Failed",
          error: reason,
          finishedAt: new Date(),
        })
        .where(
          eq(publishingJobs.id, job.id)
        );

      console.error(
        "[AUTO PUBLISH] Failed:",
        job.draftId,
        reason
      );
    }
  }

  while (!stopping) {
    try {
      await processNextJob();
    } catch {
      console.error(
        "[AUTO PUBLISH] Queue processing error"
      );
    }

    if (!stopping) {
      await new Promise<void>(
        (resolve) =>
          setTimeout(resolve, POLL_INTERVAL)
      );
    }
  }

  console.log(
    "[AUTO PUBLISH] Worker stopped"
  );

  process.exit(0);
}

main().catch(() => {
  console.error(
    "[AUTO PUBLISH] Worker startup failed"
  );

  process.exit(1);
});
