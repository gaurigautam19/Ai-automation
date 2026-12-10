// ADVERTISING_COPY_INTELLIGENCE_V82B1
// Shared, deterministic copy policy. No network calls or product-specific defaults.
// Literal source evidence is conservative, not proof of claim substantiation.
export type AdvertisingCopy = { headline: string; subheadline: string; cta: string };
const allowedCtas = new Set(["", "shop now", "discover more", "learn more"]);
const clean = (value: string) => value.replace(/\s+/gu, " ").trim();
const norm = (value: string) => clean(value.normalize("NFC")).toLowerCase();
const edge = /[\p{L}\p{N}\p{M}_+%\-]/u;
const wordPattern = /[\p{L}\p{N}\p{M}]+/gu;

function containsEvidence(copy: string, sources: string[]): boolean {
    const needle = norm(copy);
    if (!needle) return false;
    return sources.some(value => {
        const source = norm(value);
        let from = 0;
        while (from < source.length) {
            const i = source.indexOf(needle, from);
            if (i < 0) return false;
            const before = Array.from(source.slice(0, i)).pop() || "";
            const after = Array.from(source.slice(i + needle.length))[0] || "";
            if (!edge.test(before) && !edge.test(after)) return true;
            from = i + 1;
        }
        return false;
    });
}

function phraseIssue(value: string, sources: string[], maxChars: number, maxWords: number): string | null {
    if (typeof value !== "string" || !clean(value)) return "empty";
    if (/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value)) return "control characters";
    const words = norm(value).match(wordPattern) || [];
    if (clean(value).length > maxChars || words.length < 1 || words.length > maxWords) return "length outside supported range";
    for (let start = 0; start < words.length; start++) {
        for (let length = 1; start + 2 * length <= words.length; length++) {
            if (words.slice(start, start + length).join(" ") === words.slice(start + length, start + 2 * length).join(" ")) return "repeated phrase";
        }
    }
    if (!containsEvidence(value, sources)) return "no complete matching phrase in catalog evidence";
    return null;
}

export function assertAdvertisingCopy(copy: AdvertisingCopy, title: string, description = ""): void {
    const sources = [title, description];
    const headlineIssue = phraseIssue(copy.headline, sources, 140, 12);
    if (headlineIssue) throw new Error("Advertising headline rejected: " + headlineIssue);
    if (copy.subheadline.trim()) {
        const issue = phraseIssue(copy.subheadline, sources, 250, 24);
        if (issue) throw new Error("Advertising supporting copy rejected: " + issue);
        if (norm(copy.headline) === norm(copy.subheadline)) throw new Error("Advertising supporting copy duplicates headline");
    }
    if (!allowedCtas.has(norm(copy.cta))) throw new Error("Advertising CTA rejected: unsupported action");
}

// Try at most two alternatives generated in the SAME planning response.
// No hardcoded headline and no additional AI request. Optional invalid copy is omitted.
export function resolveAdvertisingCopy(copy: AdvertisingCopy, alternatives: unknown, title: string, description = ""): { copy: AdvertisingCopy; changes: string[] } {
    const sources = [title, description];
    const changes: string[] = [];
    const originalIssue = phraseIssue(copy.headline, sources, 140, 12);
    let headline = clean(copy.headline);
    if (originalIssue) {
        const candidates = Array.isArray(alternatives) ? alternatives.slice(0, 2) : [];

        const replacement = candidates.find(
            (candidate): candidate is string =>
                typeof candidate === "string" &&
                !phraseIssue(candidate, sources, 140, 12)
        );

        if (replacement !== undefined) {

            headline = clean(replacement);

            changes.push(
                "headline replaced with validated planned alternative"
            );

        } else {

                // COMPLETE_HEADLINE_RECOVERY_V5A
            // Preserve complete headlines without cutting title words.
            const completeTitle = clean(title);

            if (!phraseIssue(completeTitle, sources, 140, 12)) {
                headline = completeTitle;

                changes.push(
                    "Complete verified product title selected"
                );
            } else {
                throw new Error(
                    "Advertising copy preflight failed: " +
                    originalIssue +
                    "; no valid planned alternative or complete verified title."
                );
            }
        }
    }
    let subheadline = clean(copy.subheadline);
    if (subheadline && (phraseIssue(copy.subheadline, sources, 250, 24) || norm(subheadline) === norm(headline))) {
        subheadline = "";
        changes.push("invalid or duplicate optional supporting copy omitted");
    }
    let cta = clean(copy.cta);
    if (!allowedCtas.has(norm(cta))) {
        cta = "";
        changes.push("unsupported optional CTA omitted");
    }
    const validated = { headline, subheadline, cta };
    assertAdvertisingCopy(validated, title, description);
    return { copy: validated, changes };
}

