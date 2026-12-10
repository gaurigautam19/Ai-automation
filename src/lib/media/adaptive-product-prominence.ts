// ADAPTIVE_PRODUCT_PROMINENCE_V1
export type PlannedProminence = {
    prominence: number;
    centerX: number;
    centerY: number;
    supportMode: "UPRIGHT" | "SUPPORTED" | "FLAT_LAY";
    copyRegion?: { x: number; y: number; width: number; height: number };
};

// A target is a normalized longest dimension, not canvas area.
// Sharp fits inside this box without changing the source aspect ratio.
export function fitProminenceBox(safeWidth: number, safeHeight: number, width: number, height: number, target: number) {
    if (![safeWidth, safeHeight, width, height, target].every(Number.isFinite) ||
        Math.min(safeWidth, safeHeight, width, height) <= 0 || target < 0.12 || target > 0.92) {
        throw new Error("Invalid planned prominence geometry");
    }
    return {
        width: Math.max(1, Math.floor(Math.min(safeWidth, width * target))),
        height: Math.max(1, Math.floor(Math.min(safeHeight, height * target)))
    };
}
