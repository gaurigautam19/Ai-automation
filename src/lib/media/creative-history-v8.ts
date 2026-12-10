import "server-only";
import path from "node:path";
import { mkdir, readdir, readFile, writeFile, stat, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { CreativeDesignPlan } from "./creative-design-planner";

const root = path.resolve(".local-media", "creative-history-v8");
type Entry = { productId: number; concept: string; environment: string; composition: string; support: string; palette: string[] };
async function recentFiles() {
    const names = (await readdir(root, { withFileTypes: true }).catch(() => []))
        .filter(e => e.isFile() && /^\d{13}-[a-f0-9-]+\.json$/.test(e.name))
        .map(e => e.name).sort().reverse();
    return names;
}
export async function readCreativeHistory(productId: number): Promise<string> {
    const entries: Entry[] = [];
    for (const name of (await recentFiles()).slice(0, 100)) {
        try {
            const file = path.join(root, name);
            if ((await stat(file)).size > 16000) continue;
            const e = JSON.parse(await readFile(file, "utf8")) as Entry;
            if (typeof e.concept === "string" && typeof e.environment === "string"
                && typeof e.composition === "string" && typeof e.support === "string"
                && Array.isArray(e.palette)) entries.push(e);
        } catch { /* A malformed history entry is not a creative instruction. */ }
    }
    const selected = [...entries.filter(e => e.productId === productId).slice(0, 3),
        ...entries.filter(e => e.productId !== productId).slice(0, 5)];
    return JSON.stringify(selected.map(e => ({
        sameProduct: e.productId === productId,
        concept: e.concept.slice(0, 160),
        environment: e.environment.slice(0, 260),
        composition: e.composition.slice(0, 160),
        support: e.support.slice(0, 120),
        palette: e.palette.slice(0, 8)
    })));
}
export async function recordCreativeAttempt(productId: number, plan: CreativeDesignPlan) {
    await mkdir(root, { recursive: true });
    const entry: Entry = {
        productId, concept: plan.concept.slice(0, 500),
        environment: plan.backgroundPrompt.slice(0, 1700),
        composition: plan.composition.slice(0, 500),
        support: plan.product.supportDescription.slice(0, 500), palette: plan.palette
    };
    await writeFile(path.join(root, `${Date.now()}-${randomUUID()}.json`),
        JSON.stringify(entry), { encoding: "utf8", flag: "wx" });
    for (const name of (await recentFiles()).slice(100)) {
        await unlink(path.join(root, name)).catch(() => undefined);
    }
}
