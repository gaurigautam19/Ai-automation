import { db } from "@/db";
import { drafts } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { generateAutomaticDraftImage } from "@/lib/media/automatic-draft-image";

async function main() {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  const [draft] = await db
    .select()
    .from(drafts)
    .where(
      and(
        eq(drafts.scheduledRunId, 40),
        eq(drafts.department, "Content Engine"),
        eq(drafts.status, "Pending")
      )
    )
    .limit(1);

  if (!draft) {
    throw new Error("Pending Content Engine draft not found.");
  }

  console.log("Draft ID:", draft.id);
  console.log("Title length:", draft.title.length);
  console.log("Hook length:", (draft.hook || "").length);
  console.log("Content length:", draft.content.length);

  console.log("Testing image generation using actual AI draft...");

  try {
    const image = await generateAutomaticDraftImage({
      title: draft.title,
      hook: draft.hook || "",
      content: draft.content
    });

    console.log("IMAGE GENERATION SUCCESSFUL");
    console.log(JSON.stringify(image, null, 2));

    process.exit(0);

  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    const status = message.match(/\bHTTP\s+(\d{3})\b/i);

    console.error("IMAGE GENERATION FAILED");
    console.error("HTTP status:", status?.[1] || "Unknown");
    console.error(
      "Error:",
      message
        .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
        .replace(/nvapi-[\w-]+/gi, "[REDACTED]")
        .replace(/sk-[\w-]+/gi, "[REDACTED]")
        .slice(0, 500)
    );

    process.exit(1);
  }
}

main().catch(() => {
  console.error("Diagnostic test could not complete.");
  process.exit(1);
});
