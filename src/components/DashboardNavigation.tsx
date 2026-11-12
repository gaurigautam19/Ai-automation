"use client";

import { Calendar, LayoutDashboard, Clock, Zap, Building2, Cpu, GitFork, FolderCode, FileText, Sliders, Activity, Share2, ShieldCheck } from "lucide-react";

type Props = {
  activeTab: string;
  onTabChange: (tab: string) => void;
  pendingCount: number;
};

export default function DashboardNavigation({ activeTab, onTabChange, pendingCount }: Props) {
  const tabs = [
    { id: "board", label: "The Board", icon: LayoutDashboard },
    { id: "queue", label: "Approval Queue", icon: Clock, badge: pendingCount },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "scheduler", label: "Scheduler", icon: Sliders },
    { id: "monitoring", label: "Monitoring", icon: Activity },
    { id: "integrations", label: "Integrations", icon: Share2 },
    { id: "security", label: "Security & Auth", icon: ShieldCheck },
    { id: "interrupts", label: "Interrupts", icon: Zap },
    { id: "departments", label: "Departments", icon: Building2 },
    { id: "orchestrator", label: "Orchestrator", icon: Cpu },
    { id: "multi-agent", label: "Multi-Agent Workflow", icon: GitFork },
    { id: "files", label: "Claude Code Project", icon: FolderCode },
    { id: "logs", label: "Logs & Results", icon: FileText },
  ];

  return (
    <nav aria-label="Dashboard navigation" className="border-t border-zinc-200 bg-white/50 backdrop-blur-sm overflow-x-auto">
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 flex gap-1 py-1.5 min-w-max">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onTabChange(t.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${
                isActive
                  ? "bg-zinc-900 text-white shadow-sm"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                  isActive ? "bg-amber-400 text-zinc-900" : "bg-amber-100 text-amber-800"
                }`}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
