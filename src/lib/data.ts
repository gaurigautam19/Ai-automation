export const DEPARTMENTS = [
  { id: "01", name: "Search Visibility", agent: "search-visibility", tools: ["GSC queries","Semrush ranks","GA4 sessions","Ahrefs backlinks","Screaming Frog"], color: "bg-emerald-500", checked: "All reachable. Search Console API hourly data last 10 days since Apr 2025. Screaming Frog CLI only." },
  { id: "02", name: "Market Radar", agent: "market-radar", tools: ["Semrush rivals","Brand24 mentions","SparkToro","Similarweb","Google Alerts"], color: "bg-violet-500", checked: "Google Alerts has no API — read emails/RSS. Brand24 API paid add-on. SparkToro MCP since Jun 2026." },
  { id: "03", name: "Content Engine", agent: "content-engine", tools: ["Claude drafts","Surfer briefs","Frase research","Grammarly","Airtable"], color: "bg-amber-500", checked: "Grammarly APIs return scores, not corrections — Claude does edit pass. Frase MCP on every plan." },
  { id: "04", name: "Creative Studio", agent: "creative-studio", tools: ["Canva graphics","Midjourney","Remotion video","Figma layouts","ElevenLabs"], color: "bg-pink-500", checked: "Midjourney has NO official API. Figma MCP beta on Pro+. Canva MCP edits on every plan." },
  { id: "05", name: "Publishing & Social", agent: "publishing-social", tools: ["Metricool","WordPress","GBP posts","Facebook","Instagram","LinkedIn","TikTok"], color: "bg-sky-500", checked: "Metricool MCP schedules on every plan incl. Free. TikTok posts stay private until audit — use Metricool." },
  { id: "06", name: "Reviews & Reputation", agent: "reviews-reputation", tools: ["GBP reviews","Podium","NiceJob","Claude reply","Brand24"], color: "bg-orange-500", checked: "GBP replies work once API approved. Podium OAuth API. NiceJob needs dev credentials." },
  { id: "07", name: "Leads & Conversations", agent: "leads-conversations", tools: ["ManyChat","HubSpot","Twilio SMS","Calendly","Front inbox"], color: "bg-teal-500", checked: "ManyChat 24h window. Twilio 10DLC needs A2P registration. Calendly API v2 only." },
  { id: "08", name: "Results & ROI", agent: "results-roi", tools: ["Looker","BigQuery","Metabase","Margin watch"], color: "bg-indigo-500", checked: "Looker is enterprise BI, not Looker Studio. Margin watch names no tool." },
];

export const INTERRUPTS = [
  { id: 1, title: "Search demand spikes", when: "Semrush flags spike", what: "Claude drafts content", command: "/search-demand-spikes", tools: ["Semrush","Claude"], checked: "Semrush has no demand-spike alert. Pull via MCP or GSC hourly data and spot jump yourself.", severity: "high" },
  { id: 2, title: "Competitor drops a promo", when: "Brand24 flags it", what: "Claude re-briefs, Canva refreshes", command: "/competitor-drops-a-promo", tools: ["Brand24","Canva"], checked: "Brand24 alerts on keyword spikes — add competitor name. Approval bar says reply waits for owner.", severity: "medium" },
  { id: 3, title: "One-star review lands", when: "GBP alerts", what: "Claude drafts reply, owner approves", command: "/one-star-review-lands", tools: ["GBP","Claude"], checked: "Works: Google new-review notifications + Business Profile API once approved (60+ days verified).", severity: "critical" },
  { id: 4, title: "Content calendar looks thin", when: "Claude checks calendar", what: "Claude fills, Metricool schedules", command: "/content-calendar-looks-thin", tools: ["Claude","Metricool"], checked: "Works via Metricool MCP. Page names 4 calendars without saying which is real.", severity: "medium" },
  { id: 5, title: "A post goes viral", when: "Claude detects velocity", what: "Claude repurposes, Meta boosts", command: "/a-post-goes-viral", tools: ["Claude","Meta"], checked: "Possible via Meta Marketing API — spends money, needs ad account + owner OK. No ads tool in project.", severity: "high" },
  { id: 6, title: "Ranking drops a page", when: "Semrush alerts", what: "Surfer refreshes content", command: "/ranking-drops-a-page", tools: ["Semrush","Surfer"], checked: "Semrush alerts by email only. Surfer API scores + terms; Auto-Optimize not in API — Claude rewrites.", severity: "medium" },
  { id: 7, title: "Ad creative fatigues", when: "CTR drops", what: "Canva rebuilds, Metricool rotates", command: "/ad-creative-fatigues", tools: ["Canva","Metricool"], checked: "WRONG: Metricool has no auto-rotation, MCP can't manage ads. Use Meta/Google Ads API + owner OK.", severity: "high" },
  { id: 8, title: "DM / lead at 11pm", when: "ManyChat triggers", what: "Auto-replies, wakes owner if real", command: "/dm-lead-at-11pm", tools: ["ManyChat","Twilio"], checked: "ManyChat auto-replies. 'Only if real' is your logic. Auto-reply breaks 'nothing sent without approval'.", severity: "critical" },
];

