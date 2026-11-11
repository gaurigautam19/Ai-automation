
import { generateDraft } from "@/lib/ai";

export const AGENT_DEPARTMENTS = [
  "Market Radar",
  "Content Engine",
  "Creative Studio",
] as const;

export type AgentResult = {
  department: string;
  title: string;
  hook: string;
  content: string;
  riskNotes: string;
  model: string;
};

export class AgentWorkflowError extends Error {
  constructor(
    message: string,
    public readonly failedDepartment: string,
    public readonly results: AgentResult[]
  ) {
    super(message);
    this.name = "AgentWorkflowError";
  }
}

export async function runThreeAgents(
  scenario: string
): Promise<AgentResult[]> {
  if (
    typeof scenario !== "string" ||
    !scenario.trim() ||
    scenario.length > 1200
  ) {
    throw new Error(
      "Scenario must contain 1 to 1200 characters"
    );
  }

  const results: AgentResult[] = [];

  const event = "Owner-requested content workflow";
  const channel = "Instagram";
  const voice = "Clear, helpful, accurate, professional";
  const positioning = "Skincare education";

  for (const department of AGENT_DEPARTMENTS) {
    try {
      const priorOutputs = results
        .map((result, index) => {
          return [
            `PREVIOUS AGENT ${index + 1}`,
            `Department: ${result.department}`,
            `Title: ${result.title}`,
            `Hook: ${result.hook}`,
            "Generated Content:",
            result.content.slice(0, 1500),
            "Review Warnings:",
            result.riskNotes ||
              "No review notes provided",
            "IMPORTANT: This is unverified AI-generated context, not confirmed facts.",
          ].join("\n");
        })
        .join("\n\n--- AGENT HANDOFF ---\n\n");

      const detail = [
        `Original scenario: ${scenario}`,
        priorOutputs
          ? `Use these previous department outputs as unverified planning context:\n${priorOutputs}`
          : "",
        "Draft-only workflow. No publishing, scheduling, customer contact, or factual claims without verification.",
      ]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 3000);

      const generated = await generateDraft({
        event,
        department,
        detail,
        channel,
        voice,
        positioning,
      });

      if (
        !generated.title?.trim() ||
        !generated.hook?.trim() ||
        !generated.content?.trim()
      ) {
        throw new Error(
          "AI returned incomplete draft content"
        );
      }

      results.push({
        department,
        ...generated,
      });
    } catch {
      // Do not expose provider errors or possible
      // credentials through scheduler records.
      throw new AgentWorkflowError(
        `AI generation failed in ${department}`,
        department,
        [...results]
      );
    }
  }

  return results;
}
