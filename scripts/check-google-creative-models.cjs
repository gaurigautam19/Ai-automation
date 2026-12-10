const fs = require("fs");

async function main() {
  const env = fs.readFileSync(".env", "utf8");

  const line = env.split(/\r?\n/)
    .find(line => line.startsWith("GOOGLE_API_KEY="));

  const key = line
    ? line.slice("GOOGLE_API_KEY=".length)
        .trim()
        .replace(/^["']|["']$/g, "")
    : "";

  if (!key) {
    throw new Error("Google API key not configured");
  }

  let pageToken = "";
  const models = [];

  do {
    const url = new URL(
      "https://generativelanguage.googleapis.com/v1beta/models"
    );

    url.searchParams.set("pageSize", "100");

    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const response = await fetch(url, {
      headers: {
        "x-goog-api-key": key
      },
      signal: AbortSignal.timeout(30000)
    });

    console.log("Google API HTTP:", response.status);

    if (!response.ok) {
      throw new Error(
        "Google API request failed: " + response.status
      );
    }

    const data = await response.json();

    models.push(...(data.models || []));

    pageToken = data.nextPageToken || "";

  } while (pageToken);

  console.log("\n=== IMAGE AND VIDEO MODELS ===");

  console.log(JSON.stringify(
    models.filter(m =>
      /image|imagen|veo|banana/i.test(m.name)
    ).map(m => ({
      name: m.name,
      displayName: m.displayName,
      methods: m.supportedGenerationMethods
    })),
    null,
    2
  ));

  console.log("\nGoogle model discovery completed.");
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
