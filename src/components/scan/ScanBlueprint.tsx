import { useState, useMemo } from "react";
import {
  Folder, FolderOpen, File, ChevronRight, ChevronDown,
  LayoutGrid, ArrowRight, Check, X, Sparkles, Info,
  Tag, Calendar, Brain,
} from "lucide-react";
import type { Classification } from "../../stores/appStore";

// ─── Strategy types ───────────────────────────────────────────────────────────

export type Strategy = "ai" | "type" | "date";

interface StrategyConfig {
  id: Strategy;
  label: string;
  description: string;
  icon: React.ReactNode;
  color: string;
}

const STRATEGIES: StrategyConfig[] = [
  {
    id: "ai",
    label: "AI Smart",
    description: "Context-aware: invoices, courses, projects",
    icon: <Brain size={14} />,
    color: "#6C5CE7",
  },
  {
    id: "type",
    label: "By Type",
    description: "Documents / Images / Videos / Code…",
    icon: <Tag size={14} />,
    color: "#00B894",
  },
  {
    id: "date",
    label: "By Date",
    description: "Year → Month → Category",
    icon: <Calendar size={14} />,
    color: "#0984E3",
  },
];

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

function computeFolder(r: Classification, strategy: Strategy, baseFolder: string): string {
  if (strategy === "ai") return r.proposedFolder;

  if (strategy === "type") {
    const sub = CATEGORY_FOLDERS[r.category] ?? r.category;
    return `${baseFolder}/${sub}`;
  }

  // date
  const date = new Date(r.file.modified);
  const year = date.getFullYear();
  const month = date.toLocaleString("en", { month: "long" });
  const sub = CATEGORY_FOLDERS[r.category] ?? r.category;
  return `${baseFolder}/${sub}/${year}/${month}`;
}

// ─── Tree types & helpers ─────────────────────────────────────────────────────

interface FolderNode {
  name: string;
  path: string;
  files: Classification[];
  children: Record<string, FolderNode>;
}

