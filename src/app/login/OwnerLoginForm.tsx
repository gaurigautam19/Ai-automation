
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function OwnerLoginPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        setError(
          response.status === 401
            ? "Incorrect password."
            : "Login unavailable. Please try again."
        );
        return;
      }

      setPassword("");
      router.replace("/");
      router.refresh();
    } catch {
      setError("Connection error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b1220",
        padding: 24,
        color: "#ffffff",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <form
        onSubmit={handleLogin}
        style={{
          width: "100%",
          maxWidth: 400,
          padding: 32,
          background: "#172033",
          borderRadius: 16,
          border: "1px solid #334155",
        }}
      >
        <h1 style={{ fontSize: 26, marginBottom: 8 }}>
          Owner Login
        </h1>

        <p style={{ color: "#94a3b8", marginBottom: 28 }}>
          AI Native Social Media Agent Team
        </p>

        <label
          htmlFor="owner-password"
          style={{ display: "block", marginBottom: 10 }}
        >
          Owner password
        </label>

        <input
          id="owner-password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          maxLength={1024}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          style={{
            width: "100%",
            padding: 14,
            borderRadius: 8,
            border: "1px solid #475569",
            background: "#0f172a",
            color: "white",
            fontSize: 16,
            boxSizing: "border-box",
          }}
        />

        {error && (
          <p role="alert" style={{ color: "#fca5a5", marginTop: 16 }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            marginTop: 24,
            padding: 14,
            border: 0,
            borderRadius: 8,
            background: loading ? "#64748b" : "#2563eb",
            color: "#ffffff",
            fontSize: 16,
            fontWeight: 600,
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </main>
  );
}
