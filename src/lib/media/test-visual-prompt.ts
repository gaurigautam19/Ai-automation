import { db } from "@/db";
import { drafts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { buildVisualPrompt } from "@/lib/media/visual-prompt-builder";

async function main() {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  const [draft] = await db
    .select()
    .from(drafts)
    .where(eq(drafts.id, 114))
    .limit(1);

  if (!draft) {
    throw new Error("Draft 114 not found.");
  }

  console.log("Draft title:", draft.title);

  const visual = await buildVisualPrompt({
    title: draft.title,
    hook: draft.hook || "",
    content: draft.content
  });

  console.log("----- GENERATED VISUAL CONCEPT -----");
  console.log(visual);
  console.log("------------------------------------");
  console.log("Visual prompt length:", visual.length);
  console.log("Image API called: false");
  console.log("Published: false");

  process.exit(0);
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Test failed"
  );
  process.exit(1);
});
