const fs = require("fs");
const path = require("path");

async function main() {
  const envPath = path.join(__dirname, "..", ".env");
  const env = fs.readFileSync(envPath, "utf8");

  function getValue(key) {
    const match = env.match(
      new RegExp("^" + key + "=(.*)$", "m")
    );
    return match ? match[1].trim() : "";
  }

  if (getValue("PUBLISHING_ENABLED") !== "false") {
    throw new Error("Publishing must remain disabled.");
  }

  if (getValue("SCHEDULER_EXECUTION_ENABLED") !== "true") {
    throw new Error("Scheduler execution is disabled.");
  }

  const token = getValue("SCHEDULER_MANUAL_TOKEN");

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    throw new Error("Invalid scheduler token.");
  }

  const response = await fetch(
    "http://localhost:3000/api/scheduler/cron",
    {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({}),
      signal: AbortSignal.timeout(900000)
    }
  );

  console.log("Execution time:", new Date().toISOString());
  console.log("HTTP Status:", response.status);
  console.log("Scheduler response:", await response.text());

  if (!response.ok) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
