import { generateNvidiaImage } from "@/lib/media/nvidia-image";

async function main() {
  if (process.env.PUBLISHING_ENABLED !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  console.log("Testing NVIDIA with a basic landscape concept...");

  const result = await generateNvidiaImage(
    "A peaceful mountain landscape with green trees, a blue lake and natural morning sunlight. Professional landscape photography."
  );

  console.log("NVIDIA CONTROL TEST SUCCESSFUL");
  console.log("Model:", result.model);
  console.log("Image data received:", result.base64.length > 0);

  process.exit(0);
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Test failed"
  );
  process.exit(1);
});
