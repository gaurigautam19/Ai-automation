const fs = require("fs");

const agentFile = "src/lib/run-eight-agents.ts";
const apiFile = "src/app/api/multi-agent/route.ts";
const uiFile = "src/components/MultiAgentPanel.tsx";

const files = [agentFile, apiFile, uiFile];

const stamp = Date.now();

for (const file of files) {
    if (!fs.existsSync(file)) {
        throw new Error("Missing file: " + file);
    }
}

let agents = fs.readFileSync(agentFile, "utf8");
let api = fs.readFileSync(apiFile, "utf8");
let ui = fs.readFileSync(uiFile, "utf8");

function replaceRequired(source, before, after) {
    if (!source.includes(before)) {
        throw new Error("Required source section missing: " + before);
    }

    return source.replace(before, after);
}

// FIX 1: Activate local operational departments.

if (!agents.includes("[LOCAL DEPARTMENT PLAN]")) {
    throw new Error("Local department plans missing");
}

agents = agents.replace(
    /&&\s*scenario\.includes\("Selection mode:"\)/g,
    ""
);

if (agents.includes('scenario.includes("Selection mode:")')) {
    throw new Error("Local department condition fix failed");
}

// FIX 2: Restore creative API imports.

api = replaceRequired(
    api,
    'export const runtime = "nodejs";',
    `
import { generateStyledCampaign } from "@/lib/media/styled-campaign-engine";
import { fetchDailusExactProduct } from "@/lib/connectors/dailus-exact-product";
import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 1800;

let campaignRunning = false;
`
);

// FIX 3: Replace the old text-only execution.

const start = api.indexOf(
    "const campaignBrief = createAutoProductCampaign(selectedProduct);"
);

if (start < 0) {
    throw new Error("Old campaign API execution section not found");
}

