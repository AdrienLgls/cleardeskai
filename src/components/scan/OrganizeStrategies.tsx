import { Sparkles, Calendar, Tag } from "lucide-react";

export type Strategy = "ai" | "date" | "type";

interface Classification {
  file: { path: string; name: string; extension: string; size: number; modified: string; mimeType: string };
  proposedFolder: string;
  proposedName?: string;
  confidence: number;
  category: string;
  reasoning: string;
  approved: boolean;
}

const CATEGORY_FOLDERS: Record<string, string> = {
  Documents: "Documents",
  Images: "Images",
  Videos: "Videos",
  Music: "Music",
  Code: "Code",
  Archives: "Archives",
  PDFs: "Documents/PDFs",
  Invoices: "Documents/Invoices",
  Screenshots: "Images/Screenshots",
  Spreadsheets: "Documents/Spreadsheets",
  Presentations: "Documents/Presentations",
  Fonts: "Fonts",
  Databases: "Databases",
  Design: "Design",
  Projects: "Projects",
  Other: "Other",
};

/** Compute proposedFolder for a file based on the chosen strategy */
export function applyStrategy(
  classification: Classification,
  strategy: Strategy,
  baseFolder: string
): string {
  if (strategy === "ai") {
    return classification.proposedFolder;
  }

  if (strategy === "type") {
    const subFolder = CATEGORY_FOLDERS[classification.category] ?? classification.category;
    return `${baseFolder}/${subFolder}`;
  }

  if (strategy === "date") {
    const date = new Date(classification.file.modified);
    const year = date.getFullYear();
    const month = date.toLocaleString("en", { month: "long" });
    const catDir = CATEGORY_FOLDERS[classification.category] ?? classification.category;
    return `${baseFolder}/${catDir}/${year}/${month}`;
  }

  return classification.proposedFolder;
}

/** Apply a strategy to all classifications, returning updated copies */
export function applyStrategyToAll(
  results: Classification[],
  strategy: Strategy,
  baseFolder: string
): Classification[] {
  if (strategy === "ai") return results;
  return results.map((r) => ({
    ...r,
    proposedFolder: applyStrategy(r, strategy, baseFolder),
  }));
}

interface OrganizeStrategiesProps {
  strategy: Strategy;
  onStrategyChange: (s: Strategy) => void;
}

const STRATEGIES = [
  {
    id: "ai" as Strategy,
    label: "AI",
    sublabel: "Smart context",
    icon: <Sparkles size={14} />,
    color: "#6C5CE7",
    description: "AI-proposed paths based on file content and context",
  },
  {
    id: "date" as Strategy,
    label: "By Date",
    sublabel: "Year / Month",
    icon: <Calendar size={14} />,
    color: "#0984E3",
    description: "Organize by modification year and month",
  },
  {
    id: "type" as Strategy,
    label: "By Type",
    sublabel: "Category",
    icon: <Tag size={14} />,
    color: "#00B894",
    description: "Group by file type: Documents, Images, Code…",
  },
];

export function OrganizeStrategies({ strategy, onStrategyChange }: OrganizeStrategiesProps) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="text-xs font-medium whitespace-nowrap" style={{ color: "var(--text-secondary)" }}>
        Sort by:
      </span>
      <div className="flex gap-1.5">
        {STRATEGIES.map((s) => {
          const isActive = strategy === s.id;
          return (
            <button
              key={s.id}
              onClick={() => onStrategyChange(s.id)}
              title={s.description}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={{
                background: isActive ? s.color + "22" : "var(--bg-tertiary)",
                color: isActive ? s.color : "var(--text-secondary)",
                border: isActive ? `1px solid ${s.color}55` : "1px solid transparent",
              }}
            >
              <span style={{ color: isActive ? s.color : "var(--text-secondary)" }}>
                {s.icon}
              </span>
              {s.label}
              <span
                className="text-[10px] opacity-70"
                style={{ color: isActive ? s.color : "var(--text-secondary)" }}
              >
                {s.sublabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
