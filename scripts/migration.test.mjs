import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { onTree, ornamentSpacing } from "../src/canopy.ts";
import { migrateOrnaments } from "../src/migrateOrnaments.ts";
import { applyChange, forViewer } from "../src/ownership.ts";
import { createOrnamentGeometry } from "../src/ornamentGeometry.ts";

const old = {
  id: "original",
  name: "Star",
  shape: "box",
  baseColor: "#ffffff",
  textureDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAIA",
  position: [1, 2, -1],
};

test("legacy data keeps the artwork and original coordinates through migration and moves", () => {
  const original = structuredClone(old);
  const [saved] = migrateOrnaments([old]);
  assert.deepEqual(old, original);
  assert.deepEqual(saved, {
    ...original,
    originalPosition: original.position,
    textureVersion: 1,
    position: onTree((3 * Math.PI) / 4, 2),
  });
  const position = onTree(1.4, 3);
  const moved = applyChange(saved, "friend", {
    type: "move",
    id: old.id,
    position,
  });
  assert.deepEqual(moved.originalPosition, original.position);
  assert.deepEqual(forViewer(moved, "friend"), {
    ...original,
    position,
    textureVersion: 1,
    access: "shared",
  });
  assert.equal(
    applyChange(moved, "friend", { type: "delete", id: old.id }),
    undefined,
  );
  assert.equal(
    applyChange(moved, "friend", { type: "edit", id: old.id, data: old }),
    undefined,
  );
  assert.deepEqual(migrateOrnaments([moved]), []);
});

test("crowded ornaments move deterministically around reserved positions, including both tree ends", () => {
  const fixed = { ...old, textureVersion: 2, position: onTree(0, 2) };
  const other = {
    ...old,
    id: "shared",
    textureVersion: 1,
    position: onTree(-1, 2),
  };
  const items = [
    fixed,
    other,
    ...[2, 2, 2, -7.12, -1.3, 5, 6, 7].map((y, i) => ({
      ...old,
      id: "test-" + i,
      position: [0, y, 8],
    })),
  ];
  const changes = migrateOrnaments(items);
  assert.deepEqual(changes, migrateOrnaments([...items].reverse()));
  assert.equal(changes.length, items.length - 2);
  assert.equal(changes.find((o) => o.id === "test-3").position[1], -1.02);
  assert.equal(changes.find((o) => o.id === "test-5").position[1], 3.8);
  const placed = [fixed, other];
  for (const next of changes) {
    const [x, y, z] = next.position;
    assert.ok(Math.abs(Math.hypot(x, z) - onTree(0, y)[2]) < 1e-8);
    for (const {
      position: [a, b, c],
    } of placed) {
      assert.ok(Math.hypot(a - x, b - y, c - z) >= ornamentSpacing);
    }
    placed.push(next);
  }
  assert.deepEqual(migrateOrnaments(placed), []);
});

test("existing revamped artwork is versioned without repositioning or losing ownership", () => {
  const items = [
    { ...old, ownerKey: "mine" },
    {
      ...old,
      id: "png",
      textureDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAgAAAAEA",
    },
    { ...old, id: "webp", textureDataUrl: "data:image/webp;base64,AAAA" },
  ];
  assert.deepEqual(
    migrateOrnaments(items),
    items.map((item) => ({ ...item, textureVersion: 2 })),
  );
});

test("legacy meshes preserve the previous workshop's UVs across all faces", () => {
  const originals = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(0.6, 32, 32),
    cone: new THREE.ConeGeometry(0.5, 1.2, 32),
    octahedron: new THREE.OctahedronGeometry(0.7),
    icosphere: new THREE.IcosahedronGeometry(0.6, 0),
  };
  for (const [shape, previous] of Object.entries(originals)) {
    const migrated = createOrnamentGeometry(shape, 1);
    assert.deepEqual(
      migrated.attributes.uv.array,
      previous.attributes.uv.array,
    );
    assert.deepEqual(
      migrated.attributes.position.array,
      previous.attributes.position.array,
    );
    assert.deepEqual(migrated.index?.array, previous.index?.array);
    assert.equal(migrated.groups.length, 0, "use the artwork on every face");
  }
});
