import type { QualityReport } from "./creative-quality-inspector";

export type CorrectionRoute = "NONE" | "HOLD" | "TYPOGRAPHY" | "WATERMARK" | "PRODUCT_INTEGRATION" | "BACKGROUND";

// Fail closed. Scores alone cannot identify the defective component.
export function chooseCorrectionRoute(report: QualityReport, backgroundUsed: boolean): CorrectionRoute {
    if (!report.packagingPreserved || !report.correctProduct || !report.perspectiveCompatible) return "HOLD";
    if (report.decision === "PASS") return "NONE";
    if (report.decision !== "CORRECT") return "HOLD";
    const physical = !report.physicalSupportValid || !report.contactShadowValid || !report.lightingCompatible ||
        report.scores.productPlacement < 85 || report.scores.naturalShadows < 85 || report.scores.lightingConsistency < 85;
    const background = report.scores.backgroundRelevance < 85;
    const objects = report.scores.watermarkAndObjects < 85;
    const composition = report.scores.composition < 85;
    switch (report.correctionTarget) {
        case "TYPOGRAPHY": return !physical && !background && !objects && composition ? "TYPOGRAPHY" : "HOLD";
        case "WATERMARK": return !physical && !background && (objects || composition) ? "WATERMARK" : "HOLD";
        case "PRODUCT_INTEGRATION": return physical && !background && !objects ? "PRODUCT_INTEGRATION" : "HOLD";
        case "BACKGROUND": return !backgroundUsed && (background || physical) && !objects ? "BACKGROUND" : "HOLD";
        default: return "HOLD";
    }
}
