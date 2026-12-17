// Run with node --test scripts/ornament.test.mjs on Node 24 or later.
import assert from "node:assert/strict";
import test from "node:test";
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createOrnamentGeometry } from "../src/ornamentGeometry.ts";
import { stripeBands } from "../src/stripes.ts";

test("stripes meet across the seam at every spacing in both directions", () => {
  const height = 256;
  for (const direction of [-1, 0, 1]) {
    for (let spacing = 16; spacing <= 128; spacing += 4) {
      for (const thickness of [5, 36, 50, 90]) {
        const bands = stripeBands(height, {
          color: "#ffffff",
          direction,
          spacing,
          thickness,
        });
        const edge = (side) =>
          bands
            .map((band) => [
              Math.max(0, band[side]),
              Math.min(height, band[side] + band.size),
            ])
            .filter(([start, end]) => start < end)
            .map((pair) => pair.map((v) => v.toFixed(6)));
        assert.deepEqual(edge("left"), edge("right"));
        assert.ok(edge("left").length >= 2);
        for (const { left, right, size } of bands) {
          assert.ok(Math.abs(right - left - spacing * direction) < 1e-8);
          assert.ok(Math.abs(size / spacing - thickness / 100) < 1e-8);
        }
      }
    }
  }
});

test("the default spiral joins the four stripe centers on the bauble", () => {
  const mesh = new Mesh(createOrnamentGeometry("sphere"));
  const bands = stripeBands(256, {
    color: "#ffffff",
    direction: 1,
    spacing: 64,
    thickness: 36,
  });
  for (const row of [32, 96, 160, 224]) {
    const height = 0.6 * Math.cos((row / 256) * Math.PI);
    for (const angle of [Math.PI - 1e-5, Math.PI + 1e-5]) {
      const { x: u, y: v } = sample(mesh, angle, height).uv;
      assert.ok(
        bands.some(
          ({ left, right, size }) =>
            Math.abs(left + (right - left) * u + size / 2 - 256 * (1 - v)) <
            0.001,
        ),
      );
    }
  }
});

// Sample the finished mesh, including the seam and the joins between faces.
function sample(mesh, angle, height) {
  const origin = new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const direction = origin.clone().negate();
  origin.y = height;
  const hit = new Raycaster(origin, direction).intersectObject(mesh)[0];
  assert.ok(hit, "missing surface");
  return hit;
}

for (const shape of ["sphere", "box", "cone", "octahedron", "icosphere"]) {
  test(`${shape} wraps continuously around the ornament with level stripes`, () => {
    const mesh = new Mesh(createOrnamentGeometry(shape));
    for (const height of [-0.31, -0.08, 0.04, 0.22]) {
      const first = sample(mesh, 0, height).uv;
      assert.ok(Math.abs(first.x - 0.5) < 0.001);
      let prev = first.x;
      let turns = 0;
      // An odd number of samples straddles the duplicated back seam vertices
      // instead of raycasting exactly along the edge of two triangles.
      const steps = 181;
      for (let i = 1; i <= steps; i++) {
        const angle = (i / steps) * 2 * Math.PI;
        const uv = i === steps ? first : sample(mesh, angle, height).uv;
        const step = uv.x - prev - Math.round(uv.x - prev);
        assert.ok(step > 0 && step < 0.025, `UV jump at ${angle} radians`);
        assert.ok(Math.abs(uv.y - first.y) < 0.002, "stripe changed height");
        turns += step;
        prev = uv.x;
      }
      assert.ok(Math.abs(turns - (shape === "box" ? 2 : 1)) < 0.001);
    }
  });
}

test("a square stamp has equal width and height on each box side", () => {
  const mesh = new Mesh(createOrnamentGeometry("box"));
  for (let face = 0; face < 4; face++) {
    const angle = (face * Math.PI) / 2;
    const center = sample(mesh, angle, 0).uv;
    const right = sample(mesh, angle + Math.atan(0.2), 0).uv;
    const top = sample(mesh, angle, 0.1).uv;
    assert.ok(Math.abs(2 * (right.x - center.x) - (top.y - center.y)) < 1e-6);
  }
});

test("cone paint keeps its proportions as the radius changes", () => {
  const mesh = new Mesh(createOrnamentGeometry("cone"));
  for (const y of [-0.5, -0.25, 0, 0.2]) {
    const center = sample(mesh, 0, y);
    const side = sample(mesh, 0.05, y);
    const up = sample(mesh, 0, y + 0.01);
    const horizontal =
      (2 * (side.uv.x - center.uv.x)) / side.point.distanceTo(center.point);
    const vertical =
      (up.uv.y - center.uv.y) / up.point.distanceTo(center.point);
    assert.ok(Math.abs(horizontal / vertical - 1) < 0.04);
  }
});

test("the top of the painting reaches the cone tip on every side", () => {
  const mesh = new Mesh(createOrnamentGeometry("cone"), [
    new MeshBasicMaterial(),
    new MeshBasicMaterial(),
  ]);
  for (const angle of [0.1, 1.6, 3.2, 4.7]) {
    let previous = 0;
    for (const y of [0.2, 0.32, 0.45, 0.55, 0.599]) {
      const { face, uv } = sample(mesh, angle, y);
      assert.equal(face.materialIndex, 0);
      assert.ok(uv.y > previous && uv.y <= 1);
      previous = uv.y;
    }
    assert.ok(previous > 0.999);
  }
});
