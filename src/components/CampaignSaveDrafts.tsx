"use client";

import { useState } from "react";

type CampaignResult = {
  department: string;
  title: string;
  content: string;
  hook?: string;
  riskNotes?: string;
};

type Props = {
  results: CampaignResult[];
};

const allowedDepartments = [
  "Market Radar",
  "Content Engine",
  "Creative Studio",
];

export default function CampaignSaveDrafts({ results }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");

  const available = results.filter((item) =>
    allowedDepartments.includes(item.department)
  );

  function toggle(department: string) {
    if (saving || saved) return;

    setSelected((current) =>
      current.includes(department)
        ? current.filter((item) => item !== department)
        : current.length < 3
        ? [...current, department]
        : current
    );
  }

  async function save() {
    if (saving || saved || selected.length === 0) return;

    const chosen = available.filter((item) =>
      selected.includes(item.department)
    );

    if (chosen.length !== selected.length) {
      setMessage("Invalid draft selection.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/multi-agent/save-drafts",
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            confirm: "SAVE_SELECTED_PENDING_DRAFTS",
            results: chosen,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to save drafts");
      }

      setSaved(true);
      setMessage(
        `${data.savedCount} draft(s) saved as Pending. Open the Approval Queue to review them.`
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to save drafts"
      );
    } finally {
      setSaving(false);
    }
  }

  if (available.length === 0) return null;

  return (
    <div className="bg-white border rounded-2xl p-5 space-y-4">
      <h3 className="text-lg font-black">
        Save Campaign to Approval Queue
      </h3>

      <p className="text-sm text-zinc-600">
        Select the generated content you want to save.
        All saved drafts require owner review.
      </p>

      <div className="space-y-3">
        {available.map((result) => (
          <label
            key={result.department}
            className="flex items-center gap-3"
          >
            <input
              type="checkbox"
              checked={selected.includes(result.department)}
              disabled={saving || saved}
              onChange={() => toggle(result.department)}
            />
            <span className="text-sm font-medium">
              {result.department}
            </span>
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void save()}
        disabled={saving || saved || selected.length === 0}
        className="bg-emerald-700 text-white rounded-xl px-5 py-3 font-bold disabled:opacity-50"
      >
        {saving
          ? "Saving..."
          : saved
          ? "Drafts Saved"
          : `Save ${selected.length} Selected Draft(s)`}
      </button>

      {message && (
        <p role="status" className="text-sm whitespace-pre-wrap">
          {message}
        </p>
      )}

      <p className="text-xs text-amber-700">
        Drafts remain Pending. No automatic publishing.
        Product claims must be fact-checked before approval.
      </p>
    </div>
  );
}
