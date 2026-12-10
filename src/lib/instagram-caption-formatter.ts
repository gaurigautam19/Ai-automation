import "server-only";

const STORE_URL = "https://dailusretail.com/";

export function formatInstagramCaption(
    rawCaption: string,
    verifiedProductUrl: string
): string {

    const product = new URL(verifiedProductUrl);

    if (
        product.origin !== "https://dailusretail.com" ||
        !/^\/products\/[a-zA-Z0-9-]+\/?$/.test(product.pathname)
    ) {
        throw new Error("Invalid verified product URL");
    }

    const productUrl = product.origin + product.pathname;

    let body = rawCaption
        .replace(/\r\n?/g, "\n")
        .replace(/\*\*/g, "")
        .replace(
            /^\s*(?:Caption|Hook|CTA|Hashtags|Call to action)\s*:\s*/gim,
            ""
        );

    // Remove generated URLs and insert verified URLs below.

    body = body.replace(/https?:\/\/[^\s<>"']+/gi, "");

    // Extract and deduplicate hashtags.

    const extracted =
        body.match(/#[\p{L}\p{N}_]+/gu) || [];

    const hashtags = new Map<string, string>();

    for (const hashtag of extracted) {
        hashtags.set(hashtag.toLowerCase(), hashtag);
    }

    hashtags.set("#dailusretail", "#DailusRetail");

    body = body.replace(/#[\p{L}\p{N}_]+/gu, "");

    // Clean empty link labels and formatting artifacts.

    body = body
        .replace(
            /^\s*(?:🛍️|🌐|🔗|👉)?\s*(?:Shop now|Shop this product|Product link|Visit our website|Website|Explore our store)\s*:?\s*$/gim,
            ""
        )
        .replace(/[ \t]+$/gm, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    if (!body) {
        throw new Error("Instagram caption body is empty");
    }

    const caption = [
        body,
        "🛍️ Shop this product:\n" + productUrl,
        "🌐 Explore our store:\n" + STORE_URL,
        Array.from(hashtags.values()).join(" ")
    ].join("\n\n");

    if (caption.length > 2200) {
        throw new Error(
            "Formatted Instagram caption exceeds 2200 characters"
        );
    }

    return caption;
}