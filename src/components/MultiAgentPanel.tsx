"use client";

import { useState } from "react";
import ProductCatalogSearch from "./ProductCatalogSearch";


const departments = [
  "Search Visibility",
  "Market Radar",
  "Content Engine",
  "Creative Studio",
  "Publishing & Social",
  "Reviews & Reputation",
  "Leads & Conversations",
  "Results & ROI",
];


type AgentResult = {
  department: string;
  title: string;
  hook: string;
  content: string;
  riskNotes: string;
  model: string;
};

type VerifiedProductResult = {
  id: number;
  title: string;
  vendor: string;
  description: string;
  productUrl: string;
  images: string[];
};

type WorkflowResponse = {
    marketingComplete?: boolean;
    warnings?: string[];

    draftId?: number;
    creative?: {
        style: string;
        contentType: string;
        post?: {
            id: string;
            imageUrl: string;
        } | null;
        reel?: {
            id: string;
            videoUrl: string;
            duration: number;
        } | null;
    };

  selectedProduct?: VerifiedProductResult | null;
  success: boolean;
  results?: AgentResult[];
  workflowStatus?: {
    department: string;
    status: string;
  }[];
  failedDepartment?: string;
  error?: string;
};

type SelectedProduct = {
  id: number;
  title: string;
  vendor: string;
  description: string;
  productUrl: string;
  images: string[];
  variants: { title: string; price: string | null }[];
};
// OWNER_CAMPAIGN_PANEL_V13A
export default function MultiAgentPanel() {
  const [selectedProduct, setSelectedProduct] =
    useState<SelectedProduct | null>(null);

  
const [creativeStyle, setCreativeStyle] = useState("AUTO");
const [contentType, setContentType] = useState("POST");

const [running, setRunning] = useState(false);

  const [response, setResponse] =
    useState<WorkflowResponse | null>(null);
  const [error, setError] = useState("");

  const [realVerification, setRealVerification] = useState("");
  const [realVerificationLoading, setRealVerificationLoading] =
    useState(false);

  const [verificationTest, setVerificationTest] = useState("");
  const [verificationRunning, setVerificationRunning] = useState(false);

  async function testProductVerification() {
    if (verificationRunning || running) return;

    setVerificationRunning(true);
    setVerificationTest("Testing...");

    try {
      const res = await fetch("/api/multi-agent", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: "RUN_LOCAL_MULTI_AGENT_TEST",
          detail: "Test invalid product verification.",
          productSelection: {
            id: -123,
            title: "Invalid Test Product",
            productUrl:
              "https://dailusretail.com/products/invalid-test",
          },
        }),
      });

      const data: { error?: string; completedDepartments?: number } =
        await res.json();

      setVerificationTest(
        `HTTP ${res.status} | Departments: ${
          data.completedDepartments ?? "Unknown"
        } | ${data.error || "No error message"}`
      );
    } catch (err) {
      setVerificationTest(
        err instanceof Error ? err.message : "Test failed"
      );
    } finally {
      setVerificationRunning(false);
    }
  }
  async function verifyRealProduct() {
    if (!selectedProduct || realVerificationLoading) return;

    setRealVerificationLoading(true);
    setRealVerification("Verifying product...");

    try {
      const res = await fetch("/api/products/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSelection: selectedProduct,
        }),
      });

      const data: {
        success?: boolean;
        error?: string;
        product?: {
          title: string;
          images: string[];
        };
      } = await res.json();

      if (res.ok && data.success && data.product) {
        setRealVerification(
          `VERIFIED: ${data.product.title} | Images: ${
            data.product.images?.length ?? 0
          }`
        );
      } else {
        setRealVerification(
          `HTTP ${res.status}: ${data.error || "Verification failed"}`
        );
      }
    } catch (err) {
      setRealVerification(
        err instanceof Error ? err.message : "Verification failed"
      );
    } finally {
      setRealVerificationLoading(false);
    }
  }
  async function runSimulation() {
    if (!selectedProduct) {
      setError("Select a Dailus Retail product first.");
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
          productSelection: selectedProduct,
          creativeStyle,
          contentType,
        }),
      });

      const data: WorkflowResponse = await res.json();
      setResponse(data);

      if (!res.ok || !data.success) {
        setError(data.error || "The campaign did not complete.");
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the campaign API."
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className="space-y-5">
<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Advanced product verification test</summary><div className="mt-4 space-y-4">
      <div className="border rounded-xl p-4 space-y-3">
        <h3 className="font-bold">Product Verification Test</h3>
        <p className="text-sm">
          Test invalid product rejection without running AI generation.
        </p>
        <button
          type="button"
          onClick={() => void testProductVerification()}
          disabled={verificationRunning || running}
          className="bg-zinc-800 text-white px-4 py-2 rounded-lg disabled:opacity-50"
        >
          {verificationRunning ? "Testing..." : "Test Product Verification"}
        </button>
        {verificationTest && (
          <p role="status" className="text-sm break-words">
            {verificationTest}
          </p>
        )}
      </div>


</div></details>
      <div>
        <h2 className="text-2xl font-black">
          Campaigns
        </h2>
        <p className="text-sm text-zinc-500 mt-1">
          Choose a product and prepare a campaign for owner review.
        </p>
      </div>

      <ProductCatalogSearch onSelect={setSelectedProduct} />

      {selectedProduct && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-black text-lg">
            Selected Product
          </h3>

          <p className="font-bold">{selectedProduct.title}</p>
          <p className="text-sm">Brand: {selectedProduct.vendor}</p>

          {selectedProduct.images?.[0] && (
            <img
              src={selectedProduct.images[0]}
              alt={selectedProduct.title}
              className="w-40 h-40 object-contain"
            />
          )}

          <a
            href={selectedProduct.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm underline block"
          >
            View product on Dailus Retail
          </a>

          <p className="text-xs text-emerald-800">
            Product selected. Choose your creative style and content format.
          </p>
        </div>
      )}
      {selectedProduct && (
        <details className="border rounded-xl p-4"><summary className="cursor-pointer text-sm font-semibold">Advanced manual verification</summary><div className="mt-3 space-y-3">
          <h3 className="font-bold">Real Product Verification</h3>
          <p className="text-sm">
            Verify the selected product and its images before AI generation.
          </p>
          <button
            type="button"
            disabled={realVerificationLoading || running}
            onClick={() => void verifyRealProduct()}
            className="bg-blue-700 text-white px-4 py-2 rounded-lg disabled:opacity-50"
          >
            {realVerificationLoading
              ? "Verifying..."
              : "Verify Selected Product"}
          </button>
          {realVerification && (
            <p role="status" className="text-sm break-words">
              {realVerification}
            </p>
          )}
        </div></details>
      )}
      <div className="bg-white border rounded-2xl p-5 space-y-3">
        <h3 className="font-bold text-lg">
          Automatic Instagram Campaign
        </h3>

        <p className="text-sm text-zinc-600">
          Select a Dailus Retail product above. The eight AI agents
          will automatically develop its Instagram campaign.
          No manual instructions are required.
        </p>

        
<div className="grid gap-4 sm:grid-cols-2">

<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Optional creative style (automatic by default)</summary><div className="mt-4 space-y-4">
  <label className="space-y-2 block">
    <span className="font-bold text-sm">Creative Style</span>

    <select
      value={creativeStyle}
      disabled={running}
      onChange={event => setCreativeStyle(event.target.value)}
      className="w-full border rounded-xl p-3 bg-white text-zinc-900"
    >
      <option value="AUTO">Automatic Selection</option>
      <option value="BOLD_DRAMATIC">Bold &amp; Dramatic</option>
      <option value="SOFT_ELEGANT">Soft &amp; Elegant</option>
    </select>
  </label>


</div></details>
  <label className="space-y-2 block">
    <span className="font-bold text-sm">Content Format</span>

    <select
      value={contentType}
      disabled={running}
      onChange={event => setContentType(event.target.value)}
      className="w-full border rounded-xl p-3 bg-white text-zinc-900"
    >
      <option value="POST">Instagram Post</option>
      <option value="REEL">Instagram Reel</option>
      <option value="BOTH">Post and Reel</option>
    </select>
  </label>

</div>

<p className="text-xs text-zinc-500">
    AI-assisted creative generation uses configured provider quotas and may incur charges. Review all generated advertising claims before use.
</p>

<button
          type="button"
          onClick={runSimulation}
          disabled={running || !selectedProduct}
          className="bg-zinc-900 text-white rounded-xl px-5 py-3 font-bold disabled:opacity-50"
        >
          {running ? "Generating Instagram Campaign..." : "Generate Instagram Campaign"}
        </button>

        <p className="text-xs text-amber-700">
          Generated content requires owner review. Nothing is automatically published.
        </p>
      </div>
      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-xl p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Verified product details</summary><div className="mt-4 space-y-4">
      {response?.success && (
        <div className="border rounded-2xl p-5 space-y-3">
          <h3 className="font-black text-lg">
            Selected Product Used by AI
          </h3>

          {response.selectedProduct ? (
            <>
              <p className="font-bold">
                {response.selectedProduct.title}
              </p>

              <p className="text-sm">
                Brand: {response.selectedProduct.vendor || "Not provided"}
              </p>

              <p className="text-sm whitespace-pre-wrap">
                {response.selectedProduct.description ||
                  "Product description was not available from the search source."}
              </p>

              {response.selectedProduct.images?.[0] && (
                <img
                  src={response.selectedProduct.images[0]}
                  alt={response.selectedProduct.title}
                  className="w-40 h-40 object-contain"
                />
              )}

              <a
                href={response.selectedProduct.productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm underline block"
              >
                View original product source
              </a>

              <p className="text-xs text-zinc-600">
                This product was checked against the live Dailus Retail product source.
                Generated claims still require independent review.
              </p>
            </>
          ) : (
            <p className="text-sm text-amber-700">
              No verified product was attached to this AI run.
              Results may be generic.
            </p>
          )}
        </div>
      )}

</div></details>
<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">AI agent activity</summary><div className="mt-4 space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  ? "Campaign processing..."
                  : status.replace("_", " ")}
              </p>
            </div>
          );
        })}
      </div>

      


