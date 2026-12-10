const fs = require("fs");

const file = "src/lib/media/styled-campaign-engine.ts";

let source = fs.readFileSync(file, "utf8");

if (source.includes("return generateGeminiDirectedPost(")) {
    console.log("Gemini Post integration already installed.");
    process.exit(0);
}

const start = source.indexOf("async function buildPost(");

const end = source.indexOf(
    "async function buildReel(",
    start
);

if (start < 0 || end < 0) {
    throw new Error("Expected Post renderer not found");
}

fs.copyFileSync(
    file,
    file + ".before-gemini-post-" + Date.now() + ".bak"
);

source =
    source.slice(0, start) +

    `async function buildPost(
        product: Product,
        cutout: Buffer,
        style: ResolvedStyle
    ) {
        return generateGeminiDirectedPost(
            product,
            cutout,
            style
        );
    }

` +

    source.slice(end);

source =
    'import { generateGeminiDirectedPost } from "./gemini-directed-post";\n'
    + source;

fs.writeFileSync(file, source, "utf8");

console.log("GEMINI POST INTEGRATION COMPLETED");
console.log("Existing Reel engine preserved");
console.log("Dashboard Post generator upgraded");

