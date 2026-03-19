import { useState } from "react";
import { ChevronRight, ChevronDown, Folder, FolderOpen, File, ArrowRight } from "lucide-react";

interface Classification {
  file: { path: string; name: string; extension: string; size: number; modified: string; mimeType: string };
  proposedFolder: string;
  proposedName?: string;
  confidence: number;
  category: string;
  reasoning: string;
  approved: boolean;
}

// ── Tree node ──────────────────────────────────────────────────────────────

interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  files: Classification[];
  expanded: boolean;
}

function makeNode(name: string, fullPath: string): TreeNode {
  return { name, fullPath, children: new Map(), files: [], expanded: true };
}

function buildBeforeTree(results: Classification[], baseFolder: string): TreeNode {
  const root = makeNode(baseFolder.split("/").pop() || baseFolder, baseFolder);

  for (const r of results) {
    // Build from current file path, relative to baseFolder
    const dir = r.file.path.substring(0, r.file.path.lastIndexOf("/"));
    const relative = dir.startsWith(baseFolder) ? dir.slice(baseFolder.length).replace(/^\//, "") : "";
    const parts = relative ? relative.split("/").filter(Boolean) : [];

    let node = root;
    let currentPath = baseFolder;
    for (const part of parts) {
      currentPath += `/${part}`;
      if (!node.children.has(part)) node.children.set(part, makeNode(part, currentPath));
      node = node.children.get(part)!;
    }
    node.files.push(r);
  }

  return root;
}

function buildAfterTree(results: Classification[], baseFolder: string): TreeNode {
  const root = makeNode(baseFolder.split("/").pop() || baseFolder, baseFolder);

  for (const r of results) {
    const folder = r.proposedFolder;
    const relative = folder.startsWith(baseFolder) ? folder.slice(baseFolder.length).replace(/^\//, "") : folder;
    const parts = relative ? relative.split("/").filter(Boolean) : [];

    let node = root;
    let currentPath = baseFolder;
    for (const part of parts) {
      currentPath += `/${part}`;
      if (!node.children.has(part)) node.children.set(part, makeNode(part, currentPath));
      node = node.children.get(part)!;
    }
    node.files.push(r);
  }

  return root;
}

// ── File stats ─────────────────────────────────────────────────────────────

function countAllFiles(node: TreeNode): number {
  return node.files.length + Array.from(node.children.values()).reduce((s, c) => s + countAllFiles(c), 0);
}

function countFolders(node: TreeNode): number {
  let count = node.children.size;
  for (const c of node.children.values()) count += countFolders(c);
  return count;
}

// ── Single tree column ─────────────────────────────────────────────────────

const categoryColors: Record<string, string> = {
  Documents: "#6C5CE7", Images: "#00B894", Videos: "#E17055",
  Music: "#FDCB6E", Code: "#0984E3", Archives: "#636E72",
  PDFs: "#D63031", Invoices: "#00CEC9", Screenshots: "#A29BFE",
  Spreadsheets: "#55EFC4", Presentations: "#E84393", Other: "#B2BEC3",
};

interface TreeColumnProps {
  node: TreeNode;
  depth?: number;
  side: "before" | "after";
  onToggle: (path: string) => void;
}

function TreeColumn({ node, depth = 0, side, onToggle }: TreeColumnProps) {
  const hasContent = node.children.size > 0 || node.files.length > 0;
  if (!hasContent && depth > 0) return null;

  const isRoot = depth === 0;
  const indent = depth * 14;

  return (
    <div>
      {/* Folder row */}
      <div
        className="flex items-center gap-1.5 py-0.5 px-2 rounded cursor-pointer group"
        style={{ paddingLeft: indent + 8, background: isRoot ? "var(--bg-tertiary)" : undefined }}
        onClick={() => onToggle(node.fullPath)}
      >
        <span style={{ color: "var(--text-secondary)", opacity: 0.6, flexShrink: 0 }}>
          {node.expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        </span>
        {node.expanded ? (
          <FolderOpen size={13} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        ) : (
          <Folder size={13} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        )}
        <span
          className="text-xs font-medium truncate"
          style={{ color: isRoot ? "var(--text-primary)" : "var(--text-secondary)" }}
        >
          {node.name}
        </span>
        {isRoot && (
          <span className="text-[10px] ml-auto flex-shrink-0" style={{ color: "var(--text-secondary)", opacity: 0.5 }}>
            {countAllFiles(node)} files · {countFolders(node)} folders
          </span>
        )}
      </div>

      {/* Children */}
      {node.expanded && (
        <div>
          {/* Sub-folders */}
          {Array.from(node.children.values()).map((child) => (
            <TreeColumn key={child.fullPath} node={child} depth={depth + 1} side={side} onToggle={onToggle} />
          ))}
          {/* Files */}
          {node.files.map((r, i) => {
            const name = side === "after" ? (r.proposedName || r.file.name) : r.file.name;
            const color = categoryColors[r.category] || "#B2BEC3";
            const isApproved = r.approved;
            return (
              <div
                key={r.file.path + i}
                className="flex items-center gap-1.5 py-0.5 px-2"
                style={{ paddingLeft: indent + 8 + 16, opacity: isApproved ? 1 : 0.35 }}
                title={r.reasoning}
              >
                <File size={11} style={{ color, flexShrink: 0 }} />
                <span
                  className="text-xs truncate"
                  style={{
                    color: "var(--text-primary)",
                    textDecoration: !isApproved ? "line-through" : undefined,
                  }}
                >
                  {name}
                </span>
                {side === "after" && r.proposedName && (
                  <span className="text-[9px] flex-shrink-0" style={{ color: "var(--accent)", opacity: 0.7 }}>
                    renamed
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Before/After stats bar ─────────────────────────────────────────────────

interface StatsBadgeProps {
  label: string;
  value: string | number;
  color?: string;
}

function StatsBadge({ label, value, color }: StatsBadgeProps) {
  return (
    <span className="flex items-center gap-1 text-xs">
      <span style={{ color: "var(--text-secondary)" }}>{label}</span>
      <span className="font-semibold tabular-nums" style={{ color: color ?? "var(--text-primary)" }}>
        {value}
      </span>
    </span>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

interface BeforeAfterViewProps {
  results: Classification[];
  baseFolder: string;
}

export function BeforeAfterView({ results, baseFolder }: BeforeAfterViewProps) {
  const [beforeTree, setBeforeTree] = useState(() => buildBeforeTree(results, baseFolder));
  const [afterTree, setAfterTree] = useState(() => buildAfterTree(results, baseFolder));

  // Recompute after tree when results change (approval toggles, strategy switches)
  const freshAfter = buildAfterTree(results, baseFolder);
  copyExpanded(freshAfter, afterTree);

  const freshBefore = buildBeforeTree(results, baseFolder);
  copyExpanded(freshBefore, beforeTree);

  function copyExpanded(target: TreeNode, source: TreeNode) {
    target.expanded = source.expanded;
    for (const [k, t] of target.children) {
      const s = source.children.get(k);
      if (s) copyExpanded(t, s);
    }
  }

  function toggleNode(tree: TreeNode, path: string): boolean {
    if (tree.fullPath === path) { tree.expanded = !tree.expanded; return true; }
    for (const child of tree.children.values()) if (toggleNode(child, path)) return true;
    return false;
  }

  function handleToggleBefore(path: string) {
    toggleNode(freshBefore, path);
    setBeforeTree({ ...freshBefore });
  }

  function handleToggleAfter(path: string) {
    toggleNode(freshAfter, path);
    setAfterTree({ ...freshAfter });
  }

  // Stats
  const approved = results.filter((r) => r.approved);
  const totalSize = approved.reduce((s, r) => s + r.file.size, 0);
  const categories = new Set(approved.map((r) => r.category)).size;
  const foldersAfter = countFolders(freshAfter);
  const fmt = (b: number) => b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1024).toFixed(0)} KB`;

  return (
    <div>
      {/* Stats bar */}
      <div
        className="flex items-center gap-4 px-4 py-2.5 rounded-xl mb-3"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
      >
        <StatsBadge label="files" value={approved.length} color="var(--success)" />
        <span style={{ color: "var(--border)" }}>·</span>
        <StatsBadge label="categories" value={categories} />
        <span style={{ color: "var(--border)" }}>·</span>
        <StatsBadge label="folders created" value={foldersAfter} />
        <span style={{ color: "var(--border)" }}>·</span>
        <StatsBadge label="total size" value={fmt(totalSize)} />
        <div className="ml-auto flex-shrink-0">
          <span className="text-[10px]" style={{ color: "var(--text-secondary)" }}>
            strikethrough = not approved
          </span>
        </div>
      </div>

      {/* Side-by-side tree */}
      <div className="grid grid-cols-2 gap-3">
        {/* Before */}
        <div
          className="rounded-xl border overflow-hidden"
          style={{ background: "var(--bg-secondary)", borderColor: "var(--border)" }}
        >
          <div
            className="flex items-center gap-2 px-4 py-2.5 border-b"
            style={{ background: "var(--bg-tertiary)", borderColor: "var(--border)" }}
          >
            <div className="w-2 h-2 rounded-full" style={{ background: "var(--danger)" }} />
            <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>Before</span>
            <span className="text-[10px] ml-auto" style={{ color: "var(--text-secondary)" }}>current structure</span>
          </div>
          <div className="p-2 overflow-auto" style={{ maxHeight: "55vh", fontFamily: "monospace" }}>
            <TreeColumn node={freshBefore} side="before" onToggle={handleToggleBefore} />
          </div>
        </div>

        {/* Arrow divider */}
        <div className="relative">
          <div
            className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center w-7 h-7 rounded-full"
            style={{ background: "var(--accent)", boxShadow: "0 0 12px var(--accent)55" }}
          >
            <ArrowRight size={14} style={{ color: "white" }} />
          </div>

          {/* After */}
          <div
            className="rounded-xl border overflow-hidden h-full"
            style={{ background: "var(--bg-secondary)", borderColor: "var(--accent)" }}
          >
            <div
              className="flex items-center gap-2 px-4 py-2.5 border-b"
              style={{ background: "var(--accent)" + "18", borderColor: "var(--accent)" + "44" }}
            >
              <div className="w-2 h-2 rounded-full" style={{ background: "var(--success)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>After</span>
              <span className="text-[10px] ml-auto" style={{ color: "var(--text-secondary)" }}>proposed organization</span>
            </div>
            <div className="p-2 overflow-auto" style={{ maxHeight: "55vh", fontFamily: "monospace" }}>
              <TreeColumn node={freshAfter} side="after" onToggle={handleToggleAfter} />
            </div>
          </div>
        </div>
      </div>

      <p className="text-[10px] mt-2 text-center" style={{ color: "var(--text-secondary)" }}>
        Click a folder to collapse · Rejected files are faded out
      </p>
    </div>
  );
}
