"use client";

import { useCallback, useEffect, useState } from "react";

type HistoryImage = {
  id: string;
  url: string;
  createdAt: string;
};

type Attachment = {
  imageId: string | null;
  imageUrl: string | null;
};

type Props = {
  draftId: number;
  status: string;
  title: string;
  hook: string;
  content: string;
};

export default function DraftImagePicker({
  draftId,
  status,
  title,
  hook,
  content,
}: Props) {
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [history, setHistory] = useState<HistoryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/drafts/${draftId}/image`,
        { credentials: "same-origin", cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error("Unable to load draft image");
      }

      const result = await response.json();
      setAttachment(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Loading failed");
    } finally {
      setLoading(false);
    }
  }, [draftId]);

  useEffect(() => {
    void load();
  }, [load]);

  const generateMatchingImage = async () => {
    if (generating || status !== "Pending") return;

    setGenerating(true);
    setError("");
    setMessage("");

    const prompt = [
      "Create a photorealistic social media marketing image.",
      "No text, logos, watermarks, or typography.",
      `Topic: ${title}`,
      `Hook: ${hook}`,
      `Post context: ${content.slice(0, 1200)}`,
      "Create a visually relevant composition suitable for Instagram.",
    ].join("\n").slice(0, 4000);

    try {
      const response = await fetch("/api/media/images", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });

      const result = await response.json();

      if (!response.ok || !result.id) {
        throw new Error(result.error || "Generation failed");
      }

      await openGallery();
      setMessage(
        "Matching image generated. Review it in the gallery, then attach it."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Generation failed"
      );
    } finally {
      setGenerating(false);
    }
  };
  const openGallery = async () => {
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        "/api/media/images/history",
        { credentials: "same-origin", cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error("Unable to load image history");
      }

      const result = await response.json();
      setHistory(Array.isArray(result.images) ? result.images : []);
      setShowGallery(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "History failed");
    }
  };

  const attachImage = async (imageId: string) => {
    if (saving || status !== "Pending") return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `/api/drafts/${draftId}/image`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageId,
            confirm: "ATTACH_DRAFT_IMAGE",
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Image attachment failed");
      }

      await load();
      setShowGallery(false);
      setMessage("Image attached successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Attachment failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border p-3 space-y-3">
      <h4 className="font-bold text-sm">Draft Image</h4>

      {loading && <p className="text-xs">Loading image...</p>}

      {!loading && attachment?.imageUrl && (
        <img
          src={attachment.imageUrl}
          alt="Image attached to draft"
          className="w-full max-h-80 object-contain rounded-lg"
        />
      )}

      {!loading && !attachment?.imageUrl && (
        <p className="text-xs text-zinc-500">
          No image attached to this draft.
        </p>
      )}

      {status === "Pending" && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void openGallery()}
          className="rounded-lg bg-blue-600 text-white px-4 py-2 text-sm font-bold disabled:opacity-50"
        >
          {attachment?.imageId ? "Replace Image" : "Select Image from History"}
        </button>
      )}

      {status === "Pending" && (
        <button
          type="button"
          disabled={generating || saving}
          onClick={() => void generateMatchingImage()}
          className="rounded-lg bg-violet-600 text-white px-4 py-2 text-sm font-bold disabled:opacity-50"
        >
          {generating ? "Generating Image..." : "Generate Matching Image"}
        </button>
      )}
      {showGallery && status === "Pending" && (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <p className="text-sm font-bold">Saved Images</p>
            <button
              type="button"
              onClick={() => setShowGallery(false)}
              className="text-xs underline"
            >
              Close Gallery
            </button>
          </div>

          {history.length === 0 && (
            <p className="text-xs">
              No saved images. Generate one in AI Image Studio.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 max-h-72 overflow-y-auto">
            {history.map((item) => (
              <div key={item.id} className="border rounded-lg p-2">
                <img
                  src={`/api/media/images/${encodeURIComponent(item.id)}`}
                  alt="Saved AI image"
                  loading="lazy"
                  className="w-full aspect-square object-cover rounded"
                />

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void attachImage(item.id)}
                  className="mt-2 w-full rounded bg-zinc-900 text-white p-2 text-xs font-bold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Attach This Image"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {message && <p role="status" className="text-xs text-green-700">{message}</p>}
    </div>
  );
}