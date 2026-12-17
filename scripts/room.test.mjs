// Run with node --test scripts/room.test.mjs on Node 24 or later.
import assert from "node:assert/strict";
import test from "node:test";
import { createCode, readInvite } from "../src/invites.ts";
import { ornamentSpacing } from "../src/canopy.ts";
import { CylinderGeometry, Mesh, PerspectiveCamera, Vector3 } from "three";
import {
  canopy,
  dragPosition,
  onTree,
  openBranch,
  spinTarget,
} from "../src/placement.ts";
import {
  centerHeight,
  closestDistance,
  homeDistance,
  applyView,
  focusView,
  homeView,
  pinchView,
  viewHeight,
  zoomView,
} from "../src/treeView.ts";

test("sliding two fingers pans without turning or zooming the tree", () => {
  const view = { ...homeView, distance: 8, tilt: 0.3, angle: 0.4 };
  const start = { x: 150, y: 240, gap: 120 };
  const end = { ...start, y: 290 };
  const result = pinchView(view, start, end, 0.01, onTree(1, 3));
  assert.deepEqual(result, { ...view, height: view.height + 0.5 });
});

test("a pinch zooms toward the starting branch and reverses without drift", () => {
  const start = { x: 180, y: 270, gap: 110 };
  const anchor = onTree(0.6, 3);
  const pinch = (gap) =>
    pinchView(homeView, start, { ...start, gap }, 0.01, anchor);
  assert.deepEqual(pinch(220), zoomView(homeView, 0.5, anchor));
  assert.deepEqual(pinch(110), homeView);
});

test("panning reaches both ends of the tree without changing tilt or angle", () => {
  const camera = new PerspectiveCamera(38, 1, 0.1, 100);
  const view = {
    ...homeView,
    distance: closestDistance,
    angle: 1.2,
    tilt: 0.3,
  };
  applyView(camera, view);
  const direction = camera.getWorldDirection(new Vector3());
  for (const sign of [1, -1]) {
    const height = viewHeight(closestDistance, sign * 100, true);
    const limit = canopy.centerY + (sign * canopy.height) / 2;
    assert.ok(Math.abs(height - limit) < 1e-6);
    applyView(camera, { ...view, height });
    assert.ok(
      camera.getWorldDirection(new Vector3()).distanceTo(direction) < 1e-6,
    );
  }
});

test("zooming out progressively limits pan and restores the original height", () => {
  const close = { ...homeView, distance: closestDistance, height: 3.5 };
  const mid = zoomView(close, 1.6);
  assert.ok(mid.height > centerHeight && mid.height < close.height);
  const full = zoomView(mid, homeDistance / mid.distance);
  assert.equal(full.height, centerHeight);
});

test("cursor zoom follows a specific upper or lower branch while preserving tilt", () => {
  for (const sign of [-1, 1]) {
    const anchor = onTree(sign * 0.8, centerHeight + sign * 1.9);
    const next = zoomView(homeView, 0.7, anchor);
    assert.ok(next.angle * sign > 0 && Math.abs(next.angle) < 0.8);
    assert.ok((next.height - centerHeight) * sign > 0);
    assert.equal(next.tilt, homeView.tilt);
    assert.ok(next.distance < homeDistance);
    assert.equal(zoomView(next, 0.01, anchor).distance, closestDistance);
  }
});

test("inspection takes the short path and centers an ornament at any height", () => {
  const camera = new PerspectiveCamera(38, 1, 0.1, 100);
  for (const y of [-1.02, 1.45, 3.8]) {
    const p = onTree(0.2, y);
    const start = { ...homeView, angle: 2 * Math.PI - 0.1 };
    const focused = focusView(start, p, true);
    assert.ok(Math.abs(focused.angle - start.angle - 0.3) < 1e-6);
    assert.equal(focused.distance, closestDistance);
    applyView(camera, focused);
    const projected = new Vector3(...p).project(camera);
    assert.ok(Math.hypot(projected.x, projected.y) < 1e-6);
    assert.equal(focusView(start, p, false).distance, start.distance);
  }
});

test("only the inspected ornament can spin while a selection is active", () => {
  assert.equal(spinTarget(undefined, "red"), "red");
  assert.equal(spinTarget({ id: "red", mode: "inspect" }, "blue"), "red");
  assert.equal(spinTarget({ id: "blue", mode: "inspect" }, "red"), "blue");
  assert.equal(spinTarget(undefined, undefined), undefined);
});

