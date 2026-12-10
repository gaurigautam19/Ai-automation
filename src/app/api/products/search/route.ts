import {
    NextRequest,
    NextResponse
} from "next/server";

import {
    verifyOwnerSession
} from "@/lib/owner-session";

import {
    searchDailusLive
} from "@/lib/connectors/dailus-search";

import {
    isShopifyAdminEnabled,
    searchDashboardCatalog
} from "@/lib/connectors/shopify-dashboard-catalog";

// SHOPIFY_ADMIN_SEARCH_API_V1

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest
) {

    if (!(await verifyOwnerSession())) {

        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    const query = (
        request.nextUrl.searchParams.get("q") || ""
    ).trim();

    if (
        query.length < 2 ||
        query.length > 100
    ) {

        return NextResponse.json(
            {
                error:
                    "Search must contain 2-100 characters"
            },
            { status: 400 }
        );
    }

    const page = Number(
        request.nextUrl.searchParams.get("page") || "1"
    );

    const pageSize = Number(
        request.nextUrl.searchParams.get("pageSize") || "30"
    );

    if (
        !Number.isSafeInteger(page) ||
        page < 1 ||
        page > 25000 ||
        !Number.isSafeInteger(pageSize) ||
        pageSize < 1 ||
        pageSize > 100
    ) {

        return NextResponse.json(
            {
                error:
                    "Invalid pagination parameters"
            },
            { status: 400 }
        );
    }

    try {

        if (isShopifyAdminEnabled()) {

            const result =
                await searchDashboardCatalog(
                    query,
                    page,
                    pageSize
                );

            console.log(
                "[SHOPIFY ADMIN SEARCH API V1]",
                {
                    query,
                    page,
                    count: result.products.length,
                    totalMatches: result.totalMatches
                }
            );

            return NextResponse.json(
                {
                    success: true,

                    source: "Dailus Retail",

                    catalogSource:
                        "LOCAL_SHOPIFY_CATALOG",

                    query,

                    count:
                        result.products.length,

                    products:
                        result.products,

                    totalMatches:
                        result.totalMatches,

                    totalPages:
                        result.totalPages,

                    page:
                        result.page,

                    pageSize:
                        result.pageSize,

                    catalogCompletedAt:
                        result.catalogCompletedAt,

                    catalogAgeMinutes:
                        result.catalogAgeMinutes
                },
                {
                    headers: {
                        "Cache-Control": "no-store"
                    }
                }
            );
        }

        const products =
            await searchDailusLive(query);

        return NextResponse.json(
            {
                success: true,
                source: "Dailus Retail",
                query,
                count: products.length,
                products
            },
            {
                headers: {
                    "Cache-Control": "no-store"
                }
            }
        );

    } catch {

        console.error(
            "[PRODUCT SEARCH] Catalog retrieval failed"
        );

        return NextResponse.json(
            {
                success: false,
                error:
                    "Product catalog search failed"
            },
            { status: 502 }
        );
    }
}