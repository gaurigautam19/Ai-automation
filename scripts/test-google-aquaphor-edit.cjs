const fs = require("fs");
const path = require("path");

async function main() {
  const env = fs.readFileSync(".env", "utf8");

  function read(key) {
    const line = env.split(/\r?\n/)
      .find(x => x.startsWith(key + "="));

    return line
      ? line.slice(key.length + 1)
          .trim()
          .replace(/^["']|["']$/g, "")
      : "";
  }

  if (read("PUBLISHING_ENABLED") !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  const key = read("GOOGLE_API_KEY");

  if (!key || key.startsWith("your_")) {
    throw new Error("Google API key missing.");
  }

  const model = "gemini-2.5-flash-image";

  const productImageUrl =
    "https://cdn.shopify.com/s/files/1/0853/0208/3897/files/aQUAPHORBBfastRelief_2.jpg?v=1752414213";

  console.log("Downloading original Aquaphor photograph...");

  const productResponse = await fetch(productImageUrl);

  if (!productResponse.ok) {
    throw new Error("Product image download failed.");
  }

  const mimeType =
    productResponse.headers.get("content-type") || "image/jpeg";

  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType.split(";")[0])) {
    throw new Error("Unsupported product image format.");
  }

  const productBuffer = Buffer.from(
    await productResponse.arrayBuffer()
  );

  if (productBuffer.length > 15 * 1024 * 1024) {
    throw new Error("Product photograph is too large.");
  }

  const prompt = `
Create a premium, photorealistic Instagram advertisement
using the supplied Aquaphor Baby Fast Relief Diaper Rash
Healing Paste 99g product photograph as the mandatory
product reference.

CRITICAL PRODUCT PRESERVATION:
Keep the exact original Aquaphor tube, complete upper
sealed edge, cap, proportions, colors, logo, label,
printed text and packaging details.

Do not crop, redesign, repaint, replace or invent any
part of the product packaging.

Create a beautiful, professionally art-directed
baby skincare advertising environment.

Use soft powder-blue and warm ivory tones, beautiful
natural studio lighting, subtle fabric textures,
tasteful baby-care-inspired elements and realistic
environmental shadows.

The product must sit naturally on a suitable surface.
Its lighting, perspective, scale and shadows must
match the environment.

Keep the product fully visible and prominent.

Create a premium commercial photography composition,
vertical 4:5 Instagram format.

Do not add fake product claims, prices, logos,
promotional badges or extra packaging.

The final result must look like one professionally
photographed advertising scene, not a product pasted
onto an unrelated background.
`;

  console.log("Sending product reference to Nano Banana 2...");
  console.log("Model:", model);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json"
      },
      signal: AbortSignal.timeout(240000),
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              inlineData: {
                mimeType: mimeType.split(";")[0],
                data: productBuffer.toString("base64")
              }
            },
            { text: prompt }
          ]
        }],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"],
          imageConfig: {
            aspectRatio: "4:5",
            
          }
        }
      })
    }
  );

  console.log("Google API HTTP:", response.status);

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error?.message || "Google image generation failed."
    );
  }

  const parts = result.candidates?.[0]?.content?.parts || [];

  const image = parts.find(
    p => p.inlineData?.data
  );

  if (!image) {
    throw new Error(
      "Google returned no image. Check model quota and safety feedback."
    );
  }

  const outputDir = path.join(
    process.cwd(), ".local-media", "images"
  );

  fs.mkdirSync(outputDir, { recursive: true });

  const extension =
    image.inlineData.mimeType === "image/jpeg" ? "jpg" : "png";

  const outputPath = path.join(
    outputDir,
    `google-aquaphor-${Date.now()}.${extension}`
  );

  fs.writeFileSync(
    outputPath,
    Buffer.from(image.inlineData.data, "base64"),
    { flag: "wx" }
  );

  console.log("\nGOOGLE PRODUCT ADVERTISEMENT SUCCESSFUL");
  console.log("Model:", model);
  console.log("Image:", outputPath);
  console.log("Published: false");
}

main().catch(error => {
  console.error("TEST FAILED:", error.message);
  process.exitCode = 1;
});

