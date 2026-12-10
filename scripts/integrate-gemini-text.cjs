const fs = require("fs");

const file = "src/lib/ai.ts";
let source = fs.readFileSync(file, "utf8");

if (source.includes('import { generateGeminiDraft }')) {
    console.log("Gemini integration already installed.");
    process.exit(0);
}

const anchor =
    'export async function generateDraft(input: DraftInput) {';

if (!source.includes(anchor)) {
    throw new Error("Expected AI function not found.");
}

source =
    'import { generateGeminiDraft } from "@/lib/gemini-text";\n' +
    source;

source = source.replace(
    anchor,
    anchor + `
    if (process.env.AI_PROVIDER?.toLowerCase() === "google") {
        return await generateGeminiDraft(input);
    }
`
);

fs.writeFileSync(file, source, "utf8");

console.log("Gemini integrated into the AI system.");
