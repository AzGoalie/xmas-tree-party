import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  OctahedronGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import type { OrnamentShape } from "./types";

// The drawing is twice as wide as it is tall. One copy covers two
// square sides, with the drawing's center facing forward on front and back.
function box() {
  const geometry = new BoxGeometry();
  const { uv, normal } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const offset = normal.getX(i) === 0 ? 0.25 : 0.75;
    uv.setX(i, offset + uv.getX(i) / 2);
  }
  // The top and bottom are solid.
  geometry.clearGroups();
  geometry.addGroup(0, 12, 0);
  geometry.addGroup(12, 12, 1);
  geometry.addGroup(24, 12, 0);
  return geometry;
}

function cone() {
  const radius = 0.56,
    height = 1.2;
  const geometry = new ConeGeometry(radius, height, 96, 60, false, Math.PI);
  geometry.groups[1].materialIndex = 1; // Only the flat bottom is solid.

  // Space the rings according to their circumference to keep stamps in
  // proportion. Ease the top 15% of the drawing all the way to the point.
  const rate = (Math.PI * radius) / Math.hypot(height, radius);
  const { position, uv, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i) < 0) continue;
    const v = uv.getY(i);
    if (v === 1) continue;
    const tip = Math.max(0, (v - 0.85) / 0.15);
    const distance = Math.exp(-rate * v) * (1 - tip * tip);
    const scale = distance / (1 - v);
    position.setXYZ(
      i,
      position.getX(i) * scale,
      height * (0.5 - distance),
      position.getZ(i) * scale,
    );
  }
  return geometry;
}

// Subdivide each flat face without rounding it. This gives the wrap enough
// samples to follow the same longitude and height across every shared edge.
function faceted(source: OctahedronGeometry | IcosahedronGeometry) {
  const { radius } = source.parameters;
  const pole = (p: Vector3) => Math.hypot(p.x, p.z) < 1e-6;
  // Match the horizontal scale at the front of the equator. Both shapes
  // are narrower there than a sphere with the same height.
  const equator =
    source instanceof OctahedronGeometry ? Math.SQRT2 / Math.PI : 0.4;
  const positions: number[] = [];
  const uvs: number[] = [];
  function emit(a: Vector3, b: Vector3, c: Vector3) {
    // Unwrap the back seam locally so triangles never interpolate across
    // the whole painting. The pole has no longitude, so use the face center.
    const middle = Math.atan2(a.x + b.x + c.x, a.z + b.z + c.z) / (2 * Math.PI);
    for (const p of [a, b, c]) {
      const u = pole(p) ? middle : Math.atan2(p.x, p.z) / (2 * Math.PI);
      // Use height alone for V so stripes stay level across corners.
      // Ease the scale out to the full painting at the two poles.
      const h = p.y / radius;
      const v = 0.5 + h * (equator + (0.5 - equator) * h * h);
      positions.push(p.x, p.y, p.z);
      uvs.push(0.5 + u + Math.round(middle - u), v);
    }
  }

  function triangle(a: Vector3, b: Vector3, c: Vector3, depth: number) {
    if (depth > 0) {
      const ab = a.clone().lerp(b, 0.5);
      const bc = b.clone().lerp(c, 0.5);
      const ca = c.clone().lerp(a, 0.5);
      triangle(a, ab, ca, depth - 1);
      triangle(ab, b, bc, depth - 1);
      triangle(ca, bc, c, depth - 1);
      triangle(ab, bc, ca, depth - 1);
      return;
    }
    // Only the very tip has an undefined longitude. Keep that last triangle
    // tiny so adjacent panels agree all the way up to the hanger.
    if (pole(b)) [a, b, c] = [b, c, a];
    if (pole(c)) [a, b, c] = [c, a, b];
    if (pole(a)) {
      for (let i = 0; i < 5; i++) {
        const ab = a.clone().lerp(b, 0.5);
        const ca = a.clone().lerp(c, 0.5);
        emit(ab, b, c);
        emit(ab, c, ca);
        b = ab;
        c = ca;
      }
    }
    emit(a, b, c);
  }
  const { position } = source.attributes;
  const vertex = (i: number) => new Vector3().fromBufferAttribute(position, i);
  for (let i = 0; i < position.count; i += 3) {
    triangle(vertex(i), vertex(i + 1), vertex(i + 2), 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// The original workshop painted a square over Three's built-in UVs,
// including all six box faces and the base of the cone.
function legacyGeometry(shape: OrnamentShape): BufferGeometry {
  switch (shape) {
    case "box":
      return new BoxGeometry();
    case "cone":
      return new ConeGeometry(0.5, 1.2, 32);
    case "octahedron":
      return new OctahedronGeometry(0.7);
    case "icosphere":
      return new IcosahedronGeometry(0.6, 0);
    case "sphere":
      return new SphereGeometry(0.6, 32, 32);
  }
}

export function createOrnamentGeometry(
  shape: OrnamentShape,
  textureVersion: 1 | 2 = 2,
): BufferGeometry {
  if (textureVersion === 1) {
    const geometry = legacyGeometry(shape);
    geometry.clearGroups();
    return geometry;
  }
  switch (shape) {
    case "sphere":
      return new SphereGeometry(0.6, 64, 48).rotateY(-Math.PI / 2);
    case "box":
      return box();
    case "cone":
      return cone();
    case "octahedron":
      return faceted(new OctahedronGeometry(0.72).rotateY(Math.PI / 4));
    case "icosphere": {
      // Put opposite vertices directly under the hanger and at the bottom.
      const phi = (1 + Math.sqrt(5)) / 2;
      return faceted(new IcosahedronGeometry(0.63).rotateX(-Math.atan(phi)));
    }
  }
}
