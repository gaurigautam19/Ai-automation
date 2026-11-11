
"use client";

import { useState } from "react";

const departments = [
  "Market Radar",
  "Content Engine",
  "Creative Studio",
];

type AgentResult = {
  department: string;
  title: string;
  hook: string;
  content: string;
  riskNotes: string;
  model: string;
};

type WorkflowResponse = {
  success: boolean;
  results?: AgentResult[];
  workflowStatus?: {
    department: string;
    status: string;
  }[];
  failedDepartment?: string;
  error?: string;
};

export default function MultiAgentPanel() {
  const [scenario, setScenario] = useState("");
  const [running, setRunning] = useState(false);
  const [response, setResponse] =
    useState<WorkflowResponse | null>(null);
  const [error, setError] = useState("");

  async function runSimulation() {
    const detail = scenario.trim();

    if (!detail) {
      setError("Please enter a content request first.");
      return;
    }

    if (detail.length > 1200) {
      setError("Keep your request under 1200 characters.");
      return;
    }

    setRunning(true);
    setResponse(null);
    setError("");

    try {
      const res = await fetch("/api/multi-agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          confirm: "RUN_LOCAL_MULTI_AGENT_TEST",
          detail,
        }),
      });

      const data: WorkflowResponse = await res.json();

      setResponse(data);

      if (!res.ok || !data.success) {
        setError(data.error || "The workflow did not complete.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the workflow."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-2xl font-black">
          Multi-Agent Workflow
        </h2>
        <p className="text-sm text-zinc-500 mt-1">
          Run three AI departments in sequence.
          Review the generated results before taking action.
        </p>
      </div>

      <div className="bg-white border rounded-2xl p-5 space-y-3">
        <label
          htmlFor="agent-scenario"
          className="block text-sm font-bold"
        >
          Content Request / Scenario
        </label>

        <textarea
          id="agent-scenario"
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
          maxLength={1200}
          rows={4}
          disabled={running}
          placeholder="Example: Create an Instagram Reel campaign for my skincare product."
          className="w-full border rounded-xl p-3 text-sm"
        />

        <p className="text-xs text-zinc-500">
          {scenario.length}/1200 characters
        </p>

        <button
          type="button"
          onClick={runSimulation}
          disabled={running || !scenario.trim()}
          className="bg-zinc-900 text-white rounded-xl px-5 py-3 font-bold disabled:opacity-50"
        >
          {running ? "Running AI agents..." : "Run Simulation"}
        </button>

        <p className="text-xs text-amber-700">
          Manual simulation only. This does not automatically
          save drafts, approve content, schedule posts, or publish.
          Running a simulation sends live AI requests.
        </p>
      </div>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-3">
        {departments.map((department, index) => {
          const status = response?.workflowStatus?.find(
            (item) => item.department === department
          )?.status || "not_started";

          return (
            <div
              key={department}
              className="bg-white border rounded-2xl p-4"
            >
              <p className="text-xs text-zinc-500">
                AGENT {index + 1}
              </p>
              <h3 className="font-black mt-2">{department}</h3>
              <p className="text-sm mt-2">
                {running
                  ? "Running workflow..."
                  : status.replace("_", " ")}
              </p>
            </div>
          );
        })}
      </div>

      {response?.results?.map((result, index) => (
        <article
          key={`${result.department}-${index}`}
          className="bg-white border rounded-2xl p-5 space-y-3"
        >
          <h3 className="text-lg font-black">
            {result.department}
          </h3>

          <p className="text-xs text-zinc-500">
            Model: {result.model}
          </p>

          <div>
            <p className="font-bold">Title</p>
            <p className="text-sm whitespace-pre-wrap">
              {result.title}
            </p>
          </div>

          <div>
            <p className="font-bold">Hook</p>
            <p className="text-sm whitespace-pre-wrap">
              {result.hook}
            </p>
          </div>

          <div>
            <p className="font-bold">Generated Content</p>
            <p className="text-sm whitespace-pre-wrap">
              {result.content}
            </p>
          </div>

          <div className="bg-amber-50 rounded-xl p-3">
            <p className="font-bold text-sm">
              Review Notes
            </p>
            <p className="text-sm whitespace-pre-wrap">
              {result.riskNotes || "No review notes provided."}
            </p>
          </div>
        </article>
      ))}
    </section>
  );
}
