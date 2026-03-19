import { Check, Loader2, FolderSearch, Zap, Sparkles, PackageCheck } from "lucide-react";

export type ScanStage = "idle" | "collecting" | "rules" | "ai" | "done";

interface StageConfig {
  id: ScanStage;
  label: string;
  icon: React.ReactNode;
  activeColor: string;
}

const STAGES: StageConfig[] = [
  {
    id: "collecting",
    label: "Scan",
    icon: <FolderSearch size={14} />,
    activeColor: "#6C5CE7",
  },
  {
    id: "rules",
    label: "Rules",
    icon: <Zap size={14} />,
    activeColor: "#00B894",
  },
  {
    id: "ai",
    label: "AI",
    icon: <Sparkles size={14} />,
    activeColor: "#0984E3",
  },
  {
    id: "done",
    label: "Ready",
    icon: <PackageCheck size={14} />,
    activeColor: "#00CEC9",
  },
];

const STAGE_ORDER: ScanStage[] = ["collecting", "rules", "ai", "done"];

function getStageIndex(stage: ScanStage): number {
  return STAGE_ORDER.indexOf(stage);
}

interface ScanProgressBarProps {
  stage: ScanStage;
  /** 0–100 within current stage */
  stageProgress: number;
  /** Text shown below the bar */
  label: string;
  ruleCount: number;
  aiCount: number;
  totalFiles: number;
  scannedFiles: number;
}

export function ScanProgressBar({
  stage,
  stageProgress,
  label,
  ruleCount,
  aiCount,
  totalFiles,
  scannedFiles,
}: ScanProgressBarProps) {
  const currentIdx = getStageIndex(stage);

  return (
    <div
      className="rounded-xl p-6 border mb-6 animate-fade-in"
      style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
    >
      {/* Stage steps */}
      <div className="flex items-center mb-5">
        {STAGES.map((s, idx) => {
          const isDone = idx < currentIdx;
          const isActive = idx === currentIdx;
          const isPending = idx > currentIdx;

          return (
            <div key={s.id} className="flex items-center flex-1 last:flex-none">
              {/* Step bubble */}
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300"
                  style={{
                    background: isDone
                      ? "var(--success)"
                      : isActive
                      ? s.activeColor
                      : "var(--bg-tertiary)",
                    border: isPending ? "1.5px solid var(--border)" : "none",
                    boxShadow: isActive
                      ? `0 0 12px ${s.activeColor}55`
                      : undefined,
                  }}
                >
                  {isDone ? (
                    <Check size={14} style={{ color: "white" }} strokeWidth={2.5} />
                  ) : isActive ? (
                    <span style={{ color: "white" }} className={stage !== "done" ? "animate-pulse" : ""}>
                      {s.icon}
                    </span>
                  ) : (
                    <span style={{ color: "var(--text-secondary)", opacity: 0.4 }}>
                      {s.icon}
                    </span>
                  )}
                </div>
                <span
                  className="text-[10px] font-medium whitespace-nowrap"
                  style={{
                    color: isDone
                      ? "var(--success)"
                      : isActive
                      ? s.activeColor
                      : "var(--text-secondary)",
                    opacity: isPending ? 0.4 : 1,
                  }}
                >
                  {s.label}
                </span>
              </div>

              {/* Connector line (skip after last) */}
              {idx < STAGES.length - 1 && (
                <div
                  className="flex-1 h-0.5 mx-2 mb-5 rounded-full transition-all duration-500"
                  style={{
                    background: isDone
                      ? "var(--success)"
                      : isActive && stageProgress > 0
                      ? `linear-gradient(to right, ${s.activeColor} ${stageProgress}%, var(--bg-tertiary) ${stageProgress}%)`
                      : "var(--bg-tertiary)",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Fine-grained progress bar for current stage */}
      <div
        className="w-full h-1.5 rounded-full overflow-hidden mb-3"
        style={{ background: "var(--bg-tertiary)" }}
      >
        <div
          className="h-full rounded-full transition-all duration-400 ease-out"
          style={{
            width: stage === "done" ? "100%" : `${stageProgress}%`,
            background: STAGES[Math.max(0, currentIdx)]?.activeColor ?? "var(--accent)",
          }}
        />
      </div>

      {/* Label + counters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {stage !== "done" && (
            <Loader2
              size={13}
              className="animate-spin flex-shrink-0"
              style={{ color: "var(--text-secondary)" }}
            />
          )}
          <span className="text-sm" style={{ color: "var(--text-primary)" }}>
            {label || "Preparing..."}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--text-secondary)" }}>
          {ruleCount > 0 && (
            <span style={{ color: "var(--success)" }}>
              <Zap size={10} className="inline mr-0.5" />
              {ruleCount} rules
            </span>
          )}
          {aiCount > 0 && (
            <span style={{ color: "#0984E3" }}>
              <Sparkles size={10} className="inline mr-0.5" />
              {aiCount} AI
            </span>
          )}
          {totalFiles > 0 && (
            <span className="tabular-nums">
              {scannedFiles}/{totalFiles}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
