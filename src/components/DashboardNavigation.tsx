
"use client";

type DashboardNavigationProps = {
  activeTab: string;
  onTabChange: (tab: string) => void;
  pendingCount: number;
};

const navigationItems = [
  { id: "board", label: "The Board" },
  { id: "queue", label: "Approval Queue" },
  { id: "interrupts", label: "Interrupts (8)" },
  { id: "departments", label: "Departments (8)" },
  { id: "orchestrator", label: "Orchestrator Loop" },
  { id: "multi-agent", label: "Multi-Agent Workflow" },
  { id: "files", label: "Claude Code Project" },
  { id: "logs", label: "Logs & Results" },
];

export default function DashboardNavigation({
  activeTab,
  onTabChange,
  pendingCount,
}: DashboardNavigationProps) {
  return (
    <nav
      aria-label="Dashboard navigation"
      className="mx-auto max-w-[1400px] px-4 pb-2 md:px-6"
    >
      <div className="flex gap-2 overflow-x-auto pb-1">
        {navigationItems.map((item) => {
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onTabChange(item.id)}
              className={[
                "shrink-0 whitespace-nowrap rounded-full border",
                "px-3 py-2 text-xs font-bold transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2",
                "focus-visible:outline-violet-600",
                isActive
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100",
              ].join(" ")}
            >
              {item.label}

              {item.id === "queue" && pendingCount > 0 && (
                <span className="ml-1">
                  ({pendingCount})
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
