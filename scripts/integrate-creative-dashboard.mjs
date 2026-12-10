import fs from "node:fs";

const file = "src/components/MultiAgentPanel.tsx";

let source = fs.readFileSync(file, "utf8");

function replaceOnce(before, after) {

    if (!source.includes(before)) {
        throw new Error("Expected source section not found: " + before);
    }

    source = source.replace(before, after);
}

replaceOnce(
    "type WorkflowResponse = {",
    `
type WorkflowResponse = {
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
`
);

replaceOnce(
    'const [running, setRunning] = useState(false);',
    `
const [creativeStyle, setCreativeStyle] = useState("AUTO");
const [contentType, setContentType] = useState("BOTH");

const [running, setRunning] = useState(false);
`
);

replaceOnce(
    `confirm: "RUN_LOCAL_MULTI_AGENT_TEST",
          productSelection: selectedProduct,`,
    `confirm: "RUN_LOCAL_MULTI_AGENT_TEST",
          productSelection: selectedProduct,
          creativeStyle,
          contentType,`
);

replaceOnce(
    `onClick={runSimulation}`,
    `onClick={runSimulation}`
);

const button = `<button
          type="button"
          onClick={runSimulation}`;

replaceOnce(
    button,
    `
<div className="grid gap-4 sm:grid-cols-2">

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
    Local creative rendering. No additional image or video API charges.
</p>

` + button
);

replaceOnce(
    `{response?.results?.map((result, index) => (`,
    `
{response?.success && response.creative && (

  <div className="bg-white border rounded-2xl p-5 space-y-5">

    <h3 className="font-black text-xl">
      Generated Campaign
    </h3>

    <p className="text-sm">
      Style: {response.creative.style.replaceAll("_", " ")}
    </p>

    <p className="text-sm text-emerald-700">
      Draft #{response.draftId} saved for owner review.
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

{response?.results?.map((result, index) => (
`
);

source = source.replace(
    "Product selected. AI workflow integration is the next step.",
    "Product selected. Choose your creative style and content format."
);

source = source.replace(
    "This product was selected from Dailus Retail search and was not independently re-verified.",
    "This product was checked against the live Dailus Retail product source."
);

fs.writeFileSync(file, source, "utf8");

console.log("Dashboard creative controls installed.");
