import type { Classification } from "../stores/appStore";

export interface CustomRule {
  id: string;
  pattern: string; // glob: "*.pdf", "Invoice*", "IMG_*", "report*.docx"
  folder: string; // destination path or path fragment: "Documents/Invoices"
  enabled: boolean;
}

/** Simple glob match: * = any chars, ? = one char, case-insensitive. */
export function globMatch(pattern: string, name: string): boolean {
  const p = pattern.toLowerCase().trim();
  const n = name.toLowerCase();
  // Convert glob to regex
  const regex = new RegExp(
    "^" +
      p
        .split("")
        .map((c) => {
          if (c === "*") return ".*";
          if (c === "?") return ".";
          return c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
        })
        .join("") +
      "$"
  );
  return regex.test(n);
}

/**
 * Apply user-defined custom rules to scan results.
 * Rules are applied in order; first match wins and overrides proposedFolder.
 * The base folder is preserved when the rule folder doesn't start with /.
 */
export function applyCustomRules(
  results: Classification[],
  rules: CustomRule[],
  baseFolder: string
): Classification[] {
  const active = rules.filter((r) => r.enabled && r.pattern.trim() && r.folder.trim());
  if (active.length === 0) return results;

  return results.map((r) => {
    for (const rule of active) {
      if (globMatch(rule.pattern, r.file.name)) {
        const folder = rule.folder.startsWith("/") || rule.folder.startsWith("~")
          ? rule.folder.replace(/^~/, baseFolder.split("/").slice(0, 3).join("/"))
          : `${baseFolder}/${rule.folder}`;
        return { ...r, proposedFolder: folder };
      }
    }
    return r;
  });
}

export function serializeRules(rules: CustomRule[]): string {
  return JSON.stringify(rules);
}

export function deserializeRules(json: string): CustomRule[] {
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) return parsed as CustomRule[];
    return [];
  } catch {
    return [];
  }
}
