import { MathUtils, type Camera } from "three";
import { canopy } from "./placement.ts";
import type { OrnamentData } from "./types";

export const centerHeight = 1.42;
export const homeDistance = Math.hypot(12, 2.35 - centerHeight);
export const closestDistance = 5;
export const homeView = {
  angle: 0,
  tilt: Math.atan2(2.35 - centerHeight, 12),
  distance: homeDistance,
  height: centerHeight,
};
export type View = typeof homeView;
type Position = OrnamentData["position"];

function closeness(distance: number) {
  return MathUtils.clamp(
    (homeDistance - distance) / (homeDistance - closestDistance),
    0,
    1,
  );
}

export function viewHeight(
  distance: number,
  requested: number,
  manual = false,
) {
  const fraction = closeness(distance);
  const middle = centerHeight + fraction * (canopy.centerY - centerHeight);
  // Leave a little room for deliberate pans even when the whole tree fits.
  const range = Math.max(manual ? 0.55 : 0, (fraction * canopy.height) / 2);
  return MathUtils.clamp(requested, middle - range, middle + range);
}

export function applyView(camera: Camera, view: View) {
  const { angle, tilt, distance, height } = view;
  // At close range pivot at the front branches, so looking down doesn't
  // push the lowest ornaments out of reach.
  const fraction = (height - canopy.centerY) / canopy.height;
  const radius = MathUtils.lerp(
    canopy.bottomRadius,
    canopy.topRadius,
    fraction + 0.5,
  );
  const targetY = height - closeness(distance) * radius * Math.tan(tilt);
  const horizontal = distance * Math.cos(tilt);
  camera.position.set(
    horizontal * Math.sin(angle),
    targetY + distance * Math.sin(tilt),
    horizontal * Math.cos(angle),
  );
  camera.lookAt(0, targetY, 0);
  camera.updateMatrixWorld();
}

function turnTo(angle: number, [x, , z]: Position) {
  const delta = Math.atan2(x, z) - angle;
  return Math.atan2(Math.sin(delta), Math.cos(delta));
}

export function focusView(view: View, point: Position, inspect: boolean): View {
  const distance = inspect ? closestDistance : view.distance;
  return {
    angle: view.angle + turnTo(view.angle, point),
    tilt: inspect ? homeView.tilt : view.tilt,
    height: viewHeight(distance, point[1]),
    distance,
  };
}

export function zoomView(view: View, factor: number, point?: Position): View {
  const distance = MathUtils.clamp(view.distance * factor, closestDistance, 16);
  if (distance === view.distance) return view;
  let { angle, height } = view;
  if (point && distance < view.distance) {
    // Move toward the picked branch in orbit coordinates. Translating the
    // pivot sideways would make the tree swing off center on the next turn.
    const depth = view.distance - Math.hypot(point[0], point[2]);
    const weight = MathUtils.clamp((view.distance - distance) / depth, 0, 1);
    angle += turnTo(angle, point) * weight;
    height = MathUtils.lerp(height, point[1], weight);
  }
  return { ...view, angle, distance, height: viewHeight(distance, height) };
}

export type TouchPair = { x: number; y: number; gap: number };

// Browsers report each finger independently. Measure both changes from the
// start so temporary changes in spacing during a slide can't accumulate.
export function pinchView(
  view: View,
  start: TouchPair,
  pair: TouchPair,
  unitsPerPixel: number,
  anchor?: Position,
): View {
  const factor = Math.max(5, start.gap) / Math.max(5, pair.gap);
  const zoomed = zoomView(view, factor, anchor);
  const height = zoomed.height + (pair.y - start.y) * unitsPerPixel;
  return { ...zoomed, height: viewHeight(zoomed.distance, height, true) };
}