</div></details>
{response?.warnings?.map((warning, index) => (
    <p
        key={index}
        role="status"
        className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm"
    >
        {warning}
    </p>
))}

{response?.success && response.creative && (


  <div className="bg-white border rounded-2xl p-5 space-y-5">

    <h3 className="font-black text-xl">
      Generated Campaign
    </h3>

    <p className="text-sm">
      Style: {response.creative.style.replaceAll("_", " ")}
    </p>

    <p className="text-sm text-emerald-700">
      {response.draftId
        ? "Draft #" + response.draftId + " saved for owner review."
        : "Media generated. Approval Queue draft not saved."}
      Nothing has been published.
    </p>

    <div className="grid gap-5 lg:grid-cols-2">

      {response.creative.post && (

        <div className="space-y-3">
          <h4 className="font-bold">Instagram Post</h4>

          <img
            src={response.creative.post.imageUrl}
            alt="Generated Instagram advertisement"
            className="w-full max-w-sm rounded-xl border"
          />

          <a
            href={response.creative.post.imageUrl}
            download
            className="underline text-sm block"
          >
            Download Post
          </a>
        </div>

      )}

      {response.creative.reel && (

        <div className="space-y-3">

          <h4 className="font-bold">Instagram Reel</h4>

          <video
            src={response.creative.reel.videoUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full max-w-xs rounded-xl border bg-black"
          />

          <a
            href={response.creative.reel.videoUrl}
            download
            className="underline text-sm block"
          >
            Download Reel
          </a>

        </div>

      )}

    </div>
  </div>

)}

{response?.results?.filter(result => result.department === "Content Engine").map((result, index) => (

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

<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Additional agent reports</summary><div className="mt-4 space-y-4">
{response?.results?.filter(result => result.department !== "Content Engine").map((result, index) => (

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

</div></details>
    </section>
  );
}
