import type { PlacedOrnament } from "./types";

// Shared by the server migration, the hit surface and new ornament placement.
export const lowestBranch = -1.02;
export const highestBranch = 3.8;
export const ornamentSpacing = 0.72;

export function branchRadius(y: number) {
  return 2.18 - 0.442 * y;
}

export const canopy = {
  centerY: (highestBranch + lowestBranch) / 2,
  topRadius: branchRadius(highestBranch),
  bottomRadius: branchRadius(lowestBranch),
  height: highestBranch - lowestBranch,
};

export function onTree(
  angle: number,
  height: number,
): PlacedOrnament["position"] {
  const y = Math.max(lowestBranch, Math.min(highestBranch, height));
  const radius = branchRadius(y);
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
}