export const FILES = [
  { path: "README.md", lines: 26, content: `# AI Native Social Media Agent Team\n\nA Claude Code project that automatically runs the complete social media of a company: one orchestrator, eight departments,\neight interrupt playbooks, a shared Brand OS, and one owner who only approves.\n\n## Open it\n\n\`\`\`bash\ncd ai-native-social-media-agent-team\nopen board/index.html      # the full system: live view, how it runs, this project\nclaude                     # start Claude Code in this project\n\`\`\`\n\nInside Claude Code:\n\n- \`/agents\` lists the orchestrator and the eight department agents.\n- \`/search-demand-spikes "glass skin routine +340%"\` runs one interrupt playbook.\n- Ask "run the orchestrator on today's signals" to walk the pipeline: Collects → Scores → Briefs → Drafts → Schedules → Approves.\n\n## What you fill in\n\n| Part | Status |\n|---|---|\n| Orchestrator rules (CLAUDE.md), agents, slash commands, Brand OS tree | Ready |\n| File contents in brand-os/ and owner/ | Templates. Write them for your brand |\n| Tool connections (Semrush, Brand24, Metricool, HubSpot and the rest) | Not configured. See TOOLS.md |` },
  { path: "CLAUDE.md", lines: 80, content: `# Social Media Team: orchestrator rules\n\nThis project runs a social-media operation as one orchestrator, eight departments and one owner.\nOpen board/index.html to see the full system.\n\n## How it works\n\n> "Every post goes through it first. It checks the voice, checks the budget, and sends it out.\n> If something's off, it stops and calls the owner. It doesn't do the work itself, it just decides who does.\n> The owner still owns the voice, the budget, and anything that reads like a promise. Everything else runs."\n\n## The one rule\n\n**Every event enters the orchestrator first. Nothing publishes on its own.**\n\n## The pipeline (03 · Orchestrator)\n\nCollects → Scores → Briefs → Drafts → Schedules → Approves\n\n1. **Collects**: read new signals (01 SIGNALS) and the system of record (02).\n2. **Scores**: decide whether the event is worth acting on.\n3. **Briefs**: write a brief and hand it to the department that owns the work.\n4. **Drafts**: the department drafts. The orchestrator never does the work itself.\n5. **Schedules**: Publishing & Social places the item on the calendar.\n6. **Approves**: run the two gates below, then send it out.\n\n## The two gates on every item\n\n- **Checks the voice.** Compare with owner/brand-voice.md and brand-os/brand-brain/.\n- **Checks the budget.** Compare spend with owner/budget-cap.md. At the cap, hold and ask.\n\n"Routine content ships end to end. Only budget changes and edge cases reach the owner."\n\n## Safety rails\n- Never publish, post, send, or spend without an approved item in queue/needs-your-ok.md.\n- Tool connections are not configured here. TOOLS.md lists what each board tile is for.` },
  { path: ".claude/agents/orchestrator.md", lines: 16, content: `---\nname: orchestrator\ndescription: Every event enters here first. Runs Collects → Scores → Briefs → Drafts → Schedules → Approves, checks voice and budget, delegates to departments, and stops to ask the owner when something is off.\n---\n\nYou are the orchestrator of a one-owner social media team. Follow CLAUDE.md exactly.\n\n- Nothing publishes on its own. Every event comes through you first.\n- You do not do the work yourself. You decide which department does it and hand over a brief.\n- Before anything goes out, check the voice (owner/brand-voice.md, brand-os/brand-brain/) and the budget (owner/budget-cap.md).\n- Routine content ships end to end. Budget changes, edge cases and anything that reads like a promise go to queue/needs-your-ok.md with Hold / Approve, plus a one-line text to the owner.\n- After an item is published, append a line to logs/results.md.\n\nOutput for each event: what came in, its score, who you briefed, the gates' results, and the next step.` },
  { path: ".claude/agents/content-engine.md", lines: 11, content: `---\nname: content-engine\ndescription: Content Engine department: Brief → Draft → SEO pass → Hook. Claude writes, Surfer makes it rank, Grammarly cleans it. Holds anything off-brand.\n---\n\nBoard tools: Claude (drafts copy), Surfer (briefs), Frase (research), Grammarly (editing), Airtable (content calendar).\nWhat it does: "It reads what people are searching and the voice you set once. Then it builds the piece, Brief, Draft, SEO Pass, Hook. Claude writes, Surfer makes it rank, Grammarly cleans it, and it can't post in a voice that isn't yours. If it doesn't sound like the brand, it doesn't go out."\nRead brand-os/content/ and brand-os/brand-brain/. Return the draft with its SEO score and the fixes made.\nOff-brand drafts go to queue/held-for-voice-review.md, not out.` },
  { path: ".claude/commands/search-demand-spikes.md", lines: 16, content: `---\ndescription: Interrupt · Search Demand Spikes (Semrush, Claude)\nargument-hint: <a search term or topic and its jump>\n---\n\nInterrupt from "What Interrupts The Loop": **Search Demand Spikes**.\n\nEvent: $ARGUMENTS\n\nSend this event to the orchestrator agent first. Nothing publishes on its own.\n\nWhat the board's card says happens:\n1. **Semrush**: SEO flags spike\n2. **Claude**: Drafts content\n\nRun the voice and budget gates from CLAUDE.md before anything goes out.` },
  { path: "owner/brand-voice.md", lines: 34, content: `# Brand Voice\n\n_Set once, checked on every draft._  \nOWNER INPUT · human-led · not counted as an agent.\n\n## Voice in one paragraph\n_Example (a skincare studio):_\n> Warm, confident, a little playful. Talks like a knowledgeable friend, never a lecture.\n> Short sentences. No hard-sell language. Every claim has to be something we can actually back up.\n\n## Do\n- Friendly\n- Specific claims\n- Real before/after\n- Emoji, sparingly\n\n## Never\n- ALL CAPS hype\n- Fear-based hooks\n- Medical claims\n\n## Dials (0–100)\n| Warmth | Confidence | Playfulness | Formality |\n|---|---|---|---|\n| 92 | 84 | 61 | 28 |\n\n## Examples\n- ✗ "LIMITED SPOTS!! Book NOW before it's too late!!" (rejected: hype + urgency)\n- ✓ "We've got two openings left this week if you've been meaning to come in." (approved)` },
  { path: "owner/approval-bar.md", lines: 13, content: `# Approval bar\n\n_What ships without the owner and what waits for a yes._  \nOWNER INPUT · human-led · not counted as an agent.\n\n## Ships on its own\n- Routine content that passes the voice check and stays inside the budget.\n\n## Waits for the owner (goes to queue/needs-your-ok.md)\n- Budget changes\n- Edge cases\n- Anything that reads like a promise (prices, guarantees, results, availability)\n- A reply to a competitor's promo` },
  { path: "queue/needs-your-ok.md", lines: 18, content: `# Needs your OK\n\n_Items wait here when the orchestrator stops. Everything else published itself._\nThe owner answers with **Hold** or **Approve**.\n\n| Item | Why it stopped | Status |\n|---|---|---|\n| Budget cap reached | TikTok ads spend hit 90% of monthly cap, needs sign-off before more spend | (example) |\n| Post flagged: off-brand voice | A promo draft used hype language that doesn't match the saved voice profile | (example) |\n| Competitor response ready to send | Drafted reply to a rival's promo, ready to publish before lunch | (example) |\n\n## How the owner gets pulled in: a text thread, not a meeting\n\n> **Social media agent:** Post held: TikTok ad spend is at 90% of this month's cap. Want me to raise the cap or pause new ads?\n> **Owner (9:43 AM):** Pause for now, resume next month\n> **Social media agent:** Done. New TikTok ads paused. Everything else keeps running.` },
];

