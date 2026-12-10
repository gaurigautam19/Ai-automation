"use client";

import { useState } from "react";

type Board = {
    id: string;
    name: string;
    pinCount?: number;
};

type Pin = {
    id: string;
    title?: string;
    url: string;
};

export default function PinterestResearchPanel() {

    const [boards, setBoards] = useState<Board[]>([]);
    const [boardId, setBoardId] = useState("");
    const [query, setQuery] = useState("");
    const [pins, setPins] = useState<Pin[]>([]);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [connected, setConnected] = useState(false);
    const [searched, setSearched] = useState(false);

    async function loadBoards() {

        setLoading(true);
        setError("");
        setPins([]);
        setSearched(false);
        setConnected(false);
        setBoards([]);
        setBoardId("");

        try {

            const response = await fetch(
                "/api/pinterest/research",
                { cache: "no-store" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Pinterest connection failed"
                );
            }

            setBoards(data.boards || []);
            setBoardId(data.boards?.[0]?.id || "");
            setConnected(true);

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Pinterest connection failed"
            );

        } finally {
            setLoading(false);
        }
    }

    async function searchPins() {

        if (!boardId || loading) return;

        setLoading(true);
        setError("");
        setPins([]);
        setSearched(false);

        try {

            const params = new URLSearchParams({
                boardId,
                query: query.trim()
            });

            const response = await fetch(
                "/api/pinterest/research?" + params,
                { cache: "no-store" }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Pinterest search failed"
                );
            }

            setPins(data.matches || []);
            setTotal(data.totalPins || 0);
            setSearched(true);

        } catch (err) {

            setError(
                err instanceof Error
                    ? err.message
                    : "Pinterest search failed"
            );

        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="my-6 rounded-2xl border border-slate-700 bg-slate-900 p-5 text-white">

            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <div>
                    <h2 className="text-xl font-semibold">
                        Pinterest Creative Research
                    </h2>

                    <p className="mt-1 text-sm text-slate-400">
                        Discover relevant Pins from your connected boards.
                    </p>
                </div>

                <span className={
                    connected
                        ? "text-sm text-green-400"
                        : "text-sm text-slate-400"
                }>
                    {connected ? "Connected" : "Not loaded"}
                </span>

            </div>

            <a
                href="/api/pinterest/connect"
                className="mb-3 mr-3 inline-block rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
            >
                Connect / Reconnect Pinterest Account
            </a>

            <button
                type="button"
                onClick={loadBoards}
                disabled={loading}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
            >
                {loading
                    ? "Please wait..."
                    : connected
                    ? "Refresh Pinterest Boards"
                    : "Load Pinterest Boards"}
            </button>

            {connected && boards.length > 0 && (

                <div className="mt-5 space-y-4">

                    <div>

                        <label className="mb-2 block text-sm">
                            Pinterest Board
                        </label>

                        <select
                            value={boardId}
                            disabled={loading}
                            onChange={event => {
                                setBoardId(event.target.value);
                                setPins([]);
                                setSearched(false);
                            }}
                            className="w-full rounded-lg border border-slate-600 bg-slate-800 p-3 text-white"
                        >
                            {boards.map(board => (
                                <option
                                    key={board.id}
                                    value={board.id}
                                >
                                    {board.name}
                                    {" — "}
                                    {board.pinCount ?? "Unknown"}
                                    {" Pins"}
                                </option>
                            ))}
                        </select>

                    </div>

                    <form
                        onSubmit={event => {
                            event.preventDefault();
                            void searchPins();
                        }}
                        className="flex flex-wrap gap-2"
                    >

                        <input
                            value={query}
                            maxLength={200}
                            disabled={loading}
                            onChange={event =>
                                setQuery(event.target.value)
                            }
                            placeholder="Search skincare, watches, cosmetics..."
                            className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-800 p-3 text-white"
                        />

                        <button
                            type="submit"
                            disabled={loading || !boardId}
                            className="rounded-lg bg-red-700 px-5 py-3 font-medium text-white hover:bg-red-600 disabled:opacity-50"
                        >
                            {loading ? "Searching..." : "Search Pins"}
                        </button>

                    </form>

                </div>
            )}

            {connected && boards.length === 0 && (
                <p className="mt-4 text-sm text-slate-400">
                    No accessible Pinterest boards found.
                </p>
            )}

            {error && (
                <div className="mt-4 rounded-lg border border-red-800 bg-red-950 p-3 text-sm text-red-300">
                    {error}
                </div>
            )}

            {searched && (
                <div className="mt-5 space-y-3">

                    <p className="text-sm text-slate-400">
                        {pins.length} results from {total} accessible Pins
                    </p>

                    {pins.length === 0 && (
                        <p className="text-sm text-slate-400">
                            No matching Pins found.
                        </p>
                    )}

                    {pins.map(pin => (
                        <div
                            key={pin.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-800 p-4"
                        >

                            <div className="text-sm font-medium">
                                {pin.title || "Untitled Pin"}
                            </div>

                            <a
                                href={
                                    "https://www.pinterest.com/pin/" +
                                    encodeURIComponent(pin.id) + "/"
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg border border-slate-500 px-3 py-2 text-sm hover:bg-slate-700"
                            >
                                View Original Pin
                            </a>

                        </div>
                    ))}

                </div>
            )}

            <p className="mt-5 text-xs text-slate-500">
                Read-only Pinterest research. No automatic downloading,
                AI reuse or publishing of Pinterest content.
            </p>

        </section>
    );
}
