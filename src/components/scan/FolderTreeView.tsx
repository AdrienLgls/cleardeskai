import { useState } from "react";
import { ChevronRight, ChevronDown, Folder, FolderOpen, File, Check, X } from "lucide-react";

interface Classification {
  file: { path: string; name: string; extension: string; size: number; modified: string; mimeType: string };
  proposedFolder: string;
  proposedName?: string;
  confidence: number;
  category: string;
  reasoning: string;
  approved: boolean;
}

interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  files: Classification[];
  isExpanded: boolean;
}

function buildTree(results: Classification[], baseFolder: string): TreeNode {
  const root: TreeNode = {
    name: baseFolder.split("/").pop() || baseFolder,
    fullPath: baseFolder,
    children: new Map(),
    files: [],
    isExpanded: true,
  };

  for (const r of results) {
    const folder = r.proposedFolder;
    // Get relative path from baseFolder
    const relative = folder.startsWith(baseFolder)
      ? folder.slice(baseFolder.length).replace(/^\//, "")
      : folder;

    const parts = relative ? relative.split("/").filter(Boolean) : [];

    let node = root;
    let currentPath = baseFolder;
    for (const part of parts) {
      currentPath = `${currentPath}/${part}`;
      if (!node.children.has(part)) {
        node.children.set(part, {
          name: part,
          fullPath: currentPath,
          children: new Map(),
          files: [],
          isExpanded: true,
        });
      }
      node = node.children.get(part)!;
    }
    node.files.push(r);
  }

  return root;
}

const categoryColors: Record<string, string> = {
  Documents: "#6C5CE7", Images: "#00B894", Videos: "#E17055",
  Music: "#FDCB6E", Code: "#0984E3", Archives: "#636E72",
  PDFs: "#D63031", Invoices: "#00CEC9", Screenshots: "#A29BFE",
  Spreadsheets: "#55EFC4", Presentations: "#E84393", Fonts: "#74B9FF",
  Databases: "#81ECEC", Design: "#FAB1A0", Projects: "#FD79A8", Other: "#B2BEC3",
};

function getFileColor(category: string): string {
  return categoryColors[category] || "#B2BEC3";
}

interface FileNodeProps {
  classification: Classification;
  onToggle: () => void;
}

function FileNode({ classification, onToggle }: FileNodeProps) {
  const name = classification.proposedName || classification.file.name;
  const color = getFileColor(classification.category);
  return (
    <div
      className="flex items-center gap-2 px-2 py-1 rounded-md cursor-pointer group transition-colors"
      style={{ opacity: classification.approved ? 1 : 0.45 }}
      onClick={onToggle}
      title={classification.reasoning}
    >
      <File size={13} style={{ color, flexShrink: 0 }} />
      <span className="text-xs truncate flex-1" style={{ color: "var(--text-primary)" }}>
        {name}
      </span>
      <span
        className="text-[10px] px-1.5 py-0.5 rounded-full flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ background: color + "22", color }}
      >
        {classification.category}
      </span>
      <div
        className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
        style={{
          background: classification.approved ? "var(--success)" : "var(--bg-tertiary)",
          border: classification.approved ? "none" : "1px solid var(--border)",
        }}
      >
        {classification.approved ? (
          <Check size={9} style={{ color: "white" }} strokeWidth={3} />
        ) : (
          <X size={9} style={{ color: "var(--text-secondary)" }} strokeWidth={2} />
        )}
      </div>
    </div>
  );
}

interface FolderNodeProps {
  node: TreeNode;
  depth: number;
  onToggleFile: (classification: Classification) => void;
  onToggleFolder: (node: TreeNode) => void;
}

function FolderNode({ node, depth, onToggleFile, onToggleFolder }: FolderNodeProps) {
  const totalFiles = countFiles(node);
  const approvedFiles = countApproved(node);
  const hasContent = node.children.size > 0 || node.files.length > 0;

  if (!hasContent) return null;

  const isRoot = depth === 0;

  return (
    <div style={{ marginLeft: isRoot ? 0 : 16 }}>
      {/* Folder header */}
      <div
        className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer group transition-colors"
        style={{ background: isRoot ? "var(--bg-tertiary)" : undefined }}
        onClick={() => onToggleFolder(node)}
      >
        <span style={{ color: "var(--text-secondary)", flexShrink: 0 }}>
          {node.isExpanded ? (
            <ChevronDown size={14} />
          ) : (
            <ChevronRight size={14} />
          )}
        </span>
        {node.isExpanded ? (
          <FolderOpen size={15} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        ) : (
          <Folder size={15} style={{ color: "#FDCB6E", flexShrink: 0 }} />
        )}
        <span
          className="text-sm font-medium truncate flex-1"
          style={{ color: isRoot ? "var(--text-primary)" : "var(--text-secondary)" }}
        >
          {node.name}
        </span>
        <span
          className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0"
          style={{
            background: approvedFiles === totalFiles ? "var(--success)" + "22" : "var(--bg-tertiary)",
            color: approvedFiles === totalFiles ? "var(--success)" : "var(--text-secondary)",
          }}
        >
          {approvedFiles}/{totalFiles}
        </span>
      </div>

      {/* Children */}
      {node.isExpanded && (
        <div className="ml-4 border-l" style={{ borderColor: "var(--border)" }}>
          <div className="ml-2">
            {/* Subfolders first */}
            {Array.from(node.children.values()).map((child) => (
              <FolderNode
                key={child.fullPath}
                node={child}
                depth={depth + 1}
                onToggleFile={onToggleFile}
                onToggleFolder={onToggleFolder}
              />
            ))}
            {/* Files */}
            {node.files.map((c, i) => (
              <FileNode
                key={c.file.path + i}
                classification={c}
                onToggle={() => onToggleFile(c)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function countFiles(node: TreeNode): number {
  let count = node.files.length;
  for (const child of node.children.values()) {
    count += countFiles(child);
  }
  return count;
}

function countApproved(node: TreeNode): number {
  let count = node.files.filter((f) => f.approved).length;
  for (const child of node.children.values()) {
    count += countApproved(child);
  }
  return count;
}

interface FolderTreeViewProps {
  results: Classification[];
  baseFolder: string;
  onToggleApproval: (filePath: string) => void;
}

export function FolderTreeView({ results, baseFolder, onToggleApproval }: FolderTreeViewProps) {
  const [tree, setTree] = useState<TreeNode>(() => buildTree(results, baseFolder));

  // Rebuild tree when results change (approvals toggle)
  const currentTree = buildTree(results, baseFolder);
  // Preserve expanded state from previous tree
  mergeExpandedState(currentTree, tree);

  function mergeExpandedState(target: TreeNode, source: TreeNode) {
    target.isExpanded = source.isExpanded;
    for (const [key, targetChild] of target.children) {
      const sourceChild = source.children.get(key);
      if (sourceChild) {
        mergeExpandedState(targetChild, sourceChild);
      }
    }
  }

  function handleToggleFolder(node: TreeNode) {
    // Toggle in current tree by path
    toggleNodeExpanded(currentTree, node.fullPath);
    setTree({ ...currentTree });
  }

  function toggleNodeExpanded(node: TreeNode, targetPath: string) {
    if (node.fullPath === targetPath) {
      node.isExpanded = !node.isExpanded;
      return;
    }
    for (const child of node.children.values()) {
      toggleNodeExpanded(child, targetPath);
    }
  }

  function handleExpandAll() {
    expandAll(currentTree, true);
    setTree({ ...currentTree });
  }

  function handleCollapseAll() {
    expandAll(currentTree, false);
    currentTree.isExpanded = true; // keep root open
    setTree({ ...currentTree });
  }

  function expandAll(node: TreeNode, expanded: boolean) {
    node.isExpanded = expanded;
    for (const child of node.children.values()) {
      expandAll(child, expanded);
    }
  }

  const totalFiles = results.length;
  const approvedFiles = results.filter((r) => r.approved).length;
  const folderCount = countFolders(currentTree);

  return (
    <div>
      {/* Tree stats bar */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-3 text-xs" style={{ color: "var(--text-secondary)" }}>
          <span>
            <span className="font-medium" style={{ color: "var(--text-primary)" }}>{folderCount}</span> folders
          </span>
          <span>·</span>
          <span>
            <span className="font-medium" style={{ color: "var(--text-primary)" }}>{totalFiles}</span> files
          </span>
          <span>·</span>
          <span style={{ color: "var(--success)" }}>
            <span className="font-medium">{approvedFiles}</span> approved
          </span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExpandAll}
            className="text-[10px] px-2 py-1 rounded transition-colors"
            style={{ color: "var(--text-secondary)", background: "var(--bg-tertiary)" }}
          >
            Expand all
          </button>
          <button
            onClick={handleCollapseAll}
            className="text-[10px] px-2 py-1 rounded transition-colors"
            style={{ color: "var(--text-secondary)", background: "var(--bg-tertiary)" }}
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* Tree */}
      <div
        className="rounded-xl border p-3 overflow-auto"
        style={{ background: "var(--bg-secondary)", borderColor: "var(--border)", maxHeight: "60vh" }}
      >
        <FolderNode
          node={currentTree}
          depth={0}
          onToggleFile={(c) => onToggleApproval(c.file.path)}
          onToggleFolder={handleToggleFolder}
        />
      </div>

      <p className="text-[10px] mt-2 text-center" style={{ color: "var(--text-secondary)" }}>
        Click a file to toggle approval · Click a folder to collapse/expand
      </p>
    </div>
  );
}

function countFolders(node: TreeNode): number {
  let count = node.children.size > 0 || node.files.length > 0 ? 1 : 0;
  for (const child of node.children.values()) {
    count += countFolders(child);
  }
  return count;
}
