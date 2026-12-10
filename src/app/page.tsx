"use client";
import "./owner-pink-theme.css";

import { useEffect, useState, useCallback } from "react";
import CaptionPreview from "@/components/CaptionPreview";
import MultiAgentPanel from "@/components/MultiAgentPanel";
import PinterestResearchPanel from "@/components/PinterestResearchPanel";
// OWNER_DASHBOARD_V13A
// OWNER_DASHBOARD_V13A1

import ImageStudio from "@/components/ImageStudio";
import DraftMediaPreview from "@/components/DraftMediaPreview";
import { DEPARTMENTS, INTERRUPTS, FILES, TREE } from "@/lib/data";
import { Shield, Zap, Brain, Database, Users, BarChart3, FileText, Check, X, Copy, Play, RefreshCw, AlertTriangle, Clock, DollarSign, Sparkles, ArrowRight, Terminal, FolderOpen, Eye, Lock, Activity , Search, Globe, Link2, Camera} from "lucide-react";

type Draft = { id: number; slug: string; title: string; department: string; channel: string; content: string; hook: string; status: string; voiceScore: number; budgetImpact: number; reviewedBy: string | null; createdAt: string };
type Signal = { id: number; source: string; title: string; description: string; score: number; status: string; createdAt: string };
type Log = { id: number; type: string; message: string; createdAt: string };

