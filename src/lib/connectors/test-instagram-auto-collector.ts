import { collectInstagramSignals } from "./instagram-auto-collector";

async function main() {
  const result = await collectInstagramSignals();

  console.log(
    JSON.stringify(
      {
        success: result.success,
        platform: result.platform,
        collectedAt: result.collectedAt,
        signalsFound: result.signalsFound,
        imported: result.imported,
        duplicatesSkipped: result.duplicatesSkipped,
        aiTriggered: result.aiTriggered,
        published: result.published,
      },
      null,
      2
    )
  );
}

main()
  .then(() => process.exit(0))
  .catch(() => {
    console.error("Instagram collector test failed.");
    process.exit(1);
  });
