// CREATIVE_DIAGNOSTICS_V1
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

type Trace = { runId: string; productId: number; next: number };
const traces = new AsyncLocalStorage<Trace>();
const enabled = () => process.env.CREATIVE_DEBUG_ENABLED === "true";
function log(event: Record<string, unknown>) {
    if (!enabled()) return;
    const trace = traces.getStore();
    console.log("[CREATIVE TRACE V1] " + JSON.stringify({
        runId: trace?.runId ?? "unscoped", productId: trace?.productId, ...event
    }));
}
export async function runCreativeTrace<T>(productId: number, work: () => Promise<T>): Promise<T> {
    if (!enabled()) return work();
    return traces.run({ runId: randomUUID(), productId, next: 0 }, () => traceCreativeStage("post.total", work));
}
export async function traceCreativeStage<T>(stage: string, work: () => Promise<T>): Promise<T> {
    if (!enabled()) return work();
    const trace = traces.getStore();
    const span = trace ? ++trace.next : 0;
    const start = performance.now();
    log({ stage, span, status: "START" });
    try {
        const result = await work();
        log({ stage, span, status: "OK", elapsedMs: Math.round(performance.now() - start) });
        return result;
    } catch (error) {
        log({ stage, span, status: "ERROR", elapsedMs: Math.round(performance.now() - start) });
        throw error;
    }
}
// Report only known numeric values and field failures, never raw prompts or credentials.
export function describeLayoutIssues(value: unknown): { issues: string[]; numbers: Record<string, number> } {
    const issues: string[] = [];
    const numbers: Record<string, number> = {};
    const object = (v: unknown): Record<string, unknown> | undefined => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : undefined;
    const layout = object(value);
    if (!layout) return { issues: ["layout missing or invalid"], numbers };
    const region = object(layout.copyRegion);
    const check = (v: unknown, name: string, min: number, max: number) => {
        if (typeof v !== "number" || !Number.isFinite(v)) { issues.push(name + " must be a finite number"); return; }
        numbers[name] = v;
        if (v < min || v > max) issues.push(name + " outside [" + min + ", " + max + "]");
    };
    if (!['FRONTAL','OBLIQUE','TOP_DOWN'].includes(typeof layout.cameraView === 'string' ? layout.cameraView : '')) issues.push('cameraView invalid');
    if (!region) issues.push('copyRegion missing or invalid');
    else {
        check(region.x,'x',0.03,0.92); check(region.y,'y',0.03,0.92);
        check(region.width,'width',0.18,0.90); check(region.height,'height',0.12,0.84);
        if (numbers.x + numbers.width > 0.97) issues.push('right boundary exceeds 0.97');
        if (numbers.y + numbers.height > 0.97) issues.push('bottom boundary exceeds 0.97');
    }
    check(layout.headlineSize,'headlineSize',0.032,0.10);
    check(layout.supportingSize,'supportingSize',0.023,0.055);
    if (numbers.supportingSize >= numbers.headlineSize) issues.push('supportingSize must be smaller than headlineSize');
    if (typeof layout.salesRationale !== 'string' || !layout.salesRationale.trim() || layout.salesRationale.length > 1000) issues.push('salesRationale missing or invalid length');
    return { issues, numbers };
}
export function logRejectedLayout(value: unknown): void {
    log({ stage: "layout.preflight", status: "REJECTED", ...describeLayoutIssues(value) });
}
