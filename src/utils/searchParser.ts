import type { Classification } from "../stores/appStore";

/**
 * Parse and apply smart search operators to scan results.
 *
 * Supported operators:
 *   category:<name>   cat:<name>       Filter by category (partial match)
 *   ext:<extension>   .pdf             Filter by file extension
 *   size:>1MB         size:<100KB      Filter by file size
 *   conf:>80          confidence:>80   Filter by confidence % (0-100)
 *   approved:yes|no                    Filter by approval state
 *   mod:today|week|month              Filter by modification date
 *
 * Bare text (no operator) matches filename, category, or proposed folder.
 *
 * Multiple operators can be combined: `category:images ext:jpg conf:>70`
 */

export interface ParsedQuery {
  bare: string; // free-text part after removing operators
  operators: Operator[];
}

type Operator =
  | { type: "category"; value: string }
  | { type: "ext"; value: string }
  | { type: "size"; op: ">" | "<"; bytes: number }
  | { type: "conf"; op: ">" | "<" | "="; value: number }
  | { type: "approved"; value: boolean }
  | { type: "mod"; period: "today" | "week" | "month" };

const SIZE_UNITS: Record<string, number> = {
  b: 1, kb: 1024, mb: 1048576, gb: 1073741824,
};

function parseSize(raw: string): number {
  const m = raw.toLowerCase().match(/^([0-9.]+)\s*(b|kb|mb|gb)?$/);
  if (!m) return 0;
  return parseFloat(m[1]) * (SIZE_UNITS[m[2] ?? "b"] ?? 1);
}

export function parseQuery(raw: string): ParsedQuery {
  const operators: Operator[] = [];
  let bare = raw;

  const push = (pattern: RegExp, handler: (m: RegExpMatchArray) => void) => {
    bare = bare.replace(pattern, (_, ...args) => {
      handler([_, ...args] as RegExpMatchArray);
      return " ";
    });
  };

  // category:/cat:
  push(/(category|cat):(\S+)/gi, ([, , val]) =>
    operators.push({ type: "category", value: val.toLowerCase() })
  );

  // ext:.pdf or ext:pdf
  push(/ext:\.?(\S+)/gi, ([, , val]) =>
    operators.push({ type: "ext", value: val.toLowerCase().replace(/^\./, "") })
  );

  // bare .pdf shorthand
  push(/\.[a-z0-9]{1,6}\b/gi, ([m]) =>
    operators.push({ type: "ext", value: m.slice(1).toLowerCase() })
  );

  // size:>1MB  size:<500KB
  push(/size:([<>])([0-9.]+\s*[a-z]*)/gi, ([, , op, val]) =>
    operators.push({ type: "size", op: op as ">" | "<", bytes: parseSize(val) })
  );

  // conf:>80  confidence:<50
  push(/(conf|confidence):([<>=]?)([0-9]+)/gi, ([, , , op, val]) =>
    operators.push({
      type: "conf",
      op: (op || "=") as ">" | "<" | "=",
      value: parseInt(val),
    })
  );

  // approved:yes / approved:no
  push(/approved:(yes|no|true|false)/gi, ([, , val]) =>
    operators.push({ type: "approved", value: val === "yes" || val === "true" })
  );

  // mod:today  mod:week  mod:month
  push(/mod:(today|week|month)/gi, ([, , period]) =>
    operators.push({ type: "mod", period: period as "today" | "week" | "month" })
  );

  return { bare: bare.trim(), operators };
}

export function matchesQuery(r: Classification, query: ParsedQuery): boolean {
  // Apply operators
  for (const op of query.operators) {
    switch (op.type) {
      case "category":
        if (!r.category.toLowerCase().includes(op.value)) return false;
        break;
      case "ext":
        if (r.file.extension.toLowerCase() !== op.value) return false;
        break;
      case "size": {
        if (op.op === ">" && r.file.size <= op.bytes) return false;
        if (op.op === "<" && r.file.size >= op.bytes) return false;
        break;
      }
      case "conf": {
        const pct = Math.round(r.confidence * 100);
        if (op.op === ">" && pct <= op.value) return false;
        if (op.op === "<" && pct >= op.value) return false;
        if (op.op === "=" && pct !== op.value) return false;
        break;
      }
      case "approved":
        if (r.approved !== op.value) return false;
        break;
      case "mod": {
        const modified = new Date(r.file.modified).getTime();
        const now = Date.now();
        const day = 86400000;
        if (op.period === "today" && now - modified > day) return false;
        if (op.period === "week" && now - modified > 7 * day) return false;
        if (op.period === "month" && now - modified > 30 * day) return false;
        break;
      }
    }
  }

  // Bare text match
  if (query.bare) {
    const q = query.bare.toLowerCase();
    return (
      r.file.name.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.proposedFolder.toLowerCase().includes(q)
    );
  }

  return true;
}

export const SEARCH_OPERATORS_HELP = [
  { op: "category:Images", desc: "Filter by category" },
  { op: "ext:pdf", desc: "Filter by extension" },
  { op: "size:>1MB", desc: "Filter by file size" },
  { op: "conf:>80", desc: "Confidence above 80%" },
  { op: "approved:no", desc: "Show rejected files" },
  { op: "mod:today", desc: "Modified today" },
];
