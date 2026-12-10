const fs = require("fs");

const file = "src/lib/gemini-text.ts";

let source = fs.readFileSync(file, "utf8");

if (source.includes("async function geminiFetch(")) {
    console.log("Retry handling already installed.");
    process.exit(0);
}

const helper = `
async function geminiFetch(
    url: string,
    options: RequestInit
): Promise<Response> {

    const delays = [15000, 30000];

    for (let attempt = 0; attempt < 3; attempt++) {

        let response: Response;

        try {

            response = await fetch(url, {
                ...options,
                signal: AbortSignal.timeout(90000)
            });

        } catch (error) {

            console.warn(
                "[GEMINI] Network or timeout error. Attempt:",
                attempt + 1
            );

            if (attempt === 2) throw error;

            await new Promise<void>(
                resolve => setTimeout(resolve, delays[attempt])
            );

            continue;
        }

        if (response.ok) return response;

        const body = await response.clone().json()
            .catch(() => null);

        const message = String(
            body?.error?.message || "Unknown API error"
        );

        const zeroQuota =
            /limit:\\s*0\\b/i.test(message);

        const dailyQuota =
            /per day|daily quota/i.test(message);

        console.warn(
            "[GEMINI] HTTP:", response.status,
            "| Attempt:", attempt + 1,
            "| Zero quota:", zeroQuota,
            "| Daily quota:", dailyQuota
        );

        if (
            zeroQuota ||
            (response.status === 429 && dailyQuota) ||
            ![429, 500, 502, 503, 504].includes(response.status) ||
            attempt === 2
        ) {
            return response;
        }

        const retryHeader = response.headers.get("retry-after");

        const retrySeconds = Number(retryHeader || 0);

        if (retrySeconds > 60) return response;

        const delay = Math.max(
            delays[attempt],
            retrySeconds * 1000
        );

        console.log(
            "[GEMINI] Retrying after",
            delay / 1000,
            "seconds"
        );

        await new Promise<void>(
            resolve => setTimeout(resolve, delay)
        );
    }

    throw new Error("Gemini retry limit reached");
}

`;

const anchor = "export async function generateGeminiDraft(";

if (!source.includes(anchor)) {
    throw new Error("Gemini function not found");
}

if (!source.includes("const response = await fetch(")) {
    throw new Error("Expected Gemini request not found");
}

source = source.replace(
    "const response = await fetch(",
    "const response = await geminiFetch("
);

source = source.replace(anchor, helper + anchor);

fs.writeFileSync(file, source, "utf8");

console.log("Gemini retry handling installed successfully.");
