// SHOPIFY_ADMIN_CAMPAIGN_API_V1

import {
    isShopifyAdminEnabled,
    verifyDashboardCatalogProduct
} from "@/lib/connectors/shopify-dashboard-catalog";

import {
    extractShopifyProductHandle
} from "@/lib/connectors/shopify-product-identity";

import { formatInstagramCaption } from "@/lib/instagram-caption-formatter";
import { draftVideos } from "@/db/schema";

import { NextRequest, NextResponse } from "next/server";

import {
  EIGHT_DEPARTMENTS,
  EightAgentWorkflowError,
  runEightAgents,
} from "@/lib/run-eight-agents";

import type { CatalogProduct } from "@/lib/connectors/dailus-retail";
import { verifyOwnerSession } from "@/lib/owner-session";
import { createAutoProductCampaign } from "@/lib/auto-product-campaign";


import { generateStyledCampaign } from "@/lib/media/styled-campaign-engine";
import { fetchDailusExactProduct } from "@/lib/connectors/dailus-exact-product";
import { db } from "@/db";
import { drafts, draftImages } from "@/db/schema";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 1800;

let campaignRunning = false;


const departments = [...EIGHT_DEPARTMENTS];

function localRequestAllowed(req: NextRequest): boolean {
  const host = req.headers.get("host") || "";

  // Local development hosts only.
  if (!/^(localhost|127\.0\.0\.1):\d+$/.test(host)) {
    return false;
  }

  // Browser requests must come from the same local origin.
  const origin = req.headers.get("origin");

  if (origin) {
    try {
      const parsed = new URL(origin);

      if (
        parsed.protocol !== "http:" ||
        parsed.host !== host
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

function createWorkflowStatus(
  results: { department: string }[],
  failedDepartment?: string
) {
  return departments.map((department) => {
    const completed = results.some(
      (result) => result.department === department
    );

    return {
      department,
      status: completed
        ? "completed"
        : department === failedDepartment
        ? "failed"
        : "not_started",
    };
  });
}

export async function GET() {
  return NextResponse.json({
    name: "Eight-Agent Multi-Agent Coordinator",
    status: "ready-for-manual-testing",
    departments,
    executionOrder: departments.map(
      (department, index) => ({
        step: index + 1,
        department,
      })
    ),
    requiresOwnerApproval: true,
    automaticPublishing: false,
    automaticExecution: false,
    databaseWrites: false,
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Local development only" },
      { status: 403 }
    );
  }

  if (!localRequestAllowed(req)) {
    return NextResponse.json(
      { error: "Only same-origin local requests are allowed" },
      { status: 403 }
    );
  }

  if (process.env.PUBLISHING_ENABLED !== "false") {
    return NextResponse.json(
      { error: "Publishing must be disabled" },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;

  try {
    body = await req.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      throw new Error("Invalid request body");
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request" },
      { status: 400 }
    );
  }

  if (body.confirm !== "RUN_LOCAL_MULTI_AGENT_TEST") {
    return NextResponse.json(
      { error: "Explicit test confirmation required" },
      { status: 403 }
    );
  }

  if (body.productSelection == null) {
    return NextResponse.json(
      {
        success: false,
        error: "Select a Dailus Retail product before generating a campaign.",
        databaseWrites: false,
        automaticPublishing: false,
        requiresOwnerApproval: true,
      },
      { status: 400 }
    );
  }
  const input = body.productSelection;

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return NextResponse.json(
      { success: false, error: "Product selection required." },
      { status: 400 }
    );
  }

  const raw = input as Record<string, unknown>;

  let productUrl: URL;

  try {
    if (typeof raw.productUrl !== "string") {
      throw new Error("Invalid product URL");
    }

    productUrl = new URL(raw.productUrl);

    if (
      productUrl.origin !== "https://dailusretail.com" ||
      !extractShopifyProductHandle(productUrl.href)
    ) {
      throw new Error("Invalid product URL");
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid selected product URL." },
      { status: 400 }
    );
  }

  if (
    typeof raw.id !== "number" ||
    !Number.isSafeInteger(raw.id) ||
    raw.id <= 0 ||
    typeof raw.title !== "string" ||
    !raw.title.trim() ||
    raw.title.length > 300 ||
    typeof raw.vendor !== "string" ||
    raw.vendor.length > 200 ||
    typeof raw.description !== "string" ||
    raw.description.length > 1500 ||
    !Array.isArray(raw.images) ||
    raw.images.length > 10 ||
    !Array.isArray(raw.variants) ||
    raw.variants.length > 20
  ) {
    return NextResponse.json(
      { success: false, error: "Selected product data is invalid." },
      { status: 400 }
    );
  }

  const images = raw.images.filter(
    (image): image is string => {
      if (typeof image !== "string" || image.length > 2048) {
        return false;
      }

      try {
        const url = new URL(image);
        return (
          url.protocol === "https:" &&
          url.hostname === "cdn.shopify.com"
        );
      } catch {
        return false;
      }
    }
  );

  const variants = raw.variants.flatMap((variant) => {
    if (!variant || typeof variant !== "object" || Array.isArray(variant)) {
      return [];
    }

    const item = variant as Record<string, unknown>;

    if (
      typeof item.title !== "string" ||
      item.title.length > 200 ||
      (item.price !== null &&
        typeof item.price !== "string")
    ) {
      return [];
    }

    return [{
      title: item.title,
      price: item.price as string | null,
    }];
  });

  const selectedProduct: CatalogProduct = {
    id: raw.id,
    title: raw.title.trim(),
    vendor: raw.vendor,
    description: raw.description,
    productUrl: productUrl.href,
    images,
    variants,
  };

  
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

        const verifiedProduct = isShopifyAdminEnabled()
            ? await verifyDashboardCatalogProduct(
                selectedProduct
            )
            : await fetchDailusExactProduct(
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

            } catch (error) {

                warnings.push("Post rendering failed.");

                const reason = error instanceof Error
                    ? error.message
                    : "Unknown rendering error";

                console.error(
                    "[CAMPAIGN] Post rendering failed:",
                    reason.replace(/https?:\/\/\S+/gi, "[URL removed]").slice(0, 350)
                );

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

            } catch (error) { warnings.push("Reel rendering failed. Check server diagnostics."); console.error("[CAMPAIGN] Reel rendering failed:", error instanceof Error ? error.message : "Unknown rendering error"); }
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
            "Selection mode: OWNER_SELECTED\n" +
            "Creative style: " + resolvedStyle + "\n" +
            "Content format: " + format + "\n" +
            "Write a consumer-facing Instagram caption, hook, " +
            "hashtags and CTA. Use only supplied product facts. " +
            "Do not invent claims, prices, offers or reviews.\n" +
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
                        content: formatInstagramCaption(content.content, verifiedProduct.productUrl),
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

        let reelDraftId: number | undefined; if (reel && content && marketingComplete) { try { reelDraftId = await db.transaction(async tx => { const [draft] = await tx.insert(drafts).values({ slug: "campaign-reel-" + randomUUID() + ".md", title: content.title + " - Reel", hook: content.hook, content: formatInstagramCaption(content.content, verifiedProduct.productUrl), department: "Content Engine", channel: "Instagram", status: "Pending", riskNotes: content.riskNotes, complianceFlags: JSON.stringify(content.complianceFlags), requiresOwnerApproval: true, aiModel: content.model, seoScore: content.seoScore, createdAt: new Date() }).returning(); if (!draft) { throw new Error("Reel draft storage failed"); } await tx.insert(draftVideos).values({ draftId: draft.id, videoId: reel!.id }); return draft.id; }); console.log("[CAMPAIGN] Saved Reel draft:", reelDraftId); } catch (error) { warnings.push("Reel approval storage failed. Video remains available for download."); console.error("[CAMPAIGN] Reel draft storage failed", error); } }

        if (!draftId && !reelDraftId) {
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

            draftId: draftId ?? reelDraftId,
            reelDraftId,

            databaseWrites: Boolean(draftId || reelDraftId),
            automaticPublishing: false,
            requiresOwnerApproval: true

        });

    } catch (error: unknown) {

        // CAMPAIGN_ERROR_INTELLIGENCE_V1

        const failureReason =
            error instanceof Error
                ? error.message
                : "Unknown campaign error";

        if (
            /Shopify/i.test(failureReason) &&
            /429|rate.limit|cooldown/i.test(failureReason)
        ) {

            console.warn(
                "[CAMPAIGN] Shopify product verification temporarily unavailable"
            );

            return NextResponse.json({
                success: false,
                error: "Shopify temporarily rate-limited the product request. Please allow the cooldown to expire before trying again.",
                automaticPublishing: false,
                requiresOwnerApproval: true
            }, {
                status: 429
            });
        }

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