api = api.slice(0, start) + `
    const style = body.creativeStyle ?? "AUTO";
    const format = body.contentType ?? "BOTH";

    if (
        style !== "AUTO" &&
        style !== "BOLD_DRAMATIC" &&
        style !== "SOFT_ELEGANT"
    ) {
        return NextResponse.json(
            { success: false, error: "Invalid creative style" },
            { status: 400 }
        );
    }

    if (
        format !== "POST" &&
        format !== "REEL" &&
        format !== "BOTH"
    ) {
        return NextResponse.json(
            { success: false, error: "Invalid content format" },
            { status: 400 }
        );
    }

    if (campaignRunning) {
        return NextResponse.json(
            { success: false, error: "A campaign is already running." },
            { status: 409 }
        );
    }

    campaignRunning = true;

    try {

        console.log("[CAMPAIGN] Verifying live product");

        const verifiedProduct = await fetchDailusExactProduct(
            selectedProduct.productUrl,
            selectedProduct.id
        );

        if (!verifiedProduct || !verifiedProduct.images.length) {
            throw new Error("Live product verification failed");
        }

        type MediaResult = Awaited<
            ReturnType<typeof generateStyledCampaign>
        >;

        let post: MediaResult["post"] = null;
        let reel: MediaResult["reel"] = null;

        let resolvedStyle: string = String(style);

        const warnings: string[] = [];

        // Render media independently of the text provider.

        if (format !== "REEL") {

            try {

                console.log("[CAMPAIGN] Rendering Instagram Post");

                const generated = await generateStyledCampaign(
                    verifiedProduct,
                    style,
                    "POST"
                );

                post = generated.post;
                resolvedStyle = generated.style;

            } catch {

                warnings.push("Post rendering failed.");
                console.error("[CAMPAIGN] Post rendering failed");

            }
        }

        if (format !== "POST") {

            try {

                console.log("[CAMPAIGN] Rendering Instagram Reel");

                const generated = await generateStyledCampaign(
                    verifiedProduct,
                    style,
                    "REEL"
                );

                reel = generated.reel;
                resolvedStyle = generated.style;

            } catch {

                warnings.push("Reel rendering failed.");
                console.error("[CAMPAIGN] Reel rendering failed");

            }
        }

        if (!post && !reel) {
            throw new Error("No creative media could be generated");
        }

        console.log("[CAMPAIGN] Media generation completed");

        // Marketing generation is now a separate stage.

        let results: Awaited<
            ReturnType<typeof runEightAgents>
        > = [];

        let failedDepartment: string | undefined;
        let marketingComplete = false;

        const campaignBrief = (
            "Selection mode: OWNER_SELECTED\\n" +
            "Creative style: " + resolvedStyle + "\\n" +
            "Content format: " + format + "\\n" +
            "Write a consumer-facing Instagram caption, hook, " +
            "hashtags and CTA. Use only supplied product facts. " +
            "Do not invent claims, prices, offers or reviews.\\n" +
            createAutoProductCampaign(verifiedProduct)
        ).slice(0, 1200);

        try {

            console.log("[CAMPAIGN] Starting marketing workflow");

            results = await runEightAgents(
                campaignBrief,
                verifiedProduct
            );

            marketingComplete = true;

        } catch (error: unknown) {

            if (error instanceof EightAgentWorkflowError) {
                results = error.results;
                failedDepartment = error.failedDepartment;
            }

            warnings.push(
                "AI marketing workflow incomplete. Generated media is still available."
            );

            console.warn(
                "[CAMPAIGN] AI workflow incomplete; media preserved"
            );
        }

        let draftId: number | undefined;

        const content = results.find(
            item => item.department === "Content Engine"
        );

        // Save only a completed marketing campaign with a Post.
        // Reel approval attachment requires a separate storage upgrade.

        if (post && content && marketingComplete) {

            try {

                draftId = await db.transaction(async tx => {

                    const [draft] = await tx.insert(drafts).values({

                        slug: "campaign-" + randomUUID() + ".md",
                        title: content.title,
                        hook: content.hook,
                        content: content.content,
                        department: "Content Engine",
                        channel: "Instagram",
                        status: "Pending",

                        riskNotes: content.riskNotes,

                        complianceFlags: JSON.stringify(
                            content.complianceFlags
                        ),

                        requiresOwnerApproval: true,
                        aiModel: content.model,
                        seoScore: content.seoScore,
                        createdAt: new Date()

                    }).returning();

                    if (!draft) {
                        throw new Error("Draft storage failed");
                    }

                    await tx.insert(draftImages).values({
                        draftId: draft.id,
                        imageId: post!.id
                    });

                    return draft.id;
                });

                console.log("[CAMPAIGN] Saved draft:", draftId);

            } catch {

                warnings.push(
                    "Approval Queue save failed. Media remains available for download."
                );

                console.error("[CAMPAIGN] Draft storage failed");
            }
        }

        if (reel) {
            warnings.push(
                "Reel available for preview and download. Permanent Reel approval attachment is pending."
            );
        }

        if (!draftId) {
            warnings.push(
                "No new Approval Queue draft was saved."
            );
        }

        return NextResponse.json({

            success: true,
            marketingComplete,
            warnings,
            selectedProduct: verifiedProduct,

            completedDepartments: results.length,
            results,
            failedDepartment,

            workflowStatus: createWorkflowStatus(
                results,
                failedDepartment
            ),

            creative: {

                style: resolvedStyle,
                contentType: format,

                post: post ? {
                    id: post.id,
                    imageUrl: post.imageUrl
                } : null,

                reel: reel ? {
                    id: reel.id,
                    videoUrl: "/api/media/videos/" + reel.id,
                    duration: reel.duration
                } : null
            },

            draftId,

            databaseWrites: Boolean(draftId),
            automaticPublishing: false,
            requiresOwnerApproval: true

        });

    } catch (error: unknown) {

        console.error("[CAMPAIGN] Execution failed");

        return NextResponse.json({
            success: false,
            error: "Campaign generation failed. Check the server terminal.",
            automaticPublishing: false,
            requiresOwnerApproval: true
        }, { status: 502 });

    } finally {

        campaignRunning = false;

    }
}
`;

// FIX 4: Correct dashboard status messages.

ui = replaceRequired(
    ui,
    "type WorkflowResponse = {",
    `type WorkflowResponse = {
    marketingComplete?: boolean;
    warnings?: string[];
`
);

ui = replaceRequired(
    ui,
    "Draft #{response.draftId} saved for owner review.",
    `{response.draftId
        ? "Draft #" + response.draftId + " saved for owner review."
        : "Media generated. Approval Queue draft not saved."}`
);

ui = replaceRequired(
    ui,
    "{response?.success && response.creative && (",
    `
{response?.warnings?.map((warning, index) => (
    <p
        key={index}
        role="status"
        className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm"
    >
        {warning}
    </p>
))}

{response?.success && response.creative && (
`
);

ui = replaceRequired(
    ui,
    '"Running workflow..."',
    '"Campaign processing..."'
);

// Preserve backups before writing any changes.

for (const file of files) {
    fs.copyFileSync(file, file + ".before-reliability-" + stamp + ".bak");
}

fs.writeFileSync(agentFile, agents, "utf8");
fs.writeFileSync(apiFile, api, "utf8");
fs.writeFileSync(uiFile, ui, "utf8");

console.log("CAMPAIGN RELIABILITY UPGRADE INSTALLED");
console.log("Four local departments activated");
console.log("Independent Post and Reel rendering enabled");
console.log("Media preserved if AI marketing fails");
console.log("Post approval storage restored");
console.log("Automatic publishing remains disabled");

