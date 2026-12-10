import fs from "node:fs";

const file = "src/app/api/multi-agent/route.ts";

let source = fs.readFileSync(file, "utf8");

function replaceOnce(before, after) {
    if (!source.includes(before)) {
        throw new Error("Expected source section not found: " + before);
    }

    source = source.replace(before, after);
}

replaceOnce(
    'export const runtime = "nodejs";',
    `
import {
    generateStyledCampaign,
    type CreativeStyle,
    type ContentType
} from "@/lib/media/styled-campaign-engine";

import { fetchDailusExactProduct } from "@/lib/connectors/dailus-exact-product";

import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 1800;

let campaignRunning = false;
`
);

replaceOnce(
    'const campaignBrief = createAutoProductCampaign(selectedProduct);',
    `
    const creativeStyle = body.creativeStyle || "AUTO";
    const contentType = body.contentType || "BOTH";

    if (
        !["AUTO", "BOLD_DRAMATIC", "SOFT_ELEGANT"]
            .includes(String(creativeStyle)) ||
        !["POST", "REEL", "BOTH"]
            .includes(String(contentType))
    ) {
        return NextResponse.json(
            { success: false, error: "Invalid creative settings" },
            { status: 400 }
        );
    }

    if (campaignRunning) {
        return NextResponse.json(
            { success: false, error: "A campaign is already running" },
            { status: 409 }
        );
    }

    campaignRunning = true;
`
);

replaceOnce(
    'const results = await runEightAgents(campaignBrief, selectedProduct);',
    `
    const verifiedProduct = await fetchDailusExactProduct(
        selectedProduct.productUrl,
        selectedProduct.id
    );

    if (!verifiedProduct || !verifiedProduct.images.length) {
        throw new Error("Live product verification failed");
    }

    const campaignBrief = (
        "Selection mode: OWNER_SELECTED\\n" +
        "Create a consumer-facing Instagram caption, hook, hashtags and CTA. " +
        "Do not invent product benefits, offers, prices or customer reviews.\\n" +
        createAutoProductCampaign(verifiedProduct)
    ).slice(0, 1200);

    const results = await runEightAgents(
        campaignBrief,
        verifiedProduct
    );

    const creative = await generateStyledCampaign(
        verifiedProduct,
        creativeStyle as CreativeStyle,
        contentType as ContentType
    );

    const content = results.find(
        item => item.department === "Content Engine"
    );

    if (!content) {
        throw new Error("Content Engine output missing");
    }

    const savedDraft = await db.transaction(async tx => {

        const [draft] = await tx.insert(drafts).values({
            slug: "campaign-" + randomUUID() + ".md",
            title: content.title,
            hook: content.hook,
            content: content.content,
            department: "Content Engine",
            channel: "Instagram",
            status: "Pending",
            riskNotes: content.riskNotes,
            complianceFlags: JSON.stringify(content.complianceFlags),
            requiresOwnerApproval: true,
            aiModel: content.model,
            seoScore: content.seoScore,
            createdAt: new Date()
        }).returning();

        if (!draft) {
            throw new Error("Campaign draft could not be saved");
        }

        if (creative.post) {
            await tx.insert(draftImages).values({
                draftId: draft.id,
                imageId: creative.post.id
            });
        }

        return draft;
    });
`
);

replaceOnce(
    `selectedProduct,
      results,
      workflowStatus: createWorkflowStatus(results),
      databaseWrites: false,`,
    `selectedProduct: verifiedProduct,
      results,
      creative: {
          style: creative.style,
          contentType: creative.contentType,
          post: creative.post ? {
              id: creative.post.id,
              imageUrl: creative.post.imageUrl
          } : null,
          reel: creative.reel ? {
              id: creative.reel.id,
              videoUrl: "/api/media/videos/" + creative.reel.id,
              duration: creative.reel.duration
          } : null
      },
      draftId: savedDraft.id,
      workflowStatus: createWorkflowStatus(results),
      databaseWrites: true,`
);

source = source.replace(
    '"Eight-agent workflow failed"',
    '"Campaign generation failed. Check the server terminal."'
);

source = source.replace(
    /(\{ status: 502 \}\s*\);\s*)\}\s*\}\s*$/,
    "$1} finally {\n campaignRunning = false;\n }\n}\n"
);

if (!source.includes("finally {\n campaignRunning = false;")) {
    throw new Error("Campaign cleanup could not be installed");
}

fs.writeFileSync(file, source, "utf8");

console.log("Campaign API integration completed.");
