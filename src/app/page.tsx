"use client";

import { useEffect, useState, useCallback } from "react";
import MultiAgentPanel from "@/components/MultiAgentPanel";
import { DEPARTMENTS, INTERRUPTS, FILES, TREE } from "@/lib/data";
import { Shield, Zap, Brain, Database, Users, BarChart3, FileText, Check, X, Copy, Play, RefreshCw, AlertTriangle, Clock, DollarSign, Sparkles, ArrowRight, Terminal, FolderOpen, Eye, Lock, Activity } from "lucide-react";

type Draft = { id: number; slug: string; title: string; department: string; channel: string; content: string; hook: string; status: string; voiceScore: number; budgetImpact: number; reviewedBy: string | null; createdAt: string };
type Signal = { id: number; source: string; title: string; description: string; score: number; status: string; createdAt: string };
type Log = { id: number; type: string; message: string; createdAt: string };

export default function Home() {
  const [tab, setTab] = useState("board");
  const [drafts, setDrafts] = useState<Draft[]>([]);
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
      fetch("/api/drafts").then(r => r.json()).catch(() => []),
      fetch("/api/signals").then(r => r.json()).catch(() => []),
      fetch("/api/logs").then(r => r.json()).catch(() => []),
      fetch("/api/settings").then(r => r.json()).catch(() => ({})),
    ]);
    setDrafts(Array.isArray(d) ? d : []);
    setSignals(Array.isArray(s) ? s : []);
    setLogs(Array.isArray(l) ? l : []);
    setSettings(st);
    fetch('/api/integrations').then(r=>r.json()).then(setIntegration).catch(()=>{});
    fetch('/api/publish').then(r=>r.json()).then(setPublications).catch(()=>{});
  }, []);

  useEffect(() => { void fetchAll(); }, [fetchAll]);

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
    if (confirmText !== "CONFIRM") { showToast("Type CONFIRM to proceed"); return; }
    const res = await fetch(`/api/drafts/${decisionModal.draft.id}/decision`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision: decisionModal.decision, confirm: confirmText, reviewedBy: "Owner" }),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.error || "Failed"); return; }
    showToast(`${decisionModal.draft.slug} → ${decisionModal.decision} saved. ReviewedBy=Owner`);
    setDecisionModal(null); setConfirmText("");
    await fetchAll();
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
  const filtered = filter === "All" ? drafts : drafts.filter(d => d.status === filter);

  return (
    <div className="min-h-screen bg-[#fafaf9] text-zinc-900 font-sans">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-zinc-200">
        <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 text-white grid place-items-center font-black text-sm">AI</div>
            <div>
              <h1 className="font-black leading-none tracking-tight text-[15px] md:text-lg">AI Native Social Media Agent Team</h1>
              <p className="text-[11px] text-zinc-500">One orchestrator · Eight departments · Eight interrupts · One owner who approves</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> AI DRAFT WORKFLOW</span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200"><Lock className="w-3 h-3" /> OWNER APPROVAL REQUIRED</span>
            <span className="hidden md:inline-flex text-[11px] font-mono px-2.5 py-1 rounded-full bg-zinc-900 text-white">127.0.0.1:3001 · LOCAL ONLY</span>

          </div>
        </div>
        <nav className="max-w-[1400px] mx-auto px-4 md:px-6 flex gap-1 overflow-x-auto pb-2">
          {[["board","The Board"],["queue","Approval Queue"],["interrupts","Interrupts (8)"],["departments","Departments (8)"],["orchestrator","Orchestrator Loop"],["multi-agent","Multi-Agent Workflow"],["files","Claude Code Project"],["logs","Logs & Results"]].map(([id,label]) => (
            <button key={id} onClick={() => setTab(id)} className={`whitespace-nowrap text-xs font-bold px-3 py-2 rounded-full border ${tab===id ? "bg-zinc-900 text-white border-zinc-900" : "bg-white border-zinc-200 hover:bg-zinc-50"}`}>{label}{id==="queue" && pending>0 ? ` (${pending})` : ""}</button>
          ))}
        </nav>
      </header>

      {toast && <div className="fixed bottom-4 right-4 z-50 bg-zinc-900 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl">{toast}</div>}

      <main className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: "Total Drafts", value: drafts.length, sub: "post-001 → post-015", icon: FileText, color: "bg-zinc-900 text-white" },
            { label: "Pending", value: pending, sub: "Awaiting Owner", icon: Clock, color: "bg-amber-400 text-zinc-900" },
            { label: "Approved", value: approved, sub: "ReviewedBy=Owner", icon: Check, color: "bg-emerald-500 text-white" },
            { label: "Rejected", value: rejected, sub: "Preserved, not overwritten", icon: X, color: "bg-rose-500 text-white" },
            { label: "Signals Today", value: signals.length, sub: "8 interrupts tracked", icon: Zap, color: "bg-violet-500 text-white" },
          ].map(c => (
            <div key={c.label} className="bg-white border border-zinc-200 rounded-2xl p-4 flex items-start justify-between">
              <div><p className="text-[11px] font-bold tracking-widest text-zinc-500 uppercase">{c.label}</p><p className="text-3xl font-black mt-1">{c.value}</p><p className="text-[11px] text-zinc-500">{c.sub}</p></div>
              <div className={`w-9 h-9 rounded-xl grid place-items-center ${c.color}`}><c.icon className="w-4 h-4" /></div>
            </div>
          ))}
        </div>

        {/* Safety banner */}
        <div className="bg-zinc-900 text-white rounded-2xl p-4 md:p-5 flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div className="flex gap-3">
            <Shield className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <p className="font-black text-sm">Safety Rail — Nothing publishes on its own</p>
              <p className="text-xs text-zinc-300 mt-0.5">Every event enters the orchestrator first. Voice + Budget gates run before scheduling. Promises, budget changes & edge cases → <span className="font-mono bg-white/10 px-1 rounded">queue/needs-your-ok.md</span>. Approval ≠ publishing authorization. Live publishing requires a second PUBLISH confirmation.</p>
            </div>
          </div>
          <div className="flex gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white/10">Voice: {settings.brand_voice?.slice(0,28) || "Warm, confident"}…</span>
            <span className="px-2.5 py-1 rounded-full bg-white/10">Budget cap: ${settings.budget_cap || "500"}</span>
          </div>
        </div>

        {tab === "board" && (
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
                <p className="text-xs text-violet-100 mt-3">"Routine content ships end to end. Only budget changes and edge cases reach the owner." — but safety rail says nothing without approved queue item. Pick one rule & enforce with hooks.</p>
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
              <div className="flex gap-1">{["All","Pending","Approved","Rejected"].map(f => <button key={f} onClick={() => setFilter(f)} className={`text-xs font-bold px-3 py-1.5 rounded-full border ${filter===f ? "bg-zinc-900 text-white" : "bg-white"}`}>{f}</button>)}</div>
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
              {filtered.length===0 && <p className="p-8 text-center text-sm text-zinc-500">No drafts in this filter. Seed data to restore 15 drafts.</p>}
            </div>
            <p className="text-[11px] text-zinc-500">Stage 1 test: <span className="font-mono bg-zinc-100 px-1 rounded">post-006.md</span> is Pending — click Reject, type CONFIRM, verify Decision=Rejected & ReviewedBy=Owner, previous decisions preserved, main queue unchanged. Already decided records return 409 and cannot be overwritten.</p>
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
            {tab === "multi-agent" && <MultiAgentPanel />}

        {tab === "files" && (
          <section className="space-y-4">
            <div><h2 className="text-2xl font-black">Claude Code Project — 55 files, 8 shown</h2><p className="text-xs text-zinc-500">Run it yourself: fill templates, connect tools as MCP servers, give each agent a tools: list (only Publishing & Social can post), enforce one approval rule with permission rules or PreToolUse hook.</p></div>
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
            {/* Owner settings editor */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <h3 className="font-black">Owner levers — human-led, not counted as agents</h3>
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
        <p>AI Native Social Media Agent Team · One orchestrator, eight departments, eight interrupts, one owner who approves · Local only — never expose publicly · © 2026</p>
        <p className="font-mono mt-1">cd ai-social-media-team · claude --permission-mode manual · /mcp · @agent-orchestrator</p>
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
            <div className="bg-zinc-50 border rounded-xl p-3 mt-3 text-xs"><p className="font-bold">Confirmation required</p><p className="text-zinc-500">Type <span className="font-mono font-black bg-white px-1 border rounded">CONFIRM</span> to save Decision={decisionModal.decision}, ReviewedBy=Owner. This cannot be undone — decided records are preserved.</p></div>
            <input autoFocus value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="Type CONFIRM" className="mt-3 w-full border-2 rounded-xl px-3 py-3 font-mono text-sm" onKeyDown={e => e.key==="Enter" && doDecision()} />
             
<div className="flex gap-2 mt-4"><button onClick={() => setDecisionModal(null)} className="flex-1 border font-bold py-2.5 rounded-xl text-sm">Cancel</button><button onClick={doDecision} className={`flex-1 font-black py-2.5 rounded-xl text-sm text-white ${decisionModal.decision==="Approved" ? "bg-emerald-600" : "bg-rose-600"}`}>{decisionModal.decision} (CONFIRM)</button></div>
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
        {line}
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