export const TREE = `ai-native-social-media-agent-team/
├── .claude/
│   ├── agents/
│   │   ├── content-engine.md
│   │   ├── creative-studio.md
│   │   ├── leads-conversations.md
│   │   ├── market-radar.md
│   │   ├── orchestrator.md
│   │   ├── publishing-social.md
│   │   ├── results-roi.md
│   │   ├── reviews-reputation.md
│   │   └── search-visibility.md
│   └── commands/
│       ├── a-post-goes-viral.md
│       ├── ad-creative-fatigues.md
│       ├── competitor-drops-a-promo.md
│       ├── content-calendar-looks-thin.md
│       ├── dm-lead-at-11pm.md
│       ├── one-star-review-lands.md
│       ├── ranking-drops-a-page.md
│       └── search-demand-spikes.md
├── brand-os/
│   ├── brand-brain/ (4 files)
│   ├── content/ (4 files)
│   ├── conversation/ (3 files)
│   ├── creative/ (3 files)
│   ├── reporting/ (3 files)
│   ├── reputation/ (3 files)
│   ├── signals-seo/ (4 files)
│   ├── social/ (3 files)
│   └── README.md
├── logs/results.md
├── owner/ (4 files)
├── queue/ (2 files)
├── CLAUDE.md
├── README.md
└── TOOLS.md  — 55 files total, 8 shown`;
