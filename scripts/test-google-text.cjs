async function main() {

    const key = process.env.GOOGLE_API_KEY;

    if (!key) {
        throw new Error("Google API key missing");
    }

    const models = [
        "gemini-3.5-flash-lite",
        "gemini-3.8-flash"
    ];

    let workingModel = null;

    for (const model of models) {

        console.log("\n================================");
        console.log("Testing:", model);
        console.log("================================");

        try {

            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
                {
                    method: "POST",
                    headers: {
                        "x-goog-api-key": key,
                        "Content-Type": "application/json"
                    },
                    signal: AbortSignal.timeout(45000),
                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: "Create a short Instagram marketing caption for Aquaphor Baby Healing Paste. Reply in English."
                            }]
                        }],
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 256
                        }
                    })
                }
            );

            const data = await response.json();

            console.log("HTTP:", response.status);

            if (response.ok) {

                console.log("SUCCESS!");
                console.log(
                    data.candidates?.[0]?.content?.parts
                        ?.map(p => p.text || "")
                        .join("")
                );

                workingModel = model;
                break;

            } else {

                console.log(
                    String(data.error?.message || "Unknown error")
                        .slice(0, 1200)
                );
            }

        } catch (error) {

            console.log("ERROR:", error.message);

        }
    }

    if (workingModel) {
        console.log("\nWORKING GOOGLE MODEL:", workingModel);
        console.log("Google text generation is available.");
    } else {
        console.log("\nNo tested Google model is currently working.");
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
