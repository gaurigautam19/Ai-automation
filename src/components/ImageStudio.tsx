"use client";

import { useCallback, useEffect, useState } from "react";
import ProductReferenceUpload from "./ProductReferenceUpload";

type GeneratedImage = {
  id: string;
  provider?: string;
  model?: string;
};

type ProductAd = {
  id: string;
  imageUrl: string;
  provider: string;
  model: string;
  requiresOwnerApproval: boolean;
  automaticPublishing: boolean;
};

type HistoryImage = {
  id: string;
  url: string;
  createdAt: string;
  size: number;
};

const creativeStyles = [
  {
    value: "Luxury K-beauty editorial photography, soft ivory and champagne tones, elegant studio lighting, premium minimal composition.",
    label: "Luxury K-Beauty",
  },
  {
    value: "Fresh botanical skincare campaign, natural sunlight, delicate greenery, clean premium wellness aesthetic.",
    label: "Fresh Botanical",
  },
  {
    value: "Modern minimalist beauty advertising, soft neutral background, elegant shadows, sophisticated commercial photography.",
    label: "Minimalist",
  },
  {
    value: "Premium lifestyle beauty campaign, warm natural lighting, refined interior environment, realistic commercial photography.",
    label: "Lifestyle",
  },
  {
    value: "High-end promotional beauty campaign, elegant editorial composition, refined lighting and tasteful visual accents.",
    label: "Promotional",
  },
];

