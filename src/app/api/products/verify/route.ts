// SHOPIFY_ADMIN_VERIFY_API_V1

import {
    isShopifyAdminEnabled,
    verifyDashboardCatalogProduct
} from "@/lib/connectors/shopify-dashboard-catalog";

import { NextRequest, NextResponse } from "next/server";
import { verifyOwnerSession } from "@/lib/owner-session";
import { verifyDailusProduct } from "@/lib/connectors/verify-dailus-product";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!(await verifyOwnerSession())) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  if (
    process.env.NODE_ENV !== "development" ||
    process.env.PUBLISHING_ENABLED !== "false"
  ) {
    return NextResponse.json(
      { success: false, error: "Local testing only; publishing must be disabled" },
      { status: 403 }
    );
  }

  let selection: unknown;

  try {
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !("productSelection" in body)
    ) {
      return NextResponse.json(
        { success: false, error: "Product selection required" },
        { status: 400 }
      );
    }

    selection = body.productSelection;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON" },
      { status: 400 }
    );
  }

  try {
    const product = isShopifyAdminEnabled()
      ? await verifyDashboardCatalogProduct(selection)
      : await verifyDailusProduct(selection);

    return NextResponse.json({
      success: true,
      verified: true,
      source: "Dailus Retail",
      product,
      aiExecuted: false,
      databaseWrites: false,
      automaticPublishing: false,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unknown verification error";

    console.error("[DAILUS_VERIFY_DIAGNOSTIC]", {
      message,
      errorName: error instanceof Error ? error.name : "Unknown",
    });

    const unavailable =
      /rate limit|HTTP 429|HTTP 5\d\d|fetch failed|timeout|abort/i.test(message);

    return NextResponse.json(
      {
        success: false,
        verified: false,
        error: unavailable
          ? "Dailus Retail temporarily unavailable or rate-limited."
          : "Exact product verification failed.",
        aiExecuted: false,
        databaseWrites: false,
        automaticPublishing: false,
      },
      { status: unavailable ? 503 : 400 }
    );
  }
}