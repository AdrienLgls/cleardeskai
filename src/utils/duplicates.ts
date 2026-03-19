import type { Classification } from "../stores/appStore";

export interface DuplicateGroup {
  key: string; // "name:size" or "name"
  confidence: "high" | "possible";
  indices: number[]; // indices into results array
}

/**
 * Detect potential duplicate files in scan results.
 *
 * High confidence: same filename + same size (very likely the same file in two places).
 * Possible: same filename but different sizes (could be different versions).
 *
 * Files < 1KB are excluded to avoid false positives on tiny placeholder files.
 */
export function detectDuplicates(results: Classification[]): {
  groups: DuplicateGroup[];
  duplicateIndices: Set<number>;
} {
  const byNameSize = new Map<string, number[]>();
  const byName = new Map<string, number[]>();

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.file.size < 1024) continue; // skip tiny files

    const nameLower = r.file.name.toLowerCase();
    const nameKey = nameLower;
    const nameSizeKey = `${nameLower}::${r.file.size}`;

    const nsBucket = byNameSize.get(nameSizeKey) ?? [];
    nsBucket.push(i);
    byNameSize.set(nameSizeKey, nsBucket);

    const nBucket = byName.get(nameKey) ?? [];
    nBucket.push(i);
    byName.set(nameKey, nBucket);
  }

  const groups: DuplicateGroup[] = [];
  const highConfidenceIndices = new Set<number>();

  // High confidence: same name + same size
  for (const [key, indices] of byNameSize) {
    if (indices.length < 2) continue;
    groups.push({ key, confidence: "high", indices });
    for (const i of indices) highConfidenceIndices.add(i);
  }

  // Possible: same name, different sizes (exclude already-grouped ones)
  for (const [key, indices] of byName) {
    if (indices.length < 2) continue;
    const filtered = indices.filter((i) => !highConfidenceIndices.has(i));
    if (filtered.length < 2) continue;
    groups.push({ key, confidence: "possible", indices: filtered });
  }

  const duplicateIndices = new Set<number>();
  for (const g of groups) {
    for (const i of g.indices) duplicateIndices.add(i);
  }

  return { groups, duplicateIndices };
}
