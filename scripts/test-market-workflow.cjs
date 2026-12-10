const fs = require("fs");

async function main() {
  const env = fs.readFileSync(".env", "utf8");

  function read(key) {
    const line = env.split(/\r?\n/)
      .find(line => line.startsWith(key + "="));

    return line
      ? line.slice(key.length + 1)
          .trim()
          .replace(/^["']|["']$/g, "")
      : "";
  }

  if (read("PUBLISHING_ENABLED") !== "false") {
    throw new Error("Publishing must remain disabled");
  }

  if (read("SCHEDULER_EXECUTION_ENABLED") !== "true") {
    throw new Error("Scheduler execution is disabled");
  }

  const token = read("SCHEDULER_MANUAL_TOKEN");

  if (!token) {
    throw new Error("Scheduler token missing");
  }

  console.log("Starting market-driven Instagram workflow...");

  const response = await fetch(
    "http://localhost:3000/api/scheduler/cron?frequency=daily",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(900000)
    }
  );

  const result = await response.json();

  console.log("HTTP status:", response.status);
  console.log(JSON.stringify(result, null, 2));

  if (result.status === "AlreadyExists") {
    console.log("Today's daily run already exists.");
    process.exitCode = 2;
    return;
  }

  process.exitCode =
    response.ok && result.success ? 0 : 1;
}

main().catch(() => {
  console.error("Workflow request failed.");
  process.exitCode = 1;
});