test("moving an ornament prevents selection and hover spins", () => {
  const moving = { id: "red", mode: "move" };
  for (const hover of ["red", "blue", undefined]) {
    assert.equal(spinTarget(moving, hover), undefined);
  }
});

test("room codes and existing invite links point to the same room", () => {
  for (const id of ["0i1l23xy", createCode()]) {
    assert.match(id, /^[a-z0-9]{8}$/);
    assert.equal(readInvite("  " + id.toUpperCase()), id);
    assert.equal(readInvite("#roomId=" + id), id);
    assert.equal(
      readInvite("https://example.com/xmas-tree-party/#roomId=" + id),
      id,
    );
  }
  assert.equal(readInvite("#roomId=Old-Room"), "Old-Room");
});

test("only room IDs can become PartyServer path segments", () => {
  for (const value of [
    "",
    " ",
    "#roomId=",
    "room/name",
    "../main",
    "https://example.com",
    "#roomId=bad?query",
  ]) {
    assert.equal(readInvite(value), undefined);
  }
});

test("ornaments start on an open branch facing the camera", () => {
  for (const angle of [0, 1.3, -2, Math.PI]) {
    const placed = [];
    for (let i = 0; i < 12; i++) {
      const position = openBranch(angle, placed);
      const [x, y, z] = position;
      assert.ok(x * Math.sin(angle) + z * Math.cos(angle) > 0);
      for (const {
        position: [a, b, c],
      } of placed) {
        assert.ok(Math.hypot(a - x, b - y, c - z) > 0.7);
      }
      placed.push({ position });
    }
  }
});

test("automatic placement leaves room for both ornament sizes", () => {
  const placed = [];
  const size = 1.3;
  for (let i = 0; i < 8; i++) {
    const position = openBranch(0, placed, size);
    for (const other of placed) {
      const distance = new Vector3(...position).distanceTo(
        new Vector3(...other.position),
      );
      assert.ok(distance > ornamentSpacing * size);
    }
    placed.push({ position, size, shape: "box" });
  }

  // This gap fits two standard ornaments. Either one at 130% needs more room.
  const center = onTree(0, 1.45);
  const nearby = onTree(0, 1.45 + 0.73);
  assert.deepEqual(openBranch(0, [{ position: nearby }]), center);
  assert.notDeepEqual(openBranch(0, [{ position: nearby }], 1.3), center);
  assert.notDeepEqual(openBranch(0, [{ position: nearby, size: 1.3 }]), center);
  assert.deepEqual(
    openBranch(0, [{ position: nearby, size: 1.3 }], 0.3),
    center,
  );
});

test("movement stays within the tree canopy", () => {
  assert.equal(onTree(0, 100)[1], 3.8);
  assert.equal(onTree(0, -100)[1], -1.02);
  assert.ok(onTree(0, 3)[2] < onTree(0, 0)[2]);
});

function dragScene() {
  const surface = new Mesh(
    new CylinderGeometry(
      canopy.topRadius,
      canopy.bottomRadius,
      canopy.height,
      64,
      1,
      true,
    ),
  );
  surface.position.y = canopy.centerY;
  surface.updateMatrixWorld();
  const camera = new PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(5, 2.5, 7);
  camera.lookAt(0, 1.42, 0);
  camera.setViewOffset(800, 600, 0, 0, 800, 720);
  camera.updateMatrixWorld();
  const center = new Vector3(...onTree(0.3, 1.4)).project(camera);
  return { camera, surface, center, size: { width: 800, height: 720 } };
}

test("dragging follows the pointer delta without recentering a rotated view", () => {
  const { camera, surface, center, size } = dragScene();
  const before = camera.matrixWorld.clone();
  const drop = dragPosition(camera, surface, center, 68, -43, size);
  assert.ok(drop);
  const projected = new Vector3(...drop).project(camera);
  assert.ok(Math.abs(((projected.x - center.x) * size.width) / 2 - 68) < 0.5);
  assert.ok(Math.abs(((center.y - projected.y) * size.height) / 2 + 43) < 0.5);
  camera.updateMatrixWorld();
  assert.deepEqual(camera.matrixWorld, before);
});

test("dragging beyond the tree produces no placement", () => {
  const { camera, surface, center, size } = dragScene();
  assert.equal(dragPosition(camera, surface, center, 370, 0, size), undefined);
});