function buildTree(results: Classification[]): FolderNode {
  const root: FolderNode = { name: "", path: "", files: [], children: {} };

  for (const r of results) {
    const parts = r.proposedFolder.split("/").filter(Boolean);
    let node = root;
    let currentPath = "";

    for (const part of parts) {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      if (!node.children[part]) {
        node.children[part] = { name: part, path: currentPath, files: [], children: {} };
      }
      node = node.children[part];
    }
    node.files.push(r);
  }

  return root;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CAT_COLORS: Record<string, string> = {
  Documents: "#6C5CE7", Images: "#00B894", Videos: "#E17055",
  Music: "#FDCB6E", Code: "#0984E3", Archives: "#636E72",
  PDFs: "#D63031", Invoices: "#00CEC9", Screenshots: "#A29BFE",
  Spreadsheets: "#55EFC4", Presentations: "#E84393", Fonts: "#74B9FF",
  Databases: "#81ECEC", Design: "#FAB1A0", Projects: "#FD79A8", Other: "#B2BEC3",
};

function categoryColor(cat: string) {
  return CAT_COLORS[cat] || "#B2BEC3";
}

function countFiles(node: FolderNode): number {
  return node.files.length + Object.values(node.children).reduce((s, c) => s + countFiles(c), 0);
}

function countFolders(node: FolderNode): number {
  return Object.keys(node.children).length +
    Object.values(node.children).reduce((s, c) => s + countFolders(c), 0);
}

// ─── Tree node component ──────────────────────────────────────────────────────

interface TreeNodeProps {
  node: FolderNode;
  depth: number;
}

function TreeNode({ node, depth }: TreeNodeProps) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = Object.keys(node.children).length > 0;
  const fileCount = countFiles(node);
  const cats = [...new Set(node.files.map((f) => f.category))];

  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 w-full text-left py-1 px-2 rounded transition-colors hover:bg-white/5"
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {hasChildren ? (
          open
            ? <ChevronDown size={12} style={{ color: "var(--text-muted)" }} />
            : <ChevronRight size={12} style={{ color: "var(--text-muted)" }} />
        ) : (
          <span style={{ width: 12 }} />
        )}

        {open && hasChildren ? (
          <FolderOpen size={14} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        ) : (
          <Folder size={14} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        )}

        <span className="text-sm font-medium flex-1 truncate" style={{ color: "var(--text-primary)" }}>
          {node.name}
        </span>

        <div className="flex items-center gap-2 ml-auto">
          {cats.slice(0, 3).map((cat) => (
            <span
              key={cat}
              className="w-2 h-2 rounded-full flex-shrink-0"
              title={cat}
              style={{ background: categoryColor(cat) }}
            />
          ))}
          <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
            {fileCount} {fileCount === 1 ? "file" : "files"}
          </span>
        </div>
      </button>

      {open && (
        <div>
          {Object.values(node.children)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((child) => (
              <TreeNode key={child.path} node={child} depth={depth + 1} />
            ))}
          {node.files.slice(0, 4).map((r) => (
            <div
              key={r.file.path}
              className="flex items-center gap-1.5 py-0.5 px-2"
              style={{ paddingLeft: `${(depth + 1) * 16 + 8}px` }}
            >
              <span style={{ width: 12 }} />
              <File size={12} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
              <span className="text-xs truncate" style={{ color: "var(--text-secondary)" }} title={r.file.name}>
                {r.file.name}
              </span>
              <span className="ml-auto text-xs flex-shrink-0" style={{ color: categoryColor(r.category) }}>
                {r.category}
              </span>
            </div>
          ))}
          {node.files.length > 4 && (
            <div
              className="flex items-center gap-1.5 py-0.5 px-2"
              style={{ paddingLeft: `${(depth + 1) * 16 + 8}px` }}
            >
              <span style={{ width: 12 }} />
              <span className="text-xs italic" style={{ color: "var(--text-muted)" }}>
                +{node.files.length - 4} more…
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

interface Props {
  results: Classification[];
  onReview: () => void;
  /** Called with strategy-overridden results so ScanView applies the right paths */
  onApplyAll: (strategyResults: Classification[]) => void;
  applying: boolean;
  folderPath: string;
}

export function ScanBlueprint({ results, onReview, onApplyAll, applying, folderPath }: Props) {
  const [strategy, setStrategy] = useState<Strategy>("ai");

  const pathParts = folderPath.split("/");
  const folderName = pathParts[pathParts.length - 1] ?? folderPath;

  /** Results with proposedFolder overridden by current strategy */
  const activeResults = useMemo<Classification[]>(() => {
    if (strategy === "ai") return results;
    return results.map((r) => ({
      ...r,
      proposedFolder: computeFolder(r, strategy, folderPath),
    }));
  }, [results, strategy, folderPath]);

  const tree = useMemo(() => buildTree(activeResults), [activeResults]);
  const totalSize = useMemo(() => results.reduce((s, r) => s + r.file.size, 0), [results]);
  const approvedCount = activeResults.filter((r) => r.approved).length;
  const totalFolders = useMemo(() => countFolders(tree), [tree]);

  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, { count: number; size: number }> = {};
    for (const r of results) {
      if (!counts[r.category]) counts[r.category] = { count: 0, size: 0 };
      counts[r.category].count++;
      counts[r.category].size += r.file.size;
    }
    return Object.entries(counts).sort((a, b) => b[1].count - a[1].count);
  }, [results]);

  const avgConfidence = useMemo(() => {
    if (results.length === 0) return 0;
    return Math.round(results.reduce((s, r) => s + r.confidence, 0) / results.length);
  }, [results]);

  const activeStrategyConfig = STRATEGIES.find((s) => s.id === strategy)!;

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div
        className="rounded-2xl p-6 border"
        style={{
          background: "linear-gradient(135deg, var(--bg-secondary) 0%, var(--bg-tertiary) 100%)",
          borderColor: "var(--border)",
        }}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={16} style={{ color: "var(--accent)" }} />
              <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--accent)" }}>
                Organization Blueprint
              </span>
            </div>
            <h2 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {folderName}
            </h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              Choose a strategy, then apply or fine-tune
            </p>
          </div>
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium"
            style={{ background: "var(--success)22", color: "var(--success)" }}
          >
            <Check size={12} />
            {avgConfidence}% avg. confidence
          </div>
        </div>

        {/* Stat row */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Files", value: results.length },
            { label: "Categories", value: categoryBreakdown.length },
            { label: "Folders", value: totalFolders },
            { label: "Total size", value: formatBytes(totalSize) },
          ].map(({ label, value }) => (
            <div
              key={label}
              className="rounded-xl p-3 text-center"
              style={{ background: "var(--bg-primary)" }}
            >
              <div className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {value}
              </div>
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strategy selector */}
      <div
        className="rounded-2xl p-4 border"
        style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
      >
        <p className="text-xs font-medium mb-3" style={{ color: "var(--text-muted)" }}>
          ORGANIZATION STRATEGY
        </p>
        <div className="flex gap-3">
          {STRATEGIES.map((s) => {
            const active = s.id === strategy;
            return (
              <button
                key={s.id}
                onClick={() => setStrategy(s.id)}
                className="flex-1 flex flex-col gap-1.5 items-start p-4 rounded-xl border transition-all btn-press"
                style={{
                  background: active ? s.color + "18" : "var(--bg-tertiary)",
                  borderColor: active ? s.color : "var(--border)",
                }}
              >
                <div className="flex items-center gap-2">
                  <span style={{ color: active ? s.color : "var(--text-muted)" }}>{s.icon}</span>
                  <span
                    className="text-sm font-semibold"
                    style={{ color: active ? s.color : "var(--text-primary)" }}
                  >
                    {s.label}
                  </span>
                  {active && (
                    <span
                      className="ml-auto text-xs px-1.5 py-0.5 rounded font-medium"
                      style={{ background: s.color, color: "#fff" }}
                    >
                      Active
                    </span>
                  )}
                </div>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {s.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-5 gap-5">
        {/* Category breakdown */}
        <div
          className="col-span-2 rounded-2xl p-4 border space-y-3"
          style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
        >
          <h3 className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            By category
          </h3>

          <div className="flex h-2.5 rounded-full overflow-hidden gap-px" style={{ background: "var(--bg-tertiary)" }}>
            {categoryBreakdown.map(([cat, { count }]) => (
              <div
                key={cat}
                style={{
                  width: `${(count / results.length) * 100}%`,
                  background: categoryColor(cat),
                }}
              />
            ))}
          </div>

          <div className="space-y-2 mt-1">
            {categoryBreakdown.map(([cat, { count, size }]) => (
              <div key={cat} className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                  style={{ background: categoryColor(cat) }}
                />
                <span className="text-xs flex-1 truncate" style={{ color: "var(--text-secondary)" }}>
                  {cat}
                </span>
                <span className="text-xs tabular-nums font-medium" style={{ color: "var(--text-primary)" }}>
                  {count}
                </span>
                <span className="text-xs tabular-nums" style={{ color: "var(--text-muted)" }}>
                  {formatBytes(size)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Folder tree — updates with strategy */}
        <div
          className="col-span-3 rounded-2xl border overflow-hidden"
          style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
        >
          <div
            className="flex items-center gap-2 px-4 py-3 border-b"
            style={{ borderColor: "var(--border)" }}
          >
            <LayoutGrid size={14} style={{ color: activeStrategyConfig.color }} />
            <span className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
              {activeStrategyConfig.label} — proposed structure
            </span>
            <span
              className="ml-auto flex items-center gap-1 text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              <Info size={11} />
              click to expand
            </span>
          </div>

          <div className="overflow-y-auto py-2" style={{ maxHeight: 280 }}>
            {Object.values(tree.children)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((child) => (
                <TreeNode key={child.path} node={child} depth={0} />
              ))}
          </div>
        </div>
      </div>

      {/* Before → After path summary — uses activeResults */}
      <div
        className="rounded-2xl p-4 border"
        style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
      >
        <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--text-primary)" }}>
          Preview — top moves ({activeStrategyConfig.label})
        </h3>
        <div className="space-y-1.5">
          {activeResults
            .filter((r) => r.approved)
            .slice(0, 6)
            .map((r) => (
              <div key={r.file.path} className="flex items-center gap-2 text-xs">
                <span
                  className="truncate max-w-[200px]"
                  style={{ color: "var(--text-muted)" }}
                  title={r.file.path}
                >
                  {(() => { const p = r.file.path.split("/"); return p[p.length - 2] ?? "~"; })()}/{r.file.name}
                </span>
                <ArrowRight size={11} style={{ color: activeStrategyConfig.color, flexShrink: 0 }} />
                <span
                  className="truncate"
                  style={{ color: "var(--text-secondary)" }}
                  title={`${r.proposedFolder}/${r.proposedName ?? r.file.name}`}
                >
                  {r.proposedFolder.split("/").slice(-2).join("/")}/{r.proposedName ?? r.file.name}
                </span>
                <span
                  className="ml-auto flex-shrink-0 text-xs px-2 py-0.5 rounded-full"
                  style={{ background: categoryColor(r.category) + "22", color: categoryColor(r.category) }}
                >
                  {r.category}
                </span>
              </div>
            ))}
          {activeResults.filter((r) => r.approved).length > 6 && (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              +{activeResults.filter((r) => r.approved).length - 6} more approved moves…
            </p>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => onApplyAll(activeResults)}
          disabled={applying || approvedCount === 0}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm btn-press disabled:opacity-40"
          style={{ background: activeStrategyConfig.color, color: "#fff" }}
        >
          {applying ? (
            <>Applying…</>
          ) : (
            <>
              <Check size={15} />
              Apply {approvedCount} moves · {activeStrategyConfig.label}
            </>
          )}
        </button>
        <button
          onClick={onReview}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm btn-press"
          style={{ background: "var(--bg-secondary)", color: "var(--text-primary)", border: "1px solid var(--border)" }}
        >
          <X size={15} />
          Review details
        </button>
      </div>
    </div>
  );
}
