
"use client";

import { useState } from "react";

export default function OwnerLogoutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    if (loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Logout failed");
      }

      window.location.replace("/login");
    } catch {
      setError("Logout failed. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        style={{
          padding: "10px 18px",
          background: "#dc2626",
          color: "#ffffff",
          border: "none",
          borderRadius: 8,
          cursor: loading ? "wait" : "pointer",
          fontWeight: 600,
        }}
      >
        {loading ? "Signing out..." : "Logout"}
      </button>

      {error && (
        <p role="alert" style={{ color: "#ef4444" }}>
          {error}
        </p>
      )}
    </div>
  );
}

