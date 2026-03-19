import type { Classification } from "../stores/appStore";

export interface ConflictGroup {
  destPath: string; // normalized "folder/filename"
  indices: number[]; // indices in results array
}

/**
 * Detect intra-batch destination conflicts: multiple approved files
 * proposed to the exact same destination path (folder + filename).
 *
 * These are safe (backend auto-renames), but the user should know
 * before clicking Apply so they can review or adjust.
 */
export function detectConflicts(results: Classification[]): {
  groups: ConflictGroup[];
  conflictIndices: Set<number>;
} {
  const byDest = new Map<string, number[]>();

  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (!r.approved) continue; // only care about approved files

    const filename = r.proposedName ?? r.file.name;
    const destPath = `${r.proposedFolder}/${filename}`.toLowerCase();

    const bucket = byDest.get(destPath) ?? [];
    bucket.push(i);
    byDest.set(destPath, bucket);
  }

  const groups: ConflictGroup[] = [];
  const conflictIndices = new Set<number>();

  for (const [destPath, indices] of byDest) {
    if (indices.length < 2) continue;
    groups.push({ destPath, indices });
    for (const i of indices) conflictIndices.add(i);
  }

  return { groups, conflictIndices };
}
