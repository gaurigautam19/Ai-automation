"use client";

import { useState } from "react";

type Product = {
  id: number;
  title: string;
  vendor: string;
  description: string;
  productUrl: string;
  images: string[];
  variants: { title: string; price: string | null }[];
};

type Props = {
  onSelect: (product: Product) => void;
};

export default function ProductCatalogSearch({ onSelect }: Props) {
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function search() {
    if (query.trim().length < 2 || loading) return;

    setLoading(true);
    setError("");
    setProducts([]);

    try {
      const response = await fetch(
        `/api/products/search?q=${encodeURIComponent(query.trim())}`,
        { credentials: "same-origin", cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Product search failed");
      }

      setProducts(Array.isArray(data.products) ? data.products : []);

      if (!data.products?.length) {
        setError("No matching products found.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to search products"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="bg-white border rounded-2xl p-5 space-y-4">
      <h3 className="text-lg font-black">
        Connected Product Website
      </h3>

      <p className="text-sm text-zinc-600">
        Source: Dailus Retail. Search for products to use in an AI campaign.
      </p>

      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search Aveeno, sunscreen, moisturizer..."
          className="flex-1 min-w-0 border rounded-xl p-3 text-sm"
          disabled={loading}
          maxLength={100}
        />

        <button
          type="button"
          onClick={() => void search()}
          disabled={loading || query.trim().length < 2}
          className="bg-zinc-900 text-white rounded-xl px-4 py-2 font-bold disabled:opacity-50"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        {products.map((product) => (
          <article key={product.id} className="border rounded-xl p-3 space-y-2">
            {product.images?.[0] && (
              <img
                src={product.images[0]}
                alt={product.title}
                className="w-full h-40 object-contain"
              />
            )}

            <p className="font-bold text-sm">{product.title}</p>
            <p className="text-xs text-zinc-600">{product.vendor}</p>

            <a
              href={product.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs underline"
            >
              View original product
            </a>

            <button
              type="button"
              onClick={() => onSelect(product)}
              className="block bg-emerald-700 text-white rounded-lg px-4 py-2 text-sm font-bold"
            >
              Select Product
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}