export default function ImageStudio() {
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [image, setImage] = useState<GeneratedImage | null>(null);

  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [creativeDirection, setCreativeDirection] = useState(
    creativeStyles[0].value
  );
  const [productAd, setProductAd] = useState<ProductAd | null>(null);
  const [generatingProductAd, setGeneratingProductAd] = useState(false);

  const [history, setHistory] = useState<HistoryImage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch("/api/media/images/history", {
        credentials: "same-origin",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Unable to load image history");
      }

      const result = await response.json();

      setHistory(
        Array.isArray(result.images) ? result.images : []
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "History error"
      );
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleProductUpload = (id: string) => {
    setReferenceId(id);
    setProductAd(null);
    setError("");
  };

  const generate = async () => {
    if (generating || !prompt.trim()) return;

    setGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/media/images", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Image generation failed");
      }

      if (!result.id) {
        throw new Error("Invalid generation response");
      }

      setImage(result);
      await loadHistory();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Generation failed"
      );
    } finally {
      setGenerating(false);
    }
  };

  const generateProductAd = async () => {
    if (generatingProductAd || !referenceId) return;

    setGeneratingProductAd(true);
    setError("");

    try {
      const response = await fetch("/api/media/product-ads", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          referenceId,
          creativeDirection,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Product advertisement generation failed"
        );
      }

      if (
        typeof result.id !== "string" ||
        typeof result.imageUrl !== "string"
      ) {
        throw new Error("Invalid product advertisement response");
      }

      setProductAd(result);
      await loadHistory();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Product advertisement generation failed"
      );
    } finally {
      setGeneratingProductAd(false);
    }
  };

  const imageUrl = (id: string) =>
    `/api/media/images/${encodeURIComponent(id)}`;

  return (
    <section
      style={{
        padding: 24,
        border: "1px solid #374151",
        borderRadius: 16,
        maxWidth: 850,
      }}
    >
      <h2 style={{ fontSize: 24, fontWeight: 700 }}>
        AI Image Studio
      </h2>

      <p style={{ marginTop: 8, opacity: 0.75 }}>
        Generate and manage AI images and product advertisements.
        All images require owner approval before publishing.
      </p>

      <div
        style={{
          marginTop: 24,
          padding: 18,
          border: "1px solid #9ca3af",
          borderRadius: 12,
        }}
      >
        <h3 style={{ fontSize: 20, fontWeight: 700 }}>
          Product Advertisement Generator
        </h3>

        <p style={{ marginTop: 8, fontSize: 13, opacity: 0.75 }}>
          Upload an original product photograph. AI generates the
          advertising background while the original product image
          is composited into the final design.
        </p>

        <ProductReferenceUpload onUploaded={handleProductUpload} />

        {referenceId && (
          <p style={{ color: "#16a34a", marginTop: 12, fontSize: 13 }}>
            Product reference connected and ready.
          </p>
        )}

        <label
          htmlFor="creative-direction"
          style={{
            display: "block",
            marginTop: 20,
            marginBottom: 8,
            fontWeight: 600,
          }}
        >
          Advertising Style
        </label>

        <select
          id="creative-direction"
          value={creativeDirection}
          onChange={(event) => setCreativeDirection(event.target.value)}
          disabled={generatingProductAd}
          style={{
            width: "100%",
            padding: 12,
            borderRadius: 8,
            border: "1px solid #9ca3af",
            background: "transparent",
            color: "inherit",
          }}
        >
          {creativeStyles.map((style) => (
            <option key={style.label} value={style.value}>
              {style.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void generateProductAd()}
          disabled={!referenceId || generatingProductAd}
          style={{
            width: "100%",
            padding: 13,
            marginTop: 16,
            background: "#6d28d9",
            color: "white",
            borderRadius: 10,
            fontWeight: 700,
            opacity: !referenceId || generatingProductAd ? 0.5 : 1,
          }}
        >
          {generatingProductAd
            ? "Generating Product Advertisement..."
            : "Generate Product Advertisement"}
        </button>

        {productAd && (
          <div style={{ marginTop: 24 }}>
            <h4 style={{ fontWeight: 700 }}>
              Generated Product Advertisement
            </h4>

            <img
              src={productAd.imageUrl}
              alt="Generated product advertisement"
              style={{
                display: "block",
                width: "100%",
                maxWidth: 540,
                marginTop: 12,
                borderRadius: 12,
              }}
            />

            <a
              href={productAd.imageUrl}
              download={`product-ad-${productAd.id}.jpg`}
              style={{
                display: "inline-block",
                marginTop: 12,
                color: "#2563eb",
                fontWeight: 600,
              }}
            >
              Download Advertisement
            </a>

            <p style={{ marginTop: 10, fontSize: 12 }}>
              Provider: {productAd.provider}
            </p>

            <p style={{ fontSize: 12 }}>
              Model: {productAd.model}
            </p>

            <p style={{ fontSize: 12, color: "#16a34a" }}>
              Owner approval required. Automatic publishing disabled.
            </p>

            <button
              type="button"
              onClick={() => void generateProductAd()}
              disabled={generatingProductAd}
              style={{
                marginTop: 12,
                padding: "10px 16px",
                border: "1px solid #9ca3af",
                borderRadius: 8,
              }}
            >
              Regenerate Advertisement
            </button>
          </div>
        )}
      </div>

      <hr style={{ margin: "28px 0", opacity: 0.2 }} />

      <h3 style={{ fontSize: 20, fontWeight: 700 }}>
        Standard AI Image Generator
      </h3>

      <textarea
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder="Describe the image you want..."
        maxLength={4000}
        disabled={generating}
        rows={5}
        style={{
          display: "block",
          width: "100%",
          padding: 12,
          marginTop: 16,
          borderRadius: 10,
          border: "1px solid #6b7280",
          background: "transparent",
          color: "inherit",
        }}
      />

      <p style={{ fontSize: 12, marginTop: 8, opacity: 0.7 }}>
        Generating a new image may consume NVIDIA API credits.
      </p>

      <button
        type="button"
        onClick={() => void generate()}
        disabled={generating || !prompt.trim()}
        style={{
          padding: "12px 20px",
          marginTop: 16,
          background: "#2563eb",
          color: "white",
          borderRadius: 10,
          opacity: generating || !prompt.trim() ? 0.5 : 1,
        }}
      >
        {generating ? "Generating..." : "Generate Image"}
      </button>

      {error && (
        <p role="alert" style={{ color: "#dc2626", marginTop: 16 }}>
          {error}
        </p>
      )}

      {image && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontWeight: 700 }}>
            Latest Generated Image
          </h3>

          <img
            src={imageUrl(image.id)}
            alt="Latest AI-generated image"
            style={{
              display: "block",
              width: "100%",
              maxWidth: 500,
              marginTop: 12,
              borderRadius: 12,
            }}
          />

          <a
            href={imageUrl(image.id)}
            download={`ai-image-${image.id}`}
            style={{
              display: "inline-block",
              marginTop: 12,
              color: "#2563eb",
              fontWeight: 600,
            }}
          >
            Download Image
          </a>

          <p style={{ fontSize: 12, marginTop: 8 }}>
            Provider: {image.provider || "Unknown"}
          </p>
        </div>
      )}

      <div style={{ display: "none" }} aria-hidden="true">

      <h3 style={{ fontSize: 20, fontWeight: 700 }}>
        Image History
      </h3>

      <p style={{ opacity: 0.7, fontSize: 13, marginTop: 6 }}>
        Previously generated images saved on this computer.
      </p>

      <button
        type="button"
        onClick={() => void loadHistory()}
        style={{
          marginTop: 12,
          padding: "8px 12px",
          border: "1px solid #9ca3af",
          borderRadius: 8,
        }}
      >
        Refresh History
      </button>

      {loadingHistory && (
        <p style={{ marginTop: 16 }}>Loading image history...</p>
      )}

      {!loadingHistory && history.length === 0 && (
        <p style={{ marginTop: 16, opacity: 0.7 }}>
          No saved images found.
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
          gap: 16,
          marginTop: 20,
        }}
      >
        {history.map((item) => (
          <div
            key={item.id}
            style={{
              border: "1px solid #d4d4d8",
              borderRadius: 12,
              padding: 10,
            }}
          >
            <img
              src={imageUrl(item.id)}
              alt="Previously generated AI image"
              loading="lazy"
              style={{
                width: "100%",
                aspectRatio: "1 / 1",
                objectFit: "cover",
                borderRadius: 8,
              }}
            />

            <p style={{ fontSize: 11, marginTop: 8 }}>
              {new Date(item.createdAt).toLocaleString()}
            </p>

            <a
              href={imageUrl(item.id)}
              download={`ai-image-${item.id}`}
              style={{
                display: "inline-block",
                color: "#2563eb",
                fontSize: 13,
                fontWeight: 600,
                marginTop: 8,
              }}
            >
              Download
            </a>
          </div>
        ))}
      </div>

      <p style={{ fontSize: 12, opacity: 0.7, marginTop: 20 }}>
        Images are private previews. No automatic publishing.
      </p>
    </div>
    </section>
  );
}
