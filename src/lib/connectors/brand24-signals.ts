
import type { Brand24Summary } from "./brand24";
import type { ConnectorSignal } from "./search-console-signals";

export function convertBrand24ToSignals(
  data: Brand24Summary
): ConnectorSignal[] {
  const summary = data.summary.trim();

  if (!summary) {
    return [];
  }

  const description = [
    `Brand24 Project ID: ${data.projectId}`,
    `Period: ${data.startDate} to ${data.endDate}`,
    "",
    "Brand monitoring summary:",
    summary,
    "",
    "Suggested action: Review brand mentions,",
    "customer sentiment, and potential reputation",
    "issues before taking action.",
  ]
    .join("\n")
    .slice(0, 3000);

  const signal: ConnectorSignal = {
    source: "Brand24",
    title: `Brand monitoring summary: Project ${data.projectId} (${data.startDate} to ${data.endDate})`.slice(0, 250),
    description,
    score: 50,
    status: "New",
  };

  return [signal];
}