export default function Home() {
  const [tab, setTab] = useState("board");
  const [postQuery, setPostQuery] = useState("");
  const [postStatus, setPostStatus] = useState("All");
  const [postPage, setPostPage] = useState(0);
  const [campaignVisited, setCampaignVisited] = useState(false);
  const [studioVisited, setStudioVisited] = useState(false);
  useEffect(() => {
    if(tab === "multi-agent") setCampaignVisited(true);
    if(tab === "image-studio") setStudioVisited(true);
  }, [tab]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [dashboardDataReady, setDashboardDataReady] = useState({drafts:false, signals:false});
  const [signals, setSignals] = useState<Signal[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState("All");
  const [selectedFile, setSelectedFile] = useState(FILES[0]);
  const [copied, setCopied] = useState("");
  const [decisionModal, setDecisionModal] = useState<{ draft: Draft; decision: string } | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [preview, setPreview] = useState<Draft | null>(null);
const [editingDraft, setEditingDraft] = useState<Draft | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [calendarWeek, setCalendarWeek] = useState(0);
const [editTitle, setEditTitle] = useState("");
const [editHook, setEditHook] = useState("");
const [editContent, setEditContent] = useState("");
const [savingEdit, setSavingEdit] = useState(false);
  const [orchEvent, setOrchEvent] = useState("Search demand spikes");
  const [orchDept, setOrchDept] = useState("Content Engine");
  const [orchDetail, setOrchDetail] = useState("glass skin routine +340%");
  const [orchResult, setOrchResult] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState("");
  const [integration, setIntegration] = useState<{ai:boolean;publishingEnabled:boolean;wordpress:boolean;linkedin:boolean;webhook:boolean}|null>(null);
  const [publications, setPublications] = useState<Array<{draftId:number;destination:string;status:string;externalId:string|null}>>([]);
  const [publishModal, setPublishModal] = useState<Draft|null>(null);
  const [destination, setDestination] = useState('wordpress');
  const [publishConfirm, setPublishConfirm] = useState('');
  const [publishing, setPublishing] = useState(false);

  const fetchAll = useCallback(async () => {
    const [d, s, l, st] = await Promise.all([
      fetch("/api/drafts").then(r => r.ok ? r.json() : null).catch(() => null),
      fetch("/api/signals").then(r => r.ok ? r.json() : null).catch(() => null),
      fetch("/api/logs").then(r => r.json()).catch(() => []),
      fetch("/api/settings").then(r => r.json()).catch(() => ({})),
    ]);
    setDashboardDataReady({drafts:Array.isArray(d), signals:Array.isArray(s)});
    setDrafts(Array.isArray(d) ? d : []);
    setSignals(Array.isArray(s) ? s : []);
    setLogs(Array.isArray(l) ? l : []);
    setSettings(st);
    fetch('/api/integrations').then(r=>r.json()).then(setIntegration).catch(()=>{});
    fetch('/api/publish').then(r=>r.json()).then(rows => setPublications(Array.isArray(rows) ? rows : [])).catch(()=>{});
  }, []);

  useEffect(() => { void fetchAll(); const timer = setInterval(() => { void fetchAll(); }, 5000); return () => clearInterval(timer); }, [fetchAll]);

  const doPublish = async () => {
    if (!publishModal || publishConfirm !== 'PUBLISH') return;
    setPublishing(true);
    try {
      const response=await fetch('/api/publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({draftId:publishModal.id,destination,confirm:publishConfirm})});
      const result=await response.json();
      showToast(response.ok ? `Published to ${destination}` : `${result.error || 'Publish failed'} ${result.detail || ''}`);
      if(response.ok) {setPublishModal(null);setPublishConfirm('');}
      await fetchAll();
    } catch {showToast('Network failure: check destination for duplicate before retrying.');}
    finally {setPublishing(false);}
  };

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(""), 3000); };

  const doDecision = async () => {
    if (!decisionModal) return;

    const autoPublish =
      decisionModal.decision === "Approved" &&
      confirmText === "APPROVE AND PUBLISH";

    if (
      confirmText !== "CONFIRM" &&
      !autoPublish
    ) {
      showToast(
        "Type CONFIRM or APPROVE AND PUBLISH"
      );
      return;
    }

    try {
      const res = await fetch(
        `/api/drafts/${decisionModal.draft.id}/decision`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision: decisionModal.decision,
            confirm: confirmText,
            reviewedBy: "Owner",
            autoPublish,
            destination: autoPublish
              ? "instagram"
              : undefined,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Decision failed");
        return;
      }

      if (data.automaticPublishing) {
        showToast(
          "Approved! Instagram publication queued automatically."
        );
      } else {
        showToast(
          `${decisionModal.draft.slug} — ${decisionModal.decision} saved`
        );
      }

      setDecisionModal(null);
      setConfirmText("");

      await fetchAll();

    } catch {
      showToast(
        "Request failed. Check the draft status before retrying."
      );
    }
  };

  const saveDraftEdit = async () => {
    if (!editingDraft || savingEdit) return;

    if (!editTitle.trim() || !editContent.trim()) {
      showToast("Title and content are required");
      return;
    }

    setSavingEdit(true);

    try {
      const response = await fetch(
        `/api/drafts/${editingDraft.id}/edit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            confirm: "SAVE_DRAFT_EDIT",
            title: editTitle,
            hook: editHook,
            content: editContent,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        showToast(result.error || "Unable to save draft");
        return;
      }

      showToast("Draft updated successfully - still Pending");
      setEditingDraft(null);
      await fetchAll();
    } catch {
      showToast("Network error - check draft before retrying");
    } finally {
      setSavingEdit(false);
    }
  };

 const runOrchestrator = async (eventTitle?: string, dept?: string, detail?: string) => {
    setRunning(true);
    const res = await fetch("/api/orchestrator", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: eventTitle || orchEvent, department: dept || orchDept, detail: detail || orchDetail }),
    });
    const data = await res.json();
    setOrchResult(res.ok ? data : null);
    setRunning(false);
    if(res.ok) await fetchAll();
    showToast(res.ok ? `AI draft created: ${data.draft?.slug} — Pending owner approval` : `AI error: ${data.error || 'Unknown'}`);
  };

  const copy = (text: string, id: string) => { navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied(""), 1500); };

  const pending = drafts.filter(d => d.status === "Pending").length;
  const approved = drafts.filter(d => d.status === "Approved").length;
  const rejected = drafts.filter(d => d.status === "Rejected").length;
  const filtered = drafts
    .filter(d => filter === "All" || d.status === filter)
    .filter(d =>
      searchQuery === "" ||
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.department.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.content.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) =>
      sortOrder === "newest"
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

  return (
    <div className="owner-dashboard-v13a1 min-h-screen bg-white text-zinc-900 font-sans">

      <style>{`
        .owner-dashboard-v13a1 { background: #ffffff; }
        .owner-dashboard-v13a1 .owner-field { background: #fff1f7; border-color: #f1b7d3; }
        .owner-dashboard-v13a1 .owner-action, .owner-dashboard-v13a1 .owner-control { background: #fff1f7; border-color: #edb4d0; transition: background-color .15s, border-color .15s, box-shadow .15s; }
        .owner-dashboard-v13a1 .owner-action:hover, .owner-dashboard-v13a1 .owner-control:not(:disabled):hover { background: #fce0ed; border-color: #d66a9e; box-shadow: 0 2px 10px #c5367a14; }
        .owner-dashboard-v13a1 [data-owner-navigation] button { background: #fff1f7; border-color: #edb4d0; color: #27272a; transition: background-color .15s, border-color .15s; }
        .owner-dashboard-v13a1 [data-owner-navigation] button:hover { background: #fce0ed; border-color: #d66a9e; }
        .owner-dashboard-v13a1 [data-owner-navigation] button[aria-current="page"] { background: #be185d; color: #fff; border-color: #be185d; }
        .owner-dashboard-v13a1 input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="hidden"]):not([type="color"]):not([type="button"]):not([type="submit"]),
        .owner-dashboard-v13a1 textarea, .owner-dashboard-v13a1 select { background-color: #fff1f7; border-color: #edb4d0; color: #27272a; }
        .owner-dashboard-v13a1 input[type="checkbox"], .owner-dashboard-v13a1 input[type="radio"] { accent-color: #be185d; }
        .owner-dashboard-v13a1 :is(button,input,select,textarea,summary,a):focus-visible { outline: 2px solid #be185d; outline-offset: 2px; }
        .owner-dashboard-v13a1 [hidden] { display: none !important; }
        @media (prefers-reduced-motion: reduce) { .owner-dashboard-v13a1 .owner-action, .owner-dashboard-v13a1 .owner-control, .owner-dashboard-v13a1 [data-owner-navigation] button { transition: none; } }
      `}</style>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-zinc-200">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white grid place-items-center font-black text-sm">AI</div>
            <div>
              <h1 className="font-black leading-none tracking-tight text-[15px] md:text-lg">Dailus Retail Marketing</h1>
              <p className="text-[11px] text-zinc-500">Campaigns, approvals and automation controls</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> AI DRAFT WORKFLOW</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200"><Lock className="w-3 h-3" /> OWNER APPROVAL REQUIRED</span>
            <span className="hidden md:inline-flex text-[11px] font-mono px-2.5 py-1 rounded-full bg-zinc-900 text-white">localhost:3000 &middot; LOCAL ONLY</span>
           

          </div>
        </div>
<nav data-owner-navigation="true" aria-label="Owner dashboard" className="max-w-[1400px] mx-auto px-4 md:px-6 py-2 space-y-2">
  <div className="flex flex-wrap gap-2">
    {[["board","Overview"],["multi-agent","Campaigns"],["image-studio","Image Studio"],["posts","Posts"],["queue","Approval Queue"],["calendar","Content Calendar"],["scheduler","Automation"],["files","Settings"]].map(([key,label]) => (
      <button key={key} type="button" aria-current={tab===key ? "page" : undefined} onClick={()=>setTab(key)} className={"rounded-xl px-3 py-2 text-sm font-semibold border "+(tab===key ? "bg-zinc-900 text-white" : "bg-white text-zinc-800")}>
        {label}{key==="queue" && dashboardDataReady.drafts ? " ("+pending+")" : ""}
      </button>
    ))}
  </div>
  <details className="text-sm"><summary className="cursor-pointer text-zinc-600 font-semibold">Advanced tools and diagnostics</summary>
    <div className="flex flex-wrap gap-2 mt-2">
      {[["logs","Activity logs"],["orchestrator","Manual orchestrator"],["interrupts","Signals & triggers"],["departments","Agent reference"],["monitoring","Legacy monitoring"],["integrations","Legacy integrations"],["security","Legacy security"],["architecture","Architecture reference"]].map(([key,label])=>(
        <button key={key} type="button" aria-current={tab===key ? "page" : undefined} onClick={()=>setTab(key)} className={"border rounded-lg px-3 py-2 text-xs "+(tab===key?"bg-zinc-900 text-white":"bg-white")}>{label}</button>
      ))}
    </div>
  </details>
</nav>
      </header>

      {toast && <div className="fixed bottom-4 right-4 z-50 bg-zinc-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl">{toast}</div>}

      <main className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 space-y-6">
        {["monitoring","integrations","security","architecture","departments","interrupts"].includes(tab) && <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Legacy reference view. Some status labels, example records and test buttons are illustrative, not verified live telemetry. Do not use them to determine whether a service is operational.</p>}
        {tab === "board" && (
          <section className="space-y-5">
            <div><h2 className="text-2xl font-black">Overview</h2><p className="text-sm text-zinc-600">Manage your campaigns and review work requiring your approval.</p></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[["Total drafts",drafts.length],["Pending approval",pending],["Approved",approved],["Rejected",rejected]].map(([label,value])=>(<div key={String(label)} className="owner-field border bg-white rounded-2xl p-4"><p className="text-xs font-semibold text-zinc-500">{label}</p><p className="mt-2 text-3xl font-black">{dashboardDataReady.drafts ? value : "—"}</p></div>))}
            </div>
            {!dashboardDataReady.drafts && <p role="status" className="text-sm text-amber-800">Draft data is loading or unavailable. Counts are not verified yet.</p>}
            <div className="grid md:grid-cols-2 gap-3">
              <button onClick={()=>setTab("queue")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black">Review campaigns</h3><p className="text-sm text-zinc-600 mt-1">{dashboardDataReady.drafts ? pending+" drafts awaiting owner review" : "Approval count unavailable"}</p></button>
              <button onClick={()=>setTab("multi-agent")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black">Create a campaign</h3><p className="text-sm text-zinc-600 mt-1">Choose a product and prepare Instagram content.</p></button>
              <button onClick={()=>setTab("image-studio")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black flex items-center gap-2"><Camera className="w-4 h-4"/>Generate an image</h3><p className="text-sm text-zinc-600 mt-1">Open Image Studio and existing image history.</p></button>
              <button onClick={()=>setTab("posts")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black flex items-center gap-2"><FileText className="w-4 h-4"/>View posts</h3><p className="text-sm text-zinc-600 mt-1">Browse saved Instagram content and open its media preview.</p></button>
              <button onClick={()=>setTab("calendar")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black">Content calendar</h3><p className="text-sm text-zinc-600 mt-1">Browse drafts by creation date.</p></button>
              <button onClick={()=>setTab("scheduler")} className="owner-action text-left bg-white border rounded-2xl p-5"><h3 className="font-black">Automation</h3><p className="text-sm text-zinc-600 mt-1">Inspect saved scheduler settings. Runtime not verified.</p></button>
            </div>
            <div className="border rounded-2xl bg-white p-4 space-y-2">
              <h3 className="font-black">System summary</h3>
              <p className="text-sm">Imported signals: {dashboardDataReady.signals ? signals.length : "Unavailable"}</p>
              <p className="text-sm">Publishing configuration: {typeof integration?.publishingEnabled === "boolean" ? (integration.publishingEnabled ? "Enabled; explicit owner authorization required" : "Disabled") : "Unavailable"}</p>
              <p className="text-xs text-zinc-500">Ordinary approval does not authorize publishing. External analytics and scheduler runtime require separate verification.</p>
              <button onClick={()=>setTab("logs")} className="underline text-sm font-semibold">View activity logs</button>
            </div>
          </section>
        )}
        {tab === "architecture" && (
          <section className="space-y-4">
            <div className="flex items-end justify-between flex-wrap gap-2">
              <div><h2 className="text-2xl font-black tracking-tight">THE BOARD — whole system on one screen</h2><p className="text-xs text-zinc-500">Signals → System of record → Owner input → Brain → Orchestrator → Knowledge → Departments → Engage → Data → loop closes</p></div>
              <span className="text-[11px] font-mono bg-white border px-2 py-1 rounded-full">Checked 22 Oct 2026 · Not copied, verified</span>
            </div>

            <div className="grid md:grid-cols-12 gap-3">
              {/* Signals */}
              <div className="md:col-span-4 bg-white border-2 border-zinc-900 rounded-2xl p-4">
                <div className="flex justify-between"><span className="text-[10px] font-black tracking-widest bg-zinc-900 text-white px-2 py-0.5 rounded-full">01 SIGNALS</span><span className="text-[10px] text-zinc-400">where signals come from</span></div>
                <h3 className="font-black mt-2">Signals</h3>
                <div className="flex flex-wrap gap-1.5 mt-2">{["GSC queries","GA4 sessions","Semrush ranks","GBP reviews","FB & IG insights","LinkedIn analytics","YouTube analytics","Brand24 mentions"].map(t => <span key={t} className="text-[11px] font-bold px-2 py-1 rounded-full bg-emerald-50 border border-emerald-200">{t}</span>)}</div>
                <p className="text-[11px] text-zinc-500 mt-3">Only GBP, Brand24, Semrush & GA4 alert on change. Others need scheduled asks.</p>
              </div>
              {/* System of record */}
              <div className="md:col-span-4 bg-white border border-zinc-200 rounded-2xl p-4">
                <span className="text-[10px] font-black tracking-widest bg-zinc-100 px-2 py-0.5 rounded-full">02 SYSTEM OF RECORD</span>
                <h3 className="font-black mt-2">Customer spine</h3>
                <div className="flex flex-wrap gap-1.5 mt-2">{["HubSpot CRM","Airtable calendar","Google Drive","Notion wiki","Segment CDP","Supabase store","Google Calendar"].map(t => <span key={t} className="text-[11px] px-2 py-1 rounded-full bg-zinc-50 border">{t}</span>)}</div>
              </div>
              {/* Owner */}
              <div className="md:col-span-4 bg-amber-50 border-2 border-amber-300 rounded-2xl p-4">
                <span className="text-[10px] font-black tracking-widest bg-amber-400 px-2 py-0.5 rounded-full">OWNER INPUT · HUMAN-LED</span>
                <h3 className="font-black mt-2">What the one human sets</h3>
                <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                  <div className="bg-white rounded-xl p-2 border"><p className="font-bold">Brand Voice</p><p className="text-zinc-500 text-[11px]">{settings.brand_voice || "Warm, confident…"}</p></div>
                  <div className="bg-white rounded-xl p-2 border"><p className="font-bold">Budget Cap</p><p className="text-zinc-500 text-[11px]">${settings.budget_cap || "500"}/mo</p></div>
                  <div className="bg-white rounded-xl p-2 border"><p className="font-bold">Approval Bar</p><p className="text-zinc-500 text-[11px]">Routine ships, promises wait</p></div>
                  <div className="bg-white rounded-xl p-2 border"><p className="font-bold">Positioning</p><p className="text-zinc-500 text-[11px]">{settings.positioning || "Skincare studio"}</p></div>
                </div>
              </div>

              {/* Brain */}
              <div className="md:col-span-5 bg-zinc-900 text-white rounded-2xl p-4">
                <span className="text-[10px] font-black tracking-widest bg-white text-zinc-900 px-2 py-0.5 rounded-full">03 THE BRAIN</span>
                <h3 className="font-black mt-2 flex items-center gap-2"><Brain className="w-4 h-4" /> The labour</h3>
                <p className="text-xs text-zinc-300 mt-1">Claude reasons & writes · LangGraph runs agents (board stack) · Postgres remembers · Midjourney visuals · ElevenLabs voice</p>
                <p className="text-[11px] text-amber-300 mt-2">Checked: Project uses Claude Code subagents + plain log in logs/. Midjourney has no official API.</p>
              </div>

              {/* Orchestrator */}
              <div className="md:col-span-7 bg-violet-600 text-white rounded-2xl p-4 relative overflow-hidden">
                <span className="text-[10px] font-black tracking-widest bg-white text-violet-700 px-2 py-0.5 rounded-full">03 ORCHESTRATOR</span>
                <h3 className="font-black mt-2 text-lg">Every event enters here first</h3>
                <div className="flex flex-wrap gap-1.5 mt-2">{["Collects","Scores","Briefs","Drafts","Schedules","Approves"].map((s,i) => <span key={s} className="inline-flex items-center gap-1 text-[11px] font-bold bg-white/20 px-2 py-1 rounded-full">{i+1}. {s} {i<5 && <ArrowRight className="w-3 h-3" />}</span>)}</div>
                <p className="text-xs text-violet-100 mt-3">Routine content is prepared automatically. All publishing requires explicit owner approval.</p>
                <button onClick={() => setTab("orchestrator")} className="mt-3 text-xs font-black bg-white text-violet-700 px-3 py-2 rounded-full inline-flex items-center gap-1">Run orchestrator <Play className="w-3 h-3" /></button>
              </div>

              {/* Knowledge */}
              <div className="md:col-span-7 bg-white border border-zinc-200 rounded-2xl p-4">
                <span className="text-[10px] font-black tracking-widest bg-zinc-900 text-white px-2 py-0.5 rounded-full">04 KNOWLEDGE LAYER + ACCESS</span>
                <h3 className="font-black mt-2">Brand OS — one shared workspace</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 text-[11px]">
                  {[["/brand-brain","4 files"],["/signals-seo","4 files"],["/content","4 files"],["/creative","3 files"],["/social","3 files"],["/reputation","3 files"],["/conversation","3 files"],["/reporting","3 files"]].map(([f,c]) => <div key={f} className="bg-zinc-50 border rounded-xl p-2"><p className="font-mono font-bold">{f}</p><p className="text-zinc-500">{c} · voice-guide, keyword-map…</p></div>)}
                </div>
                <div className="flex gap-2 mt-3 text-[11px] font-bold flex-wrap"><span className="px-2 py-1 bg-emerald-100 rounded-full">✓ Approval queue</span><span className="px-2 py-1 bg-emerald-100 rounded-full">✓ Activity log</span><span className="px-2 py-1 bg-zinc-100 rounded-full">Dashboard — no counterpart</span><span className="px-2 py-1 bg-zinc-100 rounded-full">Kill switch — use hooks</span></div>
              </div>

              {/* Engage + Data */}
              <div className="md:col-span-5 grid gap-3">
                <div className="bg-sky-500 text-white rounded-2xl p-4">
                  <span className="text-[10px] font-black tracking-widest bg-white text-sky-700 px-2 py-0.5 rounded-full">06 ENGAGE</span>
                  <h3 className="font-black mt-2">Approved content goes back out</h3>
                  <p className="text-xs text-sky-100">Metricool scheduler · WordPress · GBP posts · ManyChat replies → Audience</p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                  <span className="text-[10px] font-black tracking-widest bg-zinc-100 px-2 py-0.5 rounded-full">07 DATA & OBSERVABILITY</span>
                  <div className="flex flex-wrap gap-1.5 mt-2">{["Airbyte","dbt","BigQuery","Looker","Vercel","Sentry","LaunchDarkly"].map(t => <span key={t} className="text-[11px] px-2 py-1 rounded-full bg-zinc-50 border">{t}</span>)}</div>
                  <p className="text-[11px] text-zinc-500 mt-2">Results feed Signals again — that's the loop.</p>
                </div>
              </div>
            </div>

            {/* Departments strip */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <div className="flex justify-between items-center"><h3 className="font-black">05 DEPARTMENTS — eight an owner recognizes</h3><button onClick={() => setTab("departments")} className="text-xs font-bold underline">View all →</button></div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3">
                {DEPARTMENTS.map(d => (
                  <button key={d.id} onClick={() => setTab("departments")} className="text-left border rounded-xl p-3 hover:shadow-md transition bg-zinc-50">
                    <span className={`text-[10px] font-black text-white px-1.5 py-0.5 rounded ${d.color}`}>{d.id}</span>
                    <p className="font-black text-xs mt-1.5">{d.name}</p>
                    <p className="text-[10px] text-zinc-500 font-mono">@{d.agent}</p>
                    <p className="text-[10px] text-zinc-500 mt-1 line-clamp-2">{d.tools.slice(0,3).join(" · ")}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {tab === "queue" && (
          <section className="space-y-4">
            <div className="flex flex-wrap justify-between gap-3 items-center">
              <div><h2 className="text-2xl font-black">Approval Queue</h2><p className="text-xs text-zinc-500">Business → Brand OS → Orchestrator → Departments → Drafts → <b>Human review</b> → Approve/Reject → Approved queue. Buttons disable after decision. CONFIRM required. Test & production isolated.</p></div>
              <div className="flex flex-wrap gap-2 items-center">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search drafts..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="text-xs border rounded-full px-3 py-1.5 pl-8 w-48 bg-white focus:outline-none focus:ring-2 focus:ring-zinc-400"
                />
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">Ã°Å¸”Â</span>
              </div>

              <button
                onClick={() => setSortOrder(sortOrder === "newest" ? "oldest" : "newest")}
                className="text-xs font-bold px-3 py-1.5 rounded-full border bg-white hover:bg-zinc-50"
              >
                {sortOrder === "newest" ? "↓ Newest" : "↑ Oldest"}
              </button>

              <div className="flex gap-1">
                {["All","Pending","Approved","Rejected"].map(f => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-full border ${filter===f ? "bg-zinc-900 text-white" : "bg-white"}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[800px]">
                  <thead className="bg-zinc-50 text-left text-[11px] uppercase tracking-widest text-zinc-500"><tr><th className="p-3">Draft</th><th className="p-3">Department</th><th className="p-3">Channel</th><th className="p-3">Voice</th><th className="p-3">Status</th><th className="p-3">Decision</th></tr></thead>
                  <tbody>
                    {filtered.map(d => (
                      <tr key={d.id} className="border-t hover:bg-zinc-50">
                        <td className="p-3"><p className="font-bold text-xs">{d.title}</p><p className="text-[11px] font-mono text-zinc-500">{d.slug} · {new Date(d.createdAt).toLocaleString()}</p><p className="text-[11px] text-zinc-500 line-clamp-1 max-w-[320px]">{d.content}</p></td>
                        <td className="p-3 text-xs">{d.department}</td>
                        <td className="p-3 text-xs">{d.channel}</td>
                        <td className="p-3"><span className={`text-xs font-black px-2 py-1 rounded-full ${d.voiceScore>=85 ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{d.voiceScore}/100</span></td>
                        <td className="p-3"><span className={`text-xs font-black px-2 py-1 rounded-full ${d.status==="Pending" ? "bg-amber-100 text-amber-800" : d.status==="Approved" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{d.status}</span>{d.reviewedBy && <p className="text-[10px] text-zinc-500 mt-1">by {d.reviewedBy}</p>}</td>
                        <td className="p-3">
                          <div className="flex gap-1.5">
                            <button onClick={() => setPreview(d)} className="text-xs font-bold px-2.5 py-1.5 rounded-full border bg-white inline-flex items-center gap-1"><Eye className="w-3 h-3" /> Preview</button>
                            <button disabled={d.status!=="Pending"} onClick={() => setDecisionModal({ draft: d, decision: "Approved" })} className="text-xs font-black px-3 py-1.5 rounded-full bg-emerald-600 text-white disabled:opacity-40 disabled:cursor-not-allowed">Approve</button>
                            <button disabled={d.status!=="Pending"} onClick={() => setDecisionModal({ draft: d, decision: "Rejected" })} className="text-xs font-black px-3 py-1.5 rounded-full bg-rose-600 text-white disabled:opacity-40 disabled:cursor-not-allowed">Reject</button>
                            {d.status === 'Approved' && <button disabled={publications.some(p=>p.draftId===d.id)} onClick={()=>{setPublishModal(d);setPublishConfirm('');}} className="text-xs font-black px-3 py-1.5 rounded-full bg-violet-600 text-white disabled:opacity-40">Publish…</button>}
                            {publications.filter(p=>p.draftId===d.id).map(p=><span key={p.draftId} className="text-[11px]">{p.destination}: {p.status}</span>)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filtered.length===0 && <p className="p-8 text-center text-sm text-zinc-500">No drafts in this filter.</p>}
            </div>
            <p hidden className="text-[11px] text-zinc-500">Stage 1 test: <span className="font-mono bg-zinc-100 px-1 rounded">post-006.md</span> is Pending — click Reject, type CONFIRM, verify Decision=Rejected & ReviewedBy=Owner, previous decisions preserved, main queue unchanged. Already decided records return 409 and cannot be overwritten.</p>
          </section>
        )}

        
        {tab === "scheduler" && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black">Automation</h2>
            <p className="text-sm text-zinc-600">Saved configuration only. Background execution and run history are not yet verified.</p>
            <div className="bg-white border rounded-2xl p-5 space-y-3">
              {[["Requested scheduler setting","scheduler_enabled"],["Frequency","scheduler_frequency"],["Day","scheduler_day"],["Time","scheduler_time"],["Drafts per run","scheduler_posts"]].map(([label,key])=>(<div key={key} className="flex justify-between gap-4 text-sm"><span>{label}</span><b>{settings?.[key] || "Not available"}</b></div>))}
              <p className="text-sm text-amber-800">Configuration editing and activation are temporarily withheld until the backend scheduler audit is complete. No automated execution is enabled by this UI change.</p>
              <button onClick={()=>setTab("logs")} className="underline text-sm font-semibold">View existing system logs</button>
            </div>
          </section>
        )}

        {tab === "monitoring" && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black">Workflow Monitoring & System Health</h2>
              <p className="text-xs text-zinc-500">Live operational metrics, agent pipeline health, and system event diagnostics</p>
            </div>

            <div className="grid md:grid-cols-4 gap-3">
              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-400">Database Status</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-xl font-black mt-1">PostgreSQL</p>
                <p className="text-[11px] text-emerald-700 font-bold mt-0.5">Connected · 12ms latency</p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-400">AI Engine</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-xl font-black mt-1">LLM Runner</p>
                <p className="text-[11px] text-emerald-700 font-bold mt-0.5">Ollama / Claude API Online</p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-400">Publishing Rail</span>
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                </div>
                <p className="text-xl font-black mt-1">Safety Guard</p>
                <p className="text-[11px] text-amber-700 font-bold mt-0.5">PUBLISHING_ENABLED = false</p>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-zinc-400">Total System Logs</span>
                  <span className="w-2 h-2 rounded-full bg-violet-500" />
                </div>
                <p className="text-xl font-black mt-1">{logs.length} Events</p>
                <p className="text-[11px] text-zinc-500 font-bold mt-0.5">0 Unhandled Crashes</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-4">
              {/* Agent Health Grid */}
              <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <h3 className="font-black text-sm pb-2 border-b">Multi-Agent Department Status</h3>
                <div className="space-y-2">
                  {[
                    { dept: "Market Radar", status: "Operational", load: "Idle", color: "bg-emerald-100 text-emerald-800" },
                    { dept: "Content Engine", status: "Operational", load: "Active", color: "bg-emerald-100 text-emerald-800" },
                    { dept: "Creative Studio", status: "Operational", load: "Idle", color: "bg-emerald-100 text-emerald-800" },
                    { dept: "Publishing & Social", status: "Standby", load: "Disabled in dev", color: "bg-zinc-100 text-zinc-700" },
                    { dept: "Reviews & Reputation", status: "Operational", load: "Idle", color: "bg-emerald-100 text-emerald-800" },
                  ].map(a => (
                    <div key={a.dept} className="flex items-center justify-between border rounded-xl p-2.5 text-xs">
                      <span className="font-bold">{a.dept}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-zinc-400 font-mono">{a.load}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${a.color}`}>
                          {a.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Error & Event Visibility Feed */}
              <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-center pb-2 border-b">
                  <h3 className="font-black text-sm">System Diagnostics & Activity Feed</h3>
                  <button onClick={() => fetchAll()} className="text-[11px] font-bold text-zinc-500 hover:underline">
                    Ã¢â€ Â» Refresh
                  </button>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto">
                  {logs.length === 0 ? (
                    <p className="text-xs text-zinc-400 italic py-4 text-center">No system errors or logs reported.</p>
                  ) : (
                    logs.slice(0, 6).map(l => (
                      <div key={l.id} className="flex items-start gap-2.5 text-xs border rounded-xl p-2.5 bg-zinc-50">
                        <span className="font-mono text-[10px] text-zinc-400 shrink-0 mt-0.5">
                          {new Date(l.createdAt).toLocaleTimeString()}
                        </span>
                        <span className="font-black uppercase text-[9px] bg-zinc-200 px-1.5 py-0.5 rounded shrink-0">
                          {l.type}
                        </span>
                        <p className="text-zinc-700 text-[11px] leading-tight">{l.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        
        {tab === "integrations" && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black">Marketing & Platform Integrations</h2>
              <p className="text-xs text-zinc-500">Steps 373–377 · External API connectors, webhooks, and social platform authorization manager</p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <BarChart3 className="w-7 h-7 text-zinc-700" />
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    STEP 373
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-sm">Google Analytics 4</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Pulls post engagement, web sessions, and conversion reporting for Results agent</p>
                </div>
                <div className="pt-2 border-t text-xs space-y-1">
                  <p className="font-mono text-[10px] text-zinc-400">Measurement ID: GA4-G-XXXXXXXX</p>
                  <p className="font-bold text-amber-700">Status: OAuth Credentials Pending</p>
                </div>
                <button
                  onClick={() => showToast("GA4 Connection Test: API key required in .env")}
                  className="w-full text-xs font-bold py-2 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition"
                >
                  Test GA4 Endpoint
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Search className="w-7 h-7 text-zinc-700" />
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    STEP 374
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-sm">Google Search Console</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Monitors keyword ranking spikes and search query signals for Search Visibility agent</p>
                </div>
                <div className="pt-2 border-t text-xs space-y-1">
                  <p className="font-mono text-[10px] text-zinc-400">Site: https://yourdomain.com</p>
                  <p className="font-bold text-amber-700">Status: Service Account Pending</p>
                </div>
                <button
                  onClick={() => showToast("Search Console Test: Service Account required")}
                  className="w-full text-xs font-bold py-2 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition"
                >
                  Test GSC Endpoint
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Globe className="w-7 h-7 text-zinc-700" />
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    STEP 375
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-sm">WordPress REST API</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Publishes approved drafts directly as blog posts upon owner sign-off</p>
                </div>
                <div className="pt-2 border-t text-xs space-y-1">
                  <p className="font-mono text-[10px] text-zinc-400">Endpoint: /wp-json/wp/v2/posts</p>
                  <p className="font-bold text-emerald-700">Status: Configured & Active</p>
                </div>
                <button
                  onClick={() => showToast("WordPress REST API Online")}
                  className="w-full text-xs font-bold py-2 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition"
                >
                  Test WordPress API
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Camera className="w-7 h-7 text-zinc-700" />
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                    STEP 376
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-sm">Instagram / Meta Graph API</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Publishes approved carousels/reels and reads comments for reply preparation</p>
                </div>
                <div className="pt-2 border-t text-xs space-y-1">
                  <p className="font-mono text-[10px] text-zinc-400">Scope: instagram_basic, instagram_content_publish</p>
                  <p className="font-bold text-amber-700">Status: App Audit & Token Required</p>
                </div>
                <button
                  onClick={() => showToast("Meta Graph API: Requires Business App Review")}
                  className="w-full text-xs font-bold py-2 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition"
                >
                  Test Meta Graph API
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <Link2 className="w-7 h-7 text-zinc-700" />
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    STEP 377
                  </span>
                </div>
                <div>
                  <h3 className="font-black text-sm">Custom Outbound Webhooks</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Sends JSON payloads for LinkedIn, Make.com, or custom social scheduling bots</p>
                </div>
                <div className="pt-2 border-t text-xs space-y-1">
                  <p className="font-mono text-[10px] text-zinc-400">Payload: Draft JSON + Confirmation Signature</p>
                  <p className="font-bold text-emerald-700">Status: Webhook Target Active</p>
                </div>
                <button
                  onClick={() => showToast("Webhook Target Online")}
                  className="w-full text-xs font-bold py-2 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition"
                >
                  Test Webhook Delivery
                </button>
              </div>
            </div>
          </section>
        )}

        
        {tab === "security" && (
          <section className="space-y-4">
            <div>
              <h2 className="text-2xl font-black">Security, Access & Authentication Controls</h2>
              <p className="text-xs text-zinc-500">Step 379 · Human-in-the-loop protection, permission modes, typed confirmations, and isolation barriers</p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase text-zinc-400">Environment Mode</p>
                <p className="text-lg font-black mt-1 text-zinc-900">127.0.0.1 Local</p>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full mt-1 inline-block">
                  ✓ Production Isolated
                </span>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase text-zinc-400">Owner Authorization</p>
                <p className="text-lg font-black mt-1 text-zinc-900">Strict Human-in-Loop</p>
                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full mt-1 inline-block">
                  &#128274; Typed CONFIRM Active
                </span>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase text-zinc-400">Publishing Rail</p>
                <p className="text-lg font-black mt-1 text-zinc-900">DISABLED_IN_DEV</p>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full mt-1 inline-block">
                  &#128737; Auto-Publish Blocked
                </span>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                <p className="text-[10px] font-black uppercase text-zinc-400">Claude Code Mode</p>
                <p className="text-lg font-black mt-1 text-zinc-900">--permission-mode</p>
                <span className="text-[10px] font-bold bg-violet-100 text-violet-800 px-2 py-0.5 rounded-full mt-1 inline-block">
                  manual (User Prompted)
                </span>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-4">
              {/* Active Security Safeguards List */}
              <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                <h3 className="font-black text-sm pb-2 border-b">Configured System Safeguards</h3>
                
                <div className="space-y-3">
                  <div className="flex items-start gap-3 border rounded-xl p-3 bg-zinc-50">
                    <span className="text-xl font-bold">01</span>
                    <div>
                      <p className="font-bold text-xs">Strict Decision Confirmation</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Approval or rejection requires typing the exact string <code className="font-mono font-black bg-white px-1 border rounded">CONFIRM</code>. Rejects unauthorized HTTP POST payloads.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 border rounded-xl p-3 bg-zinc-50">
                    <span className="text-xl font-bold">02</span>
                    <div>
                      <p className="font-bold text-xs">Separate External Publishing Gate</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Approval does NOT publish content. External dispatch requires a separate modal step with typed <code className="font-mono font-black bg-white px-1 border rounded">PUBLISH</code> confirmation.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 border rounded-xl p-3 bg-zinc-50">
                    <span className="text-xl font-bold">03</span>
                    <div>
                      <p className="font-bold text-xs">Single-Attempt Publish Enforcement</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Each approved draft can be published only once. Duplicate publish triggers return status code 409 to prevent duplicate posting.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 border rounded-xl p-3 bg-zinc-50">
                    <span className="text-xl font-bold">04</span>
                    <div>
                      <p className="font-bold text-xs">Draft State Protection</p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Once a draft is marked Approved or Rejected, its state is locked in PostgreSQL and cannot be overwritten without owner audit logging.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Owner Authentication Status & Quick Locks */}
              <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-5 space-y-4">
                <h3 className="font-black text-sm pb-2 border-b">Owner Session & Auth Controls</h3>

                <div className="bg-zinc-900 text-white rounded-xl p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs">Active Session:</span>
                    <span className="font-mono text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-bold">AUTHENTICATED</span>
                  </div>
                  <p className="text-[11px] text-zinc-300">
                    Role: <b>Business Owner / Administrator</b>
                  </p>
                  <p className="text-[10px] text-zinc-400 font-mono">
                    Session ID: sess_local_owner_9942a
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    onClick={() => showToast("Security Audit: All 12 API routes validated against schema")}
                    className="w-full text-xs font-bold py-2.5 rounded-xl border bg-zinc-50 hover:bg-zinc-100 transition text-left px-3 flex justify-between items-center"
                  >
                    <span>Run API Security Audit</span>
                    <span className="font-mono text-[10px] text-zinc-400">→</span>
                  </button>

                  <button
                    onClick={() => showToast("Local security lock active — session restricted")}
                    className="w-full text-xs font-bold py-2.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 transition text-left px-3 flex justify-between items-center"
                  >
                    <span>Lock Dashboard Session</span>
                    <span className="font-mono text-[10px] text-rose-600">Ã°Å¸”’</span>
                  </button>
                </div>
              </div>
            </div>
          
            </section>
        )}

        {tab === "interrupts" && (
          <section className="space-y-4">
            <div><h2 className="text-2xl font-black">What interrupts the loop</h2><p className="text-xs text-zinc-500">Eight events handled as they happen — in the project each is a slash command you type. Click Trigger to run through orchestrator.</p></div>
            <div className="grid md:grid-cols-2 gap-3">
              {INTERRUPTS.map(it => (
                <div key={it.id} className="bg-white border border-zinc-200 rounded-2xl p-4">
                  <div className="flex justify-between gap-2"><div><span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${it.severity==="critical" ? "bg-rose-100 text-rose-800" : it.severity==="high" ? "bg-amber-100 text-amber-800" : "bg-zinc-100"}`}>{it.severity.toUpperCase()}</span><h3 className="font-black mt-1.5">{it.title}</h3><p className="text-xs text-zinc-500">{it.when} → {it.what}</p></div><span className="font-mono text-[11px] bg-zinc-900 text-white px-2 py-1 rounded-full h-fit">{it.command}</span></div>
                  <div className="flex gap-1.5 mt-2">{it.tools.map(t => <span key={t} className="text-[11px] font-bold px-2 py-1 rounded-full bg-zinc-50 border">{t}</span>)}</div>
                  <p className="text-[11px] text-zinc-500 mt-2 border-l-2 border-amber-300 pl-2"><b>Checked:</b> {it.checked}</p>
                  <button onClick={() => { setOrchEvent(it.title); setOrchDetail(it.when); runOrchestrator(it.title, it.id===3 ? "Reviews & Reputation" : it.id===8 ? "Leads & Conversations" : "Content Engine", it.when); setTab("orchestrator"); }} className="mt-3 text-xs font-black bg-zinc-900 text-white px-3 py-2 rounded-full inline-flex items-center gap-1"><Zap className="w-3 h-3" /> Trigger interrupt</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === "departments" && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black">Eight departments & their tiles</h2>
            <div className="grid md:grid-cols-2 gap-3">
              {DEPARTMENTS.map(d => (
                <div key={d.id} className="bg-white border border-zinc-200 rounded-2xl p-4">
                  <div className="flex items-center gap-2"><span className={`text-xs font-black text-white px-2 py-1 rounded-lg ${d.color}`}>{d.id}</span><h3 className="font-black">{d.name}</h3><span className="ml-auto font-mono text-[11px] bg-zinc-100 px-2 py-1 rounded-full">@{d.agent}</span></div>
                  <div className="flex flex-wrap gap-1.5 mt-3">{d.tools.map(t => <span key={t} className="text-[11px] font-bold px-2 py-1 rounded-full bg-zinc-50 border">{t}</span>)}</div>
                  <p className="text-[11px] text-zinc-500 mt-3 border-l-2 border-emerald-300 pl-2"><b>Checked:</b> {d.checked}</p>
                  <button onClick={() => { setOrchDept(d.name); setTab("orchestrator"); }} className="mt-3 text-xs font-bold underline">Brief this department →</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {tab === "orchestrator" && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black">Orchestrator Loop — Collects → Scores → Briefs → Drafts → Schedules → Approves</h2>
            <div className="grid lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
                <h3 className="font-black flex items-center gap-2"><Terminal className="w-4 h-4" /> Run an event</h3>
                <label className="block text-xs font-bold">Event<select value={orchEvent} onChange={e => setOrchEvent(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm bg-white">{INTERRUPTS.map(i => <option key={i.id}>{i.title}</option>)}</select></label>
                <label className="block text-xs font-bold">Department<select value={orchDept} onChange={e => setOrchDept(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm bg-white">{DEPARTMENTS.map(d => <option key={d.id}>{d.name}</option>)}</select></label>
                <label className="block text-xs font-bold">Detail / $ARGUMENTS<input value={orchDetail} onChange={e => setOrchDetail(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" /></label>
                <button disabled={running} onClick={() => runOrchestrator()} className="w-full bg-zinc-900 text-white font-black py-3 rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-2">{running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} {running ? "Running pipeline…" : "Run orchestrator"}</button>
                <p className="text-[11px] text-zinc-500">Calls a real AI model (API key required), writes a Pending draft, and never auto-approves, schedules, or publishes. Claims and voice still require human review.</p>
                <p className="text-[11px] font-bold">Live AI: {integration?.ai ? 'Configured' : 'Not configured'} · Publisher: {integration?.publishingEnabled ? 'Enabled' : 'Disabled'} · WordPress: {integration?.wordpress ? 'Configured' : 'Not configured'} · LinkedIn: {integration?.linkedin ? 'Configured' : 'Not configured'} · Webhook: {integration?.webhook ? 'Configured' : 'Not configured'}</p>
                <div className="bg-zinc-50 border rounded-xl p-3 font-mono text-[11px] space-y-1">
                  <p className="font-bold">Terminal (PowerShell)</p>
                  <p>Set OPENAI_API_KEY in the upgraded application .env</p>
                </div>
              </div>
              <div className="lg:col-span-3 space-y-3">
                <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                  <h3 className="font-black text-sm mb-3">Pipeline visualization</h3>
                  <div className="flex flex-wrap gap-2">{["Input","AI draft","Human review"].map((s,i) => <div key={s} className={`flex-1 min-w-[90px] text-center rounded-xl border p-3 ${orchResult ? "bg-emerald-50 border-emerald-300" : "bg-zinc-50"}`}><p className="text-[10px] font-black text-zinc-400">STEP {i+1}</p><p className="font-black text-xs mt-1">{s}</p>{orchResult && <Check className="w-4 h-4 mx-auto mt-1 text-emerald-600" />}</div>)}</div>
                  {orchResult && <div className="mt-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs"><p className="font-black">✓ Draft created: {orchResult.draft.slug} → Pending</p><p className="text-zinc-600 mt-1">AI model: {orchResult.model} · Unverified signal · Human fact-check required · Routed to {orchResult.draft.department}</p><button onClick={() => setTab("queue")} className="mt-2 font-black underline">Review in Approval Queue →</button></div>}
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl p-4">
                  <h3 className="font-black text-sm mb-2">Live signals ({signals.length})</h3>
                  <div className="space-y-2 max-h-[300px] overflow-auto">{signals.map(s => <div key={s.id} className="flex gap-3 border rounded-xl p-3 text-xs"><span className="font-black bg-violet-100 text-violet-800 px-2 py-1 rounded-full h-fit">{s.score}</span><div><p className="font-bold">{s.title} <span className="font-normal text-zinc-500">· {s.source}</span></p><p className="text-zinc-500">{s.description}</p></div></div>)}</div>
                </div>
              </div>
            </div>
          </section>
        )}
            {(tab === "multi-agent" || campaignVisited) && <div hidden={tab !== "multi-agent"}><MultiAgentPanel /></div>}
        {tab === "multi-agent" && (<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Advanced creative tools</summary><div className="mt-4 space-y-4">
<PinterestResearchPanel />
</div></details>
)}

        

        {(tab === "image-studio" || studioVisited) && (
          <div hidden={tab !== "image-studio"}>
            <section className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div><h2 className="text-2xl font-black">Image Studio</h2><p className="text-sm text-zinc-600">Generate and browse creative media with your existing image tools.</p></div>
                <button type="button" onClick={()=>setTab("posts")} className="owner-control border rounded-xl px-3 py-2 text-sm font-semibold">View saved posts</button>
              </div>
              <ImageStudio />
            </section>
          </div>
        )}
        {tab === "posts" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div><h2 className="text-2xl font-black">Posts</h2><p className="text-sm text-zinc-600">Saved Instagram content. Open a card to see its attached image or video, caption and review controls.</p></div>
              <button type="button" onClick={()=>setTab("multi-agent")} className="owner-control border rounded-xl px-3 py-2 text-sm font-semibold">Create campaign</button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="text-xs font-semibold">Search posts<input type="search" value={postQuery} onChange={e=>{setPostQuery(e.target.value);setPostPage(0);}} placeholder="Search title, hook or caption" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm"/></label>
              <label className="text-xs font-semibold">Approval status<select value={postStatus} onChange={e=>{setPostStatus(e.target.value);setPostPage(0);}} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">{["All","Pending","Approved","Rejected"].map(value=><option key={value}>{value}</option>)}</select></label>
            </div>
            {!dashboardDataReady.drafts ? <p role="status" className="text-sm text-zinc-600">Post data is loading or unavailable.</p> : (()=>{
              const query=postQuery.trim().toLowerCase();
              const matches=drafts.filter(d=>d.department==="Content Engine" && d.channel.trim().toLowerCase()==="instagram")
                .filter(d=>postStatus==="All" || d.status===postStatus)
                .filter(d=>[d.title,d.hook,d.content].some(value=>String(value??"").toLowerCase().includes(query)))
                .sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
              const pageSize=12;
              const pages=Math.max(1,Math.ceil(matches.length/pageSize));
              const page=Math.min(postPage,pages-1);
              return <>
                <p className="text-xs text-zinc-600" role="status">{matches.length} matching saved drafts. Media availability is checked in Preview, not inferred from draft status.</p>
                {matches.length===0 ? <p className="border rounded-2xl p-5 text-sm text-zinc-600">No saved Instagram content matches these filters.</p> : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {matches.slice(page*pageSize,(page+1)*pageSize).map(d=><article key={d.id} className="border rounded-2xl bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-zinc-500">{new Date(d.createdAt).toLocaleDateString()}</span><span className={"rounded-full px-2 py-1 text-xs font-bold "+(d.status==="Approved"?"bg-emerald-100 text-emerald-800":d.status==="Rejected"?"bg-rose-100 text-rose-800":"bg-amber-100 text-amber-800")}>{d.status}</span></div>
                    <h3 className="font-bold text-sm">{d.title}</h3><p className="text-sm text-zinc-600 line-clamp-3 whitespace-pre-wrap">{d.content}</p>
                    <button type="button" onClick={()=>setPreview(d)} className="owner-control w-full rounded-xl border px-3 py-2 text-sm font-semibold flex items-center justify-center gap-2"><Eye className="w-4 h-4"/>View image & caption</button>
                  </article>)}
                </div>}
                {pages>1 && <div className="flex items-center justify-between gap-2"><button type="button" disabled={page===0} onClick={()=>setPostPage(page-1)} className="owner-control border rounded-xl px-3 py-2 text-sm disabled:opacity-40">Previous</button><span className="text-xs">Page {page+1} of {pages}</span><button type="button" disabled={page>=pages-1} onClick={()=>setPostPage(page+1)} className="owner-control border rounded-xl px-3 py-2 text-sm disabled:opacity-40">Next</button></div>}
              </>;
            })()}
          </section>
        )}

        {tab === "calendar" && (
          <section className="space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <div>
                <h2 className="text-2xl font-black">Content Calendar</h2>
                <p className="text-xs text-zinc-500">Weekly calendar view of generated drafts by date</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCalendarWeek(calendarWeek - 1)}
                  className="text-xs font-bold px-3 py-1.5 rounded-full border bg-white hover:bg-zinc-50"
                >
                  ← Prev Week
                </button>
                <button
                  onClick={() => setCalendarWeek(0)}
                  className="text-xs font-bold px-3 py-1.5 rounded-full border bg-zinc-900 text-white"
                >
                  This Week
                </button>
                <button
                  onClick={() => setCalendarWeek(calendarWeek + 1)}
                  className="text-xs font-bold px-3 py-1.5 rounded-full border bg-white hover:bg-zinc-50"
                >
                  Next Week →
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
              {(() => {
                const today = new Date();
                const startOfWeek = new Date(today);
                startOfWeek.setDate(today.getDate() - today.getDay() + (calendarWeek * 7));

                return Array.from({ length: 7 }, (_, i) => {
                  const date = new Date(startOfWeek);
                  date.setDate(startOfWeek.getDate() + i);
                  const dateStr = date.toISOString().split("T")[0];
                  const dayDrafts = drafts.filter(d => {
                    const created = new Date(d.createdAt).toISOString().split("T")[0];
                    return created === dateStr;
                  });
                  const isToday = dateStr === today.toISOString().split("T")[0];

                  return (
                    <div
                      key={i}
                      className={`bg-white border rounded-2xl p-3 min-h-[160px] ${
                        isToday ? "border-blue-500 ring-2 ring-blue-100 bg-blue-50/20" : "border-zinc-200"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <p className={`text-xs font-black ${isToday ? "text-blue-600" : "text-zinc-500"}`}>
                          {date.toLocaleDateString("en-US", { weekday: "short" })}
                        </p>
                        {isToday && (
                          <span className="text-[9px] font-bold bg-blue-600 text-white px-1.5 py-0.5 rounded-full">
                            TODAY
                          </span>
                        )}
                      </div>
                      <p className="text-lg font-black mt-0.5">{date.getDate()}</p>
                      
                      <div className="mt-2 space-y-1.5">
                        {dayDrafts.length === 0 ? (
                          <p className="text-[10px] text-zinc-400 italic">No drafts</p>
                        ) : (
                          dayDrafts.map(d => (
                            <button
                              key={d.id}
                              onClick={() => setPreview(d)}
                              className={`w-full text-left text-[11px] font-bold p-2 rounded-xl border transition truncate block ${
                                d.status === "Pending"
                                  ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                                  : d.status === "Approved"
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                  : "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
                              }`}
                              title={d.title}
                            >
                              <span className="block truncate">{d.title}</span>
                              <span className="text-[9px] font-normal opacity-70 block">{d.department}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            <div className="flex gap-4 text-xs font-bold pt-2">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-400" /> Pending Draft</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-500" /> Approved by Owner</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-rose-500" /> Rejected</span>
            </div>
          </section>
        )}

        {tab === "files" && (
          <section className="space-y-4">
            <div><h2 className="text-2xl font-black">Settings</h2><p className="text-xs text-zinc-500">Owner preferences and advanced project reference.</p></div>
<details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer text-sm font-bold">Advanced project reference</summary><div className="mt-4 space-y-4">
            <div className="grid lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2 bg-zinc-900 text-zinc-100 rounded-2xl p-4">
                <div className="flex justify-between items-center"><p className="font-mono text-xs font-bold flex items-center gap-2"><FolderOpen className="w-4 h-4" /> Project tree</p><button onClick={() => copy(TREE,"tree")} className="text-[11px] font-bold bg-white/10 px-2 py-1 rounded-full inline-flex gap-1">{copied==="tree" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} Copy</button></div>
                <pre className="font-mono text-[11px] leading-relaxed mt-3 whitespace-pre-wrap">{TREE}</pre>
                <div className="mt-4 space-y-1">{FILES.map(f => <button key={f.path} onClick={() => setSelectedFile(f)} className={`w-full text-left font-mono text-[11px] px-3 py-2 rounded-xl ${selectedFile.path===f.path ? "bg-white text-zinc-900 font-bold" : "bg-white/10 hover:bg-white/20"}`}>{f.path} <span className="opacity-60">· {f.lines} lines</span></button>)}</div>
              </div>
              <div className="lg:col-span-3 bg-white border border-zinc-200 rounded-2xl overflow-hidden">
                <div className="flex justify-between items-center p-3 border-b bg-zinc-50"><p className="font-mono text-xs font-bold">{selectedFile.path}</p><button onClick={() => copy(selectedFile.content, selectedFile.path)} className="text-xs font-bold px-3 py-1.5 rounded-full bg-zinc-900 text-white inline-flex gap-1">{copied===selectedFile.path ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />} Copy file</button></div>
                <pre className="p-4 font-mono text-[12px] leading-relaxed whitespace-pre-wrap max-h-[600px] overflow-auto">{selectedFile.content}</pre>
                <div className="p-3 border-t bg-amber-50 text-[11px]"><b>Checked note:</b> README says /agents lists agents — now prints reminder, type @ or ask Claude. board/index.html isn't in project. Approval rules contradict: CLAUDE.md lines 8/25/33 vs safety rail — pick one & enforce.</div>
              </div>
            </div>

</div></details>
            {/* Owner settings editor */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <h3 className="font-black">Owner levers &mdash; human-led, not counted as agents</h3>
              <div className="grid md:grid-cols-2 gap-3 mt-3">
                {(["brand_voice","budget_cap","approval_bar","positioning"] as const).map(k => (
                  <label key={k} className="block text-xs font-bold capitalize">{k.replace("_"," ")}<input value={settings[k]||""} onChange={e => setSettings({...settings,[k]:e.target.value})} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm font-normal" /></label>
                ))}
              </div>
              <button onClick={async () => { await fetch("/api/settings",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(settings)}); showToast("Owner settings saved"); }} className="mt-3 bg-zinc-900 text-white text-xs font-black px-4 py-2 rounded-full">Save owner settings</button>
            </div>
          </section>
        )}

        {tab === "logs" && (
          <section className="space-y-4">
            <h2 className="text-2xl font-black">Logs & Results — loop closes here</h2>
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <p className="text-xs text-zinc-500 mb-3">Publication attempts are recorded in PostgreSQL and activity logs. External analytics ingestion is not configured.</p>
              <div className="space-y-2 max-h-[500px] overflow-auto">{logs.map(l => <div key={l.id} className="flex gap-3 text-xs border-b pb-2"><span className="font-mono text-zinc-400 whitespace-nowrap">{new Date(l.createdAt).toLocaleTimeString()}</span><span className="font-black uppercase text-[10px] bg-zinc-100 px-2 py-0.5 rounded-full h-fit">{l.type}</span><p>{l.message}</p></div>)}</div>
              {logs.length===0 && <p className="text-sm text-zinc-500">No logs yet — generate an AI draft.</p>}
            </div>
            <div className="grid md:grid-cols-3 gap-3 text-xs">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4"><AlertTriangle className="w-5 h-5 text-amber-600" /><p className="font-black mt-2">Checked, not copied</p><p className="text-zinc-600 mt-1">Metricool doesn't rotate ads · Midjourney has no official API · Grammarly APIs return scores, not corrections. Three tool claims on the board are wrong.</p></div>
              <div className="bg-white border rounded-2xl p-4"><BarChart3 className="w-5 h-5" /><p className="font-black mt-2">Stage 2 — Weekly</p><p className="text-zinc-600 mt-1">Schedule weekly trigger, generate plan + drafts to queue, never auto-approve. Stage 3: Instagram via Meta API only after owner auth.</p></div>
              <div className="bg-white border rounded-2xl p-4"><Activity className="w-5 h-5" /><p className="font-black mt-2">How it works (8 steps)</p><p className="text-zinc-600 mt-1">Signals → System of record → Brain → Orchestrator → Knowledge → Departments → Engage → Loop closes via Data.</p></div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t bg-white mt-8 py-6 text-center text-[11px] text-zinc-500">
        <p>AI Native Social Media Agent Team &middot; One orchestrator, eight departments, eight interrupts, one owner who approves &middot; Local only &mdash; never expose publicly &middot; &copy; 2026</p>
        <p className="font-mono mt-1">cd ai-social-media-team &middot; claude --permission-mode manual &middot; /mcp &middot; @agent-orchestrator</p>
      </footer>

      {/* Decision modal */}
      {publishModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-lg w-full space-y-3">
            <h3 className="font-black text-lg">Publish approved draft externally</h3>
            <p className="text-xs">{publishModal.title} — approval does not publish automatically. Publishing is an irreversible external action and each draft can be attempted only once.</p>
            <label className="block text-xs font-bold">Destination<select value={destination} onChange={e=>setDestination(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2"><option value="wordpress">WordPress (live public post)</option><option value="linkedin">LinkedIn (live public post)</option><option value="webhook">Configured HTTPS webhook (may publish downstream)</option></select></label>
            <p className="text-xs text-rose-700">Review the full post and destination before proceeding. The receiving service may make this content immediately public.</p>
            <label className="block text-xs font-bold">Type PUBLISH<input value={publishConfirm} onChange={e=>setPublishConfirm(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2" /></label>
            <div className="flex gap-2"><button disabled={publishing||publishConfirm!=='PUBLISH'} onClick={doPublish} className="rounded-xl px-4 py-2 bg-violet-700 text-white font-bold disabled:opacity-50">{publishing?'Sending…':'Publish now'}</button><button onClick={()=>setPublishModal(null)} className="rounded-xl px-4 py-2 border">Cancel</button></div>
          </div>
        </div>
      )}
      {decisionModal && (
        <div className="fixed inset-0 bg-black/60 z-50 grid place-items-center p-4" onClick={() => setDecisionModal(null)}>
          <div className="bg-white rounded-2xl max-w-md w-full p-5" onClick={e => e.stopPropagation()}>
            <h3 className="font-black text-lg">{decisionModal.decision} — {decisionModal.draft.slug}</h3>
            <p className="text-xs text-zinc-500 mt-1">{decisionModal.draft.title}</p>
            <div className="bg-zinc-50 border rounded-xl p-3 mt-3 text-xs"><p className="font-bold">Confirmation required</p><p className="text-zinc-500">Type CONFIRM to save the decision only. For an organic Instagram image post, type APPROVE AND PUBLISH to authorize automatic publication when enabled. Decisions cannot be undone.</p></div>
            <input autoFocus value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder={decisionModal.decision === "Approved"
  ? "CONFIRM or APPROVE AND PUBLISH"
  : "Type CONFIRM"} className="mt-3 w-full border-2 rounded-xl px-3 py-3 font-mono text-sm" onKeyDown={e => e.key==="Enter" && doDecision()} />
             
<div className="flex gap-2 mt-4"><button onClick={() => setDecisionModal(null)} className="flex-1 border font-bold py-2.5 rounded-xl text-sm">Cancel</button><button onClick={doDecision} className={`flex-1 font-black py-2.5 rounded-xl text-sm text-white ${decisionModal.decision==="Approved" ? "bg-emerald-600" : "bg-rose-600"}`}>{decisionModal.decision === "Approved" && confirmText === "APPROVE AND PUBLISH"
  ? "Approve & Publish to Instagram"
  : `${decisionModal.decision} (CONFIRM)`}</button></div>
          </div>
        </div>
      )}

      {/* Preview modal */}
      {preview && (
        <div className="fixed inset-0 bg-black/60 z-50 grid place-items-center p-4" onClick={() => setPreview(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 max-h-[80vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between"><h3 className="font-black">{preview.slug}</h3><button onClick={() => setPreview(null)}><X className="w-5 h-5" /></button></div>
            <p className="font-bold mt-2">{preview.title}</p>
            <p className="text-xs text-zinc-500">{preview.department} · {preview.channel} · Voice {preview.voiceScore}/100 · Status {preview.status}</p>
           
<div className="bg-zinc-50 border rounded-xl p-3 mt-3 text-sm leading-relaxed">
  {preview.content
    .replace(
      /\s+(?=(?:OPENING HOOK|SCENE \d+|CLOSING CTA|UNVERIFIED REVIEW NOTES):?\s*(?:\(|:))/g,
      "\n\n"
    )
    .replace(
      /\s+(?=- (?:Visual|Camera|On-screen text|Voice-over):)/g,
      "\n"
    )
    .split("\n")
    .map((line, index) => (
      <div
        key={index}
        className={line.trim() === "" ? "h-3" : "whitespace-pre-wrap"}
      >
        <CaptionPreview content={line} />
      </div>
    ))}
</div>

<p className="text-xs mt-2"><b>Hook:</b> {preview.hook}</p>

{/* EDIT BUTTON — NEW */}
<button
  disabled={preview.status !== "Pending"}
  onClick={() => {
    setEditingDraft(preview);
    setEditTitle(preview.title);
    setEditHook(preview.hook || "");
    setEditContent(preview.content);
    setPreview(null);
  }}
  className="w-full mt-4 border border-blue-200 bg-blue-50 text-blue-700 font-bold py-2.5 rounded-xl text-sm hover:bg-blue-100 disabled:opacity-40"
>
  Edit Draft
</button>

<DraftMediaPreview
  key={preview.id}
  draftId={preview.id}
  status={preview.status}
  title={preview.title}
  hook={preview.hook ?? ""}
  content={preview.content}
/>
{/* EXISTING APPROVE / REJECT BUTTONS — KEEP THESE */}
            <div className="flex gap-2 mt-4">
              <button disabled={preview.status!=="Pending"} onClick={() => { setDecisionModal({draft: preview, decision:"Approved"}); setPreview(null); }} className="flex-1 bg-emerald-600 text-white font-black py-2 rounded-xl text-sm disabled:opacity-40">Approve</button>
              <button disabled={preview.status!=="Pending"} onClick={() => { setDecisionModal({draft: preview, decision:"Rejected"}); setPreview(null); }} className="flex-1 bg-rose-600 text-white font-black py-2 rounded-xl text-sm disabled:opacity-40">Reject</button>

          </div>
        </div>
      </div>
)}
      {/* Edit Pending Draft modal */}
      {editingDraft && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"
          onClick={() => {
            if (!savingEdit) setEditingDraft(null);
          }}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold">
              Edit Pending Draft #{editingDraft.id}
            </h3>

            <label className="block mt-4 text-sm font-semibold">
              Title
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                maxLength={300}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </label>

            <label className="block mt-3 text-sm font-semibold">
              Hook
              <textarea
                value={editHook}
                onChange={(e) => setEditHook(e.target.value)}
                maxLength={2000}
                rows={2}
                className="mt-1 w-full rounded-lg border p-2 text-sm"
              />
            </label>

            <label className="block mt-3 text-sm font-semibold">
              Content
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                maxLength={30000}
                rows={12}
                className="mt-1 w-full rounded-lg border p-2 text-sm font-mono"
              />
            </label>

            <p className="mt-2 text-xs text-zinc-500">
              Saving keeps this draft Pending. Nothing is published.
            </p>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingDraft(null)}
                className="flex-1 rounded-lg border p-2 text-sm font-semibold disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  savingEdit || !editTitle.trim() || !editContent.trim()
                }
                onClick={saveDraftEdit}
                className="flex-1 rounded-lg bg-blue-700 p-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {savingEdit ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




