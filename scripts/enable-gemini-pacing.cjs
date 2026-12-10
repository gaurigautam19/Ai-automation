const fs = require("fs");

const file = "src/lib/run-eight-agents.ts";

let source = fs.readFileSync(file, "utf8");

const before =
    'process.env.AI_PROVIDER?.toLowerCase() === "openrouter"';

const after =
    '["openrouter", "google"].includes(process.env.AI_PROVIDER?.toLowerCase() || "")';

if (source.includes(after)) {
    console.log("Google pacing already enabled.");
    process.exit(0);
}

if (!source.includes(before)) {
    throw new Error("Expected pacing configuration not found");
}

source = source.replace(before, after);

fs.writeFileSync(file, source, "utf8");

console.log("Gemini inter-agent pacing enabled.");
