import { generateAutomaticDraftImage } from "./automatic-draft-image";

async function main() {
  console.log("Starting automatic image generation test...");

  const result = await generateAutomaticDraftImage({
    title: "Daily skincare essentials",
    hook: "Make skincare part of your everyday routine",
    content:
      "Create a clean lifestyle image showing a simple skincare routine, neutral packaging, natural daylight and an elegant bathroom setting."
  });

  console.log(JSON.stringify(result, null, 2));
}

main().catch(() => {
  console.error("Automatic image generation test failed.");
  process.exitCode = 1;
});
