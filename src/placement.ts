import {
  Raycaster,
  Vector2,
  type Camera,
  type Mesh,
  type Vector3,
} from "three";
import type { OrnamentData } from "./types";
import { onTree, ornamentSpacing } from "./canopy.ts";
import { ornamentSize } from "./ownership.ts";
export { canopy, onTree } from "./canopy.ts";

export interface OrnamentSelection {
  id: string;
  mode: "inspect" | "move";
}

export function spinTarget(
  selection: OrnamentSelection | undefined,
  hovered: string | undefined,
) {
  if (!selection) return hovered;
  return selection.mode === "inspect" ? selection.id : undefined;
}

// Move the projected center by the pointer delta so grabbing the cap doesn't
// snap the middle of the ornament to the pointer.
export function dragPosition(
  camera: Camera,
  surface: Mesh,
  center: Vector3,
  dx: number,
  dy: number,
  { width, height }: { width: number; height: number },
): OrnamentData["position"] | undefined {
  const target = new Vector2(
    center.x + (2 * dx) / width,
    center.y - (2 * dy) / height,
  );
  const raycaster = new Raycaster();
  raycaster.setFromCamera(target, camera);
  const hit = raycaster.intersectObject(surface)[0];
  if (!hit) return;
  return onTree(Math.atan2(hit.point.x, hit.point.z), hit.point.y);
}

// Search outwards from the center of the current view for an open branch.
export function openBranch(
  angle: number,
  ornaments: OrnamentData[],
  size = ornamentSize.standard,
) {
  let best = onTree(angle, 1.45);
  let bestGap = -Infinity;
  for (const offset of [0, -0.43, 0.43, -0.86, 0.86, -1.22, 1.22]) {
    for (const height of [
      1.45, 0.52, 2.35, -0.38, 3.25, -1, 1, 1.9, 0.07, 2.8,
    ]) {
      const candidate = onTree(angle + offset, height);
      const [x, y, z] = candidate;
      let gap = Infinity;
      for (const {
        position: [x1, y1, z1],
        size: otherSize = ornamentSize.standard,
      } of ornaments) {
        // Each ornament contributes its scaled half of the usual spacing.
        const spacing = (ornamentSpacing * (size + otherSize)) / 2;
        gap = Math.min(gap, Math.hypot(x - x1, y - y1, z - z1) - spacing);
      }
      if (gap > 0) return candidate;
      if (gap > bestGap) {
        best = candidate;
        bestGap = gap;
      }
    }
  }
  return best;
}
