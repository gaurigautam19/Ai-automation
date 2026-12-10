import { db } from "@/db";
import { drafts } from "@/db/schema";
import { eq } from "drizzle-orm";

async function main() {
  const [draft] = await db
    .select({
      title: drafts.title,
      hook: drafts.hook,
      content: drafts.content
    })
    .from(drafts)
    .where(eq(drafts.id, 114))
    .limit(1);

  if (!draft) {
    throw new Error("Draft 114 not found.");
  }

  console.log(JSON.stringify(draft, null, 2));

  process.exit(0);
}

main().catch(() => {
  console.error("Draft inspection failed.");
  process.exit(1);
});
