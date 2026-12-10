"use client";

import { useState } from "react";

type Props = {
  onUploaded?: (referenceId: string) => void;
};

export default function ProductReferenceUpload({
  onUploaded,
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const uploadImage = async (file: File) => {
    if (uploading) return;

    setUploading(true);
    setError("");
    setReferenceId(null);

    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        throw new Error("Only JPEG, PNG, and WebP are supported");
      }

      if (file.size === 0 || file.size > 10 * 1024 * 1024) {
        throw new Error("Image must be under 10 MB");
      }

      const data = new FormData();
      data.append("image", file);

      const response = await fetch("/api/media/product-references", {
        method: "POST",
        credentials: "same-origin",
        body: data,
      });

      const result = await response.json();

      if (!response.ok || typeof result.id !== "string") {
        throw new Error(result.error || "Upload failed");
      }

      setReferenceId(result.id);
      onUploaded?.(result.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload failed"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      style={{
        marginTop: 20,
        padding: 16,
        border: "1px solid #6b7280",
        borderRadius: 12,
      }}
    >
      <h3 style={{ fontWeight: 700, fontSize: 18 }}>
        Product Reference Image
      </h3>

      <p style={{ marginTop: 8, fontSize: 13 }}>
        Upload a real product photo (JPEG, PNG, or WebP, max 10 MB).
      </p>

      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadImage(file);
          event.target.value = "";
        }}
        style={{ display: "block", marginTop: 12 }}
      />

      {uploading && <p>Uploading product image...</p>}

      {error && (
        <p role="alert" style={{ color: "#dc2626", marginTop: 12 }}>
          {error}
        </p>
      )}

      {referenceId && (
        <div style={{ marginTop: 16 }}>
          <p style={{ color: "#16a34a" }}>
            Product image uploaded successfully.
          </p>

          <img
            src={`/api/media/product-references/${encodeURIComponent(referenceId)}`}
            alt="Uploaded product reference"
            style={{
              display: "block",
              width: "100%",
              maxWidth: 300,
              marginTop: 12,
              borderRadius: 10,
            }}
          />

          <p style={{ marginTop: 8, fontSize: 12 }}>
            Product reference connected successfully.
          </p>
        </div>
      )}
    </div>
  );
}